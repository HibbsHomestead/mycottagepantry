import { flushSync } from "react-dom";
import { useRef, useState, type CSSProperties, type FormEvent } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Heart,
  Leaf,
  Star,
} from "lucide-react";
import { ovenToday } from "@/lib/oven-dates";
import {
  defaultBands,
  ovenPlannerCards,
  plannerDay,
  plannerLayouts,
  plannerLists,
  plannerWeek,
  type PlannerCard,
  type PlannerLayout,
} from "@/lib/oven-planner";
import type { Workspace } from "@/lib/domain";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "./ui/dialog";
import "./oven-planner.css";
import plannerPrintCss from "./oven-planner.css?inline";

const dateFormat = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(
    new Date(date + "T12:00:00Z"),
  );
const icons = { star: Star, heart: Heart, leaf: Leaf };
const nextMonth = (date: string, offset: number) => {
  const value = new Date(date.slice(0, 7) + "-01T12:00:00Z");
  value.setUTCMonth(value.getUTCMonth() + offset);
  return value.toISOString().slice(0, 10);
};

export function OvenPlanner({
  state,
  editable,
  mutate,
  open,
}: {
  state: Workspace;
  editable: boolean;
  mutate(data: Record<string, unknown>): Promise<unknown>;
  open(card: PlannerCard): void;
}) {
  const today = ovenToday(state.settings?.[0]);
  const [anchor, setAnchor] = useState(today);
  const [phoneDay, setPhoneDay] = useState(today);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [customize, setCustomize] = useState(false);
  const [note, setNote] = useState<Partial<PlannerCard> & { list?: string }>();
  const [dragging, setDragging] = useState<PlannerCard>();
  const [placement, setPlacement] = useState<{
    card: PlannerCard;
    date: string;
    band: string;
    time: string;
    color?: string;
    icon?: string;
  }>();
  const pointerDrag = useRef<
    { card: PlannerCard; x: number; y: number } | undefined
  >(undefined);
  const movedByTouch = useRef(0);
  const [touch, setTouch] = useState<number | null>(null);
  const [printMode, setPrintMode] = useState<"week" | "month">();
  const sheet = useRef<HTMLElement>(null);
  const prefs = state.settings?.[0]?.personalPlanner || {};
  const layout: PlannerLayout = prefs.layout || "Color blocks";
  const start = prefs.starts ?? 1;
  const week = plannerWeek(anchor, start);
  const days = Array.from({ length: 7 }, (_, index) => plannerDay(week, index));
  const month = anchor.slice(0, 7);
  const monthStart = plannerWeek(month + "-01", start);
  const monthDays = Array.from({ length: 42 }, (_, index) =>
    plannerDay(monthStart, index),
  );
  const activeDay = days.includes(phoneDay) ? phoneDay : days[0];
  const allBands: ((typeof defaultBands)[number] & { hidden?: boolean })[] =
    prefs.bands || defaultBands;
  const bands = allBands.filter((b) => !b.hidden);
  const boxes: string[] = prefs.boxes || ["Prep", "Bake", "Pickup or Market"];
  const cards = ovenPlannerCards(state);
  const [draft, setDraft] = useState({
    layout,
    starts: start,
    bands: allBands,
    boxes,
    dotted: prefs.dotted !== false,
    footer: prefs.footer || "",
  });
  const moveTo = (date: string) => {
    setAnchor(date);
    setPhoneDay(date);
  };
  function changeWeek(offset: number) {
    moveTo(
      layout === "Month"
        ? nextMonth(anchor, offset)
        : plannerDay(anchor, offset * 7),
    );
  }
  async function save(data: Record<string, unknown>) {
    setError("");
    setSaving(true);
    try {
      await mutate(data);
      return true;
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Could not save the planner.",
      );
      return false;
    } finally {
      setSaving(false);
    }
  }
  function drop(
    card: PlannerCard | undefined,
    date: string,
    band: string,
    time?: string,
  ) {
    if (!card || !editable || card.status === "Done") return;
    void save({
      operation: "move",
      id: card.id,
      kind: card.kind,
      lineId: card.key,
      expectedDate: card.date,
      date,
      band,
      time,
    });
    setDragging(undefined);
  }
  function quick(date: string, band = "notes", time?: string, list?: string) {
    if (editable)
      setNote({ id: crypto.randomUUID(), date, band, time, title: "", list });
  }
  function print(mode: "week" | "month") {
    document.querySelector("iframe[data-cottage-planner-print]")?.remove();
    const frame = document.createElement("iframe");
    frame.dataset.cottagePlannerPrint = "";
    frame.title = "Printable Oven planner";
    frame.style.cssText = "position:fixed;width:0;height:0;border:0;";
    document.body.append(frame);
    const printDocument = frame.contentDocument;
    if (!printDocument || !sheet.current) {
      frame.remove();
      setError("The planner could not be prepared for printing.");
      return;
    }
    const style = printDocument.createElement("style");
    style.textContent =
      plannerPrintCss +
      "\nbody{margin:0;font:12px system-ui;--border:#dedbd0;--primary:#4e562c;} .oven-planner + .oven-planner{break-before:page;}";
    printDocument.head.append(style);
    const anchors =
      mode === "month" && layout !== "Month"
        ? monthDays.filter(
            (_date, index) =>
              index % 7 === 0 &&
              monthDays
                .slice(index, index + 7)
                .some((day) => day.startsWith(month)),
          )
        : [anchor];
    for (const date of anchors) {
      flushSync(() => {
        setAnchor(date);
        setPrintMode(mode);
      });
      const current = sheet.current!;
      const copy = printDocument.importNode(current, true);
      const fields = current.querySelectorAll("textarea");
      copy.querySelectorAll("textarea").forEach((field, index) => {
        field.value = fields[index]?.value || "";
      });
      printDocument.body.append(copy);
    }
    flushSync(() => {
      setAnchor(anchor);
      setPrintMode(undefined);
    });
    frame.contentWindow?.addEventListener("afterprint", () => frame.remove(), {
      once: true,
    });
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
  }
  function cardView(card: PlannerCard) {
    const Icon = icons[card.icon as keyof typeof icons];
    return (
      <div
        className="oven-planner-card"
        key={card.kind + card.id + (card.key || "")}
        style={
          card.color
            ? { borderInlineStart: "3px solid " + card.color }
            : undefined
        }
        draggable={editable && card.status !== "Done"}
        onDragStart={(e) => {
          e.dataTransfer.setData("text/plain", card.id);
          setDragging(card);
        }}
        onDragEnd={() => setDragging(undefined)}
      >
        <button
          className="oven-planner-card-title"
          type="button"
          onClick={() => (card.kind === "note" ? setNote(card) : open(card))}
        >
          <i
            className="oven-planner-dot"
            data-status={card.status}
            title={card.status}
            aria-label={card.status}
          />
          <span>
            {Icon && <Icon size={13} />} {card.title}
            {card.time && (
              <small>
                {card.time}
                {card.endTime ? "–" + card.endTime : ""}
              </small>
            )}
          </span>
        </button>
        {editable && card.status !== "Done" && (
          <button
            type="button"
            className="oven-planner-move"
            onPointerDown={(e) => {
              if (e.pointerType === "mouse") return;
              pointerDrag.current = { card, x: e.clientX, y: e.clientY };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerUp={(e) => {
              const pointer = pointerDrag.current;
              pointerDrag.current = undefined;
              if (
                !pointer ||
                Math.hypot(e.clientX - pointer.x, e.clientY - pointer.y) < 14
              )
                return;
              movedByTouch.current = Date.now();
              const target = document
                .elementFromPoint(e.clientX, e.clientY)
                ?.closest<HTMLElement>("[data-planner-target]");
              if (target?.dataset.date && target.dataset.band)
                drop(
                  pointer.card,
                  target.dataset.date,
                  target.dataset.band,
                  target.dataset.time,
                );
            }}
            onPointerCancel={() => {
              pointerDrag.current = undefined;
            }}
            onClick={() => {
              if (Date.now() - movedByTouch.current < 400) return;
              setPlacement({
                card,
                date: card.date,
                band: card.band,
                time: card.time || "",
                color: card.color,
                icon: card.icon,
              });
            }}
            aria-label={"Move " + card.title}
          >
            ↔
          </button>
        )}
      </div>
    );
  }
  function cell(
    date: string,
    label: string,
    items: PlannerCard[],
    band: string,
    className = "",
    tint?: string,
    time?: string,
  ) {
    return (
      <section
        className={"oven-planner-cell " + className}
        data-planner-target
        data-date={date}
        data-band={band}
        data-time={time}
        style={tint ? ({ "--band-tint": tint } as CSSProperties) : undefined}
        onDragOver={(e) => {
          if (dragging) e.preventDefault();
        }}
        onDrop={(e) => {
          e.preventDefault();
          drop(dragging, date, band, time);
        }}
      >
        <header>
          {label && <span>{label}</span>}
          {editable && (
            <button
              type="button"
              onClick={() => quick(date, band, time)}
              aria-label={"Add note on " + date + (label ? " in " + label : "")}
            >
              +
            </button>
          )}
        </header>
        <div className="oven-planner-cards">{items.map(cardView)}</div>
      </section>
    );
  }
  function mini() {
    return (
      <div className="oven-planner-mini">
        <strong>
          {dateFormat(anchor, { month: "long", year: "numeric" })}
        </strong>
        <div>
          {monthDays.map((date) => (
            <button
              type="button"
              key={date}
              data-today={date === today}
              data-muted={!date.startsWith(month)}
              aria-label={date}
              onClick={() => moveTo(date)}
            >
              {Number(date.slice(-2))}
            </button>
          ))}
        </div>
      </div>
    );
  }
  function lists() {
    return (
      <aside className="oven-planner-lists">
        {plannerLists.map((list) => (
          <section key={list}>
            <h3>{list}</h3>
            {cards
              .filter(
                (card) =>
                  card.kind === "note" &&
                  (card as PlannerCard & { list?: string }).list === list &&
                  days.includes(card.date),
              )
              .map(cardView)}
            {editable && (
              <button
                className="text-button"
                type="button"
                onClick={() => quick(activeDay, "notes", undefined, list)}
              >
                Add to {list.toLowerCase()}
              </button>
            )}
          </section>
        ))}
      </aside>
    );
  }
  const shownLayout = layout;
  const weekNotes = prefs.weeks?.[week] || "";
  return (
    <section
      ref={sheet}
      className="oven-planner"
      aria-label="Oven planner"
      data-print={printMode}
    >
      <header className="oven-planner-toolbar">
        <div>
          <CalendarDays size={20} />
          <strong>
            {dateFormat(anchor, { month: "long", year: "numeric" })}
          </strong>
        </div>
        <div className="button-row">
          <button
            type="button"
            className="btn secondary"
            onClick={() => changeWeek(-1)}
            aria-label="Previous period"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            className="btn secondary"
            onClick={() => moveTo(today)}
          >
            Today
          </button>
          <button
            type="button"
            className="btn secondary"
            onClick={() => changeWeek(1)}
            aria-label="Next period"
          >
            <ChevronRight size={16} />
          </button>
          <label>
            Layout{" "}
            <select
              value={layout}
              disabled={!editable || saving}
              onChange={(e) =>
                void save({
                  operation: "preferences",
                  layout: e.target.value,
                  starts: start,
                  bands: allBands,
                  boxes,
                  dotted: prefs.dotted !== false,
                  footer: prefs.footer,
                })
              }
            >
              {plannerLayouts.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          {editable && (
            <button
              type="button"
              className="btn secondary"
              onClick={() => {
                setDraft({
                  layout,
                  starts: start,
                  bands: allBands,
                  boxes,
                  dotted: prefs.dotted !== false,
                  footer: prefs.footer || "",
                });
                setCustomize(true);
              }}
            >
              Customize
            </button>
          )}
          <button
            type="button"
            className="btn secondary"
            onClick={() => print("week")}
          >
            Print this week
          </button>
          <button
            type="button"
            className="btn secondary"
            onClick={() => print("month")}
          >
            Print this month
          </button>
        </div>
      </header>
      {error && <p role="alert">{error}</p>}
      <div className="oven-planner-print-title">
        {dateFormat(anchor, { month: "long", year: "numeric" })} ·{" "}
        {shownLayout === "Month" && printMode !== "week"
          ? "Month"
          : week + " – " + days[6]}
      </div>
      {shownLayout === "Month" ? (
        <div className="oven-planner-rail-shell">
          <div className="oven-planner-month">
            {(printMode === "week" ? days : monthDays).map((date) => (
              <div
                key={date}
                data-muted={!date.startsWith(month)}
                data-today={date === today}
              >
                {cell(
                  date,
                  dateFormat(date, { day: "numeric", weekday: "short" }),
                  cards.filter((card) => card.date === date),
                  "notes",
                )}
              </div>
            ))}
          </div>
          <aside className="oven-planner-lists">
            <h3>Month to-dos</h3>
            {cards
              .filter(
                (card) => card.kind === "note" && card.date.startsWith(month),
              )
              .map(cardView)}
          </aside>
        </div>
      ) : (
        <div
          className={
            "oven-planner-rail-shell " +
            (shownLayout === "Color blocks" || shownLayout === "Week + lists"
              ? "has-rail"
              : "")
          }
        >
          {shownLayout === "Color blocks" && (
            <aside className="oven-planner-rail">
              {mini()}
              <label>
                Week notes
                <textarea
                  key={week}
                  className="oven-planner-lined"
                  rows={8}
                  maxLength={2500}
                  defaultValue={weekNotes}
                  readOnly={!editable}
                  onBlur={(e) => {
                    if (editable && e.target.value !== weekNotes)
                      void save({
                        operation: "week",
                        date: week,
                        text: e.target.value,
                      });
                  }}
                />
              </label>
            </aside>
          )}
          {shownLayout === "Week + lists" && lists()}
          <div className="oven-planner-spread">
            <div className="oven-planner-week-strip">
              {days.map((date) => (
                <button
                  type="button"
                  key={date}
                  aria-pressed={date === activeDay}
                  onClick={() => setPhoneDay(date)}
                >
                  {dateFormat(date, { weekday: "short", day: "numeric" })}
                </button>
              ))}
            </div>
            <div
              className={
                "oven-planner-days layout-" +
                shownLayout.toLowerCase().replace(/[^a-z]+/g, "-")
              }
              onTouchStart={(e) =>
                setTouch(
                  (e.target as HTMLElement).closest(".oven-planner-move")
                    ? null
                    : e.touches[0].clientX,
                )
              }
              onTouchEnd={(e) => {
                if (
                  touch !== null &&
                  Math.abs(touch - e.changedTouches[0].clientX) > 55
                )
                  moveTo(
                    plannerDay(
                      activeDay,
                      touch > e.changedTouches[0].clientX ? 1 : -1,
                    ),
                  );
                setTouch(null);
              }}
            >
              {days.map((date, index) => {
                const items = cards.filter((card) => card.date === date);
                return (
                  <article
                    key={date}
                    className="oven-planner-day"
                    data-active={date === activeDay}
                    data-today={date === today}
                  >
                    <h3>
                      <span>{Number(date.slice(-2))}</span>
                      <small>{dateFormat(date, { weekday: "long" })}</small>
                    </h3>
                    {shownLayout === "Color blocks" &&
                      bands.map((band, n) => (
                        <div key={band.id}>
                          {cell(
                            date,
                            band.name,
                            items.filter(
                              (card) =>
                                card.band === band.id ||
                                (n === 0 &&
                                  !allBands.some((b) => b.id === card.band)),
                            ),
                            band.id,
                            "oven-planner-band",
                            n % 2 === 0 ? band.color : "#ffffff",
                          )}
                        </div>
                      ))}
                    {shownLayout === "Three boxes" &&
                      boxes.map((name, n) => (
                        <div key={n}>
                          {cell(
                            date,
                            name,
                            items.filter((card) =>
                              n === 0
                                ? card.band === "prep"
                                : n === 1
                                  ? ["bake", "pack"].includes(card.band)
                                  : !["prep", "bake", "pack"].includes(
                                      card.band,
                                    ),
                            ),
                            ["prep", "bake", "pickup"][n],
                            "oven-planner-box",
                          )}
                        </div>
                      ))}
                    {shownLayout === "Hourly" && (
                      <>
                        {cell(
                          date,
                          "Untimed",
                          items.filter(
                            (card) =>
                              !card.time ||
                              Number(card.time.slice(0, 2)) < 6 ||
                              Number(card.time.slice(0, 2)) > 20,
                          ),
                          "notes",
                        )}
                        {Array.from(
                          { length: 15 },
                          (_, n) => String(n + 6).padStart(2, "0") + ":00",
                        ).map((hour) => (
                          <div key={hour}>
                            {cell(
                              date,
                              hour,
                              items.filter(
                                (card) =>
                                  card.time?.slice(0, 2) === hour.slice(0, 2),
                              ),
                              "notes",
                              "oven-planner-hour",
                              undefined,
                              hour,
                            )}
                          </div>
                        ))}
                      </>
                    )}
                    {!["Color blocks", "Three boxes", "Hourly"].includes(
                      shownLayout,
                    ) &&
                      cell(
                        date,
                        "",
                        ["Horizontal", "Checklist"].includes(shownLayout)
                          ? items.filter((card) => card.kind !== "note")
                          : items,
                        "notes",
                      )}
                    {shownLayout === "Horizontal" &&
                      cell(
                        date,
                        "Notes",
                        items.filter((c) => c.kind === "note"),
                        "notes",
                        "oven-planner-box",
                      )}
                    {shownLayout === "Checklist" && (
                      <ul>
                        {items
                          .filter((c) => c.kind === "note")
                          .map((c) => (
                            <li key={c.id}>
                              {c.status === "Done" ? "✓ " : ""}
                              {c.title}
                            </li>
                          ))}
                      </ul>
                    )}
                    {shownLayout === "Color blocks" &&
                      index === 6 &&
                      prefs.dotted !== false && (
                        <label className="oven-planner-dotpad">
                          Scratch notes
                          <textarea
                            rows={3}
                            maxLength={2500}
                            key={week}
                            defaultValue={
                              prefs.weeks?.[week + ":scratch"] || ""
                            }
                            readOnly={!editable}
                            onBlur={(e) =>
                              void save({
                                operation: "week",
                                date: week,
                                scratch: true,
                                text: e.target.value,
                              })
                            }
                          />
                        </label>
                      )}
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      )}
      {prefs.footer && <p className="oven-planner-footer">{prefs.footer}</p>}
      <Dialog open={customize} onOpenChange={setCustomize}>
        <DialogContent>
          <DialogTitle>Customize planner</DialogTitle>
          <DialogDescription>
            Choose the week start and adjust your weekly spread.
          </DialogDescription>
          <form
            className="oven-planner-form"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await save({ operation: "preferences", ...draft }))
                setCustomize(false);
            }}
          >
            <label>
              Week starts{" "}
              <select
                value={draft.starts}
                onChange={(e) =>
                  setDraft({ ...draft, starts: Number(e.target.value) })
                }
              >
                <option value="1">Monday</option>
                <option value="0">Sunday</option>
              </select>
            </label>
            {draft.bands.map((band, index) => (
              <div className="oven-planner-band-edit" key={band.id}>
                <label>
                  Band {index + 1}
                  <input
                    value={band.name}
                    maxLength={32}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        bands: draft.bands.map((b, i) =>
                          i === index ? { ...b, name: e.target.value } : b,
                        ),
                      })
                    }
                  />
                </label>
                <label>
                  Color{" "}
                  <input
                    type="color"
                    value={band.color}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        bands: draft.bands.map((b, i) =>
                          i === index ? { ...b, color: e.target.value } : b,
                        ),
                      })
                    }
                  />
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={!!band.hidden}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        bands: draft.bands.map((b, i) =>
                          i === index ? { ...b, hidden: e.target.checked } : b,
                        ),
                      })
                    }
                  />{" "}
                  Hide
                </label>
                <button
                  type="button"
                  disabled={!index}
                  aria-label={"Move " + band.name + " up"}
                  onClick={() => {
                    const reordered = [...draft.bands];
                    [reordered[index - 1], reordered[index]] = [
                      reordered[index],
                      reordered[index - 1],
                    ];
                    setDraft({ ...draft, bands: reordered });
                  }}
                >
                  ↑
                </button>
              </div>
            ))}
            {draft.boxes.map((box, index) => (
              <label key={index}>
                Three boxes · {index + 1}
                <input
                  maxLength={32}
                  value={box}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      boxes: draft.boxes.map((b, i) =>
                        i === index ? e.target.value : b,
                      ),
                    })
                  }
                />
              </label>
            ))}
            <label>
              <input
                type="checkbox"
                checked={draft.dotted}
                onChange={(e) =>
                  setDraft({ ...draft, dotted: e.target.checked })
                }
              />{" "}
              Show scratch notes
            </label>
            <label>
              Footer note{" "}
              <input
                maxLength={120}
                value={draft.footer}
                onChange={(e) => setDraft({ ...draft, footer: e.target.value })}
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button className="btn" disabled={saving}>
              Save layout
            </button>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!note}
        onOpenChange={(value) => {
          if (!value) setNote(undefined);
        }}
      >
        <DialogContent>
          <DialogTitle>Planner note</DialogTitle>
          <DialogDescription>A personal note for this Oven.</DialogDescription>
          {note && (
            <form
              className="oven-planner-form"
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  await save({
                    operation: "note",
                    ...note,
                    done: note.status === "Done",
                  })
                )
                  setNote(undefined);
              }}
            >
              <label>
                Note{" "}
                <textarea
                  value={note.title}
                  maxLength={300}
                  readOnly={!editable}
                  onChange={(e) => setNote({ ...note, title: e.target.value })}
                />
              </label>
              <label>
                Time{" "}
                <input
                  type="time"
                  value={note.time || ""}
                  onChange={(e) => setNote({ ...note, time: e.target.value })}
                />
              </label>
              <label>
                List{" "}
                <select
                  value={note.list || "Notes"}
                  onChange={(e) => setNote({ ...note, list: e.target.value })}
                >
                  {plannerLists.map((list) => (
                    <option key={list}>{list}</option>
                  ))}
                </select>
              </label>
              <label>
                Color tag{" "}
                <input
                  type="color"
                  value={note.color || "#dce6d2"}
                  onChange={(e) => setNote({ ...note, color: e.target.value })}
                />
              </label>
              <label>
                Sticker{" "}
                <select
                  value={note.icon || ""}
                  onChange={(e) => setNote({ ...note, icon: e.target.value })}
                >
                  <option value="">None</option>
                  <option value="star">Star</option>
                  <option value="heart">Heart</option>
                  <option value="leaf">Leaf</option>
                </select>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={note.status === "Done"}
                  onChange={(e) =>
                    setNote({
                      ...note,
                      status: e.target.checked ? "Done" : "Planned",
                    })
                  }
                />{" "}
                Done
              </label>
              {error && <p role="alert">{error}</p>}
              {editable && (
                <div className="button-row">
                  <button
                    className="btn"
                    disabled={saving || !note.title?.trim()}
                  >
                    Save note
                  </button>
                  <button
                    type="button"
                    className="btn secondary"
                    disabled={saving}
                    onClick={async () => {
                      if (
                        await save({
                          operation: "note",
                          id: note.id,
                          title: "",
                        })
                      )
                        setNote(undefined);
                    }}
                  >
                    Remove note
                  </button>
                </div>
              )}
            </form>
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!placement}
        onOpenChange={(value) => {
          if (!value) setPlacement(undefined);
        }}
      >
        <DialogContent>
          <DialogTitle>Move planner item</DialogTitle>
          <DialogDescription>Change its date, band or time.</DialogDescription>
          {placement && (
            <form
              className="oven-planner-form"
              onSubmit={async (e: FormEvent) => {
                e.preventDefault();
                const { card, date, band, time } = placement;
                if (
                  await save({
                    operation: "move",
                    id: card.id,
                    kind: card.kind,
                    lineId: card.key,
                    expectedDate: card.date,
                    date,
                    band,
                    time,
                    color: placement.color,
                    icon: placement.icon,
                  })
                )
                  setPlacement(undefined);
              }}
            >
              <label>
                Date{" "}
                <input
                  required
                  type="date"
                  value={placement.date}
                  onChange={(e) =>
                    setPlacement({ ...placement, date: e.target.value })
                  }
                />
              </label>
              <label>
                Band{" "}
                <select
                  value={placement.band}
                  onChange={(e) =>
                    setPlacement({ ...placement, band: e.target.value })
                  }
                >
                  {bands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Time{" "}
                <input
                  type="time"
                  value={placement.time}
                  onChange={(e) =>
                    setPlacement({ ...placement, time: e.target.value })
                  }
                />
              </label>
              {placement.card.kind !== "note" && (
                <>
                  <label>
                    Color tag{" "}
                    <input
                      type="color"
                      value={placement.color || "#dce6d2"}
                      onChange={(e) =>
                        setPlacement({ ...placement, color: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    Sticker{" "}
                    <select
                      value={placement.icon || ""}
                      onChange={(e) =>
                        setPlacement({ ...placement, icon: e.target.value })
                      }
                    >
                      <option value="">None</option>
                      <option value="star">Star</option>
                      <option value="heart">Heart</option>
                      <option value="leaf">Leaf</option>
                    </select>
                  </label>
                </>
              )}
              {error && <p role="alert">{error}</p>}
              <button className="btn" disabled={saving}>
                Move item
              </button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
