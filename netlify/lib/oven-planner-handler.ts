import { productionRunLines } from "../../src/lib/production-run";
import { validateDate, type Item, type Workspace } from "../../src/lib/domain";
import {
  defaultBands,
  plannerLayouts,
  plannerLists,
  validatePlannerBands,
} from "../../src/lib/oven-planner";
import { moveEvent } from "../../src/lib/event-calendar";
import { handleEvent } from "./events-handler";

const idPattern = /^[\w-]{1,200}$/;
const clip = (value: unknown, max: number) =>
  String(value ?? "")
    .trim()
    .slice(0, max);
const clock = (value: unknown) =>
  typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
    ? value
    : undefined;

export async function changePlanner(
  data: Item,
  ctx: {
    client: { query(sql: string, params?: unknown[]): Promise<any> };
    org: string;
    actor: string;
    role: string;
    state: Workspace;
    save(table: string, record: Item): Promise<void>;
    audit(name: string, detail: string): Promise<unknown>;
  },
) {
  const { state, actor, save } = ctx;
  if (!["Owner", "Manager"].includes(ctx.role))
    throw new Error("Only an Owner or Manager can change the planner.");
  const settings = state.settings[0];
  const all = settings.plannerPersonal || {};
  const personal = { ...(all[actor] || {}) };
  if (data.operation === "preferences") {
    if (!plannerLayouts.includes(data.layout) || ![0, 1].includes(data.starts))
      throw new Error("Choose a supported layout and week start.");
    personal.layout = data.layout;
    personal.starts = data.starts;
    personal.bands = validatePlannerBands(data.bands);
    personal.dotted = data.dotted === true;
    personal.footer = clip(data.footer, 120);
    personal.boxes =
      Array.isArray(data.boxes) && data.boxes.length === 3
        ? data.boxes.map((part: unknown) => clip(part, 32))
        : ["Prep", "Bake", "Pickup or Market"];
  } else if (data.operation === "week") {
    const day = validateDate(data.date);
    const weeks = {
      ...(personal.weeks || {}),
      [day + (data.scratch === true ? ":scratch" : "")]: clip(data.text, 2500),
    };
    personal.weeks = Object.fromEntries(
      Object.entries(weeks)
        .sort(([a], [b]) => b.localeCompare(a))
        .slice(0, 104),
    );
  } else if (data.operation === "note") {
    if (!idPattern.test(data.id)) throw new Error("Invalid note reference.");
    const notes = { ...(personal.notes || {}) };
    const title = clip(data.title, 300);
    if (!title) delete notes[data.id];
    else
      notes[data.id] = {
        id: data.id,
        title,
        kind: "note",
        date: validateDate(data.date),
        band: defaultBands.some((b) => b.id === data.band)
          ? data.band
          : "notes",
        status: data.done === true ? "Done" : "Planned",
        time: clock(data.time),
        color: /^#[0-9a-f]{6}$/i.test(data.color || "")
          ? data.color
          : undefined,
        icon: ["star", "heart", "leaf"].includes(data.icon)
          ? data.icon
          : undefined,
        list: plannerLists.includes(data.list) ? data.list : "Notes",
      };
    if (Object.keys(notes).length > 400)
      throw new Error("Clear an old note before adding another.");
    personal.notes = notes;
  } else if (data.operation === "move") {
    if (
      !idPattern.test(data.id) ||
      !["run", "event", "pickup", "note"].includes(data.kind)
    )
      throw new Error("Choose a planner item.");
    const date = validateDate(data.date);
    if (date < "1900-01-01" || date > "2199-12-31")
      throw new Error("Choose a date between 1900 and 2199.");
    const band = defaultBands.some((b) => b.id === data.band)
      ? data.band
      : "notes";
    const time = clock(data.time);
    if (data.kind === "note") {
      const note = personal.notes?.[data.id];
      if (!note) throw new Error("Note unavailable.");
      personal.notes = {
        ...personal.notes,
        [data.id]: { ...note, date, band, time: time || note.time },
      };
    } else {
      let key = data.kind + ":" + data.id;
      const placements = settings.plannerPlacements || {};
      if (data.kind === "run") {
        const run = state.batches.find((row) => row.id === data.id);
        if (
          !run ||
          !["draft", "scheduled", "planned", "in_progress"].includes(run.status)
        )
          throw new Error("Only open runs can be rescheduled.");
        if (data.lineId != null) {
          if (!productionRunLines(run).some((line) => line.id === data.lineId))
            throw new Error("The card changed. Refresh before rescheduling.");
          key += ":" + data.lineId;
        }
        if (run.date !== data.expectedDate)
          throw new Error("The run changed. Refresh before rescheduling.");
        await save("batches", {
          ...run,
          date,
          ...(run.productionVersion === 2
            ? { revision: Number(run.revision || 0) + 1 }
            : {}),
        });
      } else if (data.kind === "event") {
        const event = state.events.find((row) => row.id === data.id);
        if (
          !event ||
          event.status === "Completed" ||
          event.status === "Cancelled"
        )
          throw new Error("Only open events can be rescheduled.");
        if (event.startDate !== data.expectedDate)
          throw new Error("The event changed. Refresh before rescheduling.");
        await handleEvent(
          "eventSave",
          { ...moveEvent(event, date, time), expectedRevision: event.revision },
          ctx,
        );
      } else {
        const pickup = state.event_pickups.find((row) => row.id === data.id);
        if (!pickup || pickup.pickupStatus === "Picked up")
          throw new Error("Only pending pickups can be rescheduled.");
        const event = state.events.find((row) => row.id === pickup.eventId);
        if ((pickup.plannerDate || event?.startDate) !== data.expectedDate)
          throw new Error("The pickup changed. Refresh before rescheduling.");
        await ctx.client.query(
          "UPDATE event_pickups SET data=$3, updated_at=now() WHERE business_id=$1 AND id=$2",
          [
            ctx.org,
            pickup.id,
            JSON.stringify({
              ...pickup,
              plannerDate: date,
              plannerTime: time || pickup.plannerTime,
            }),
          ],
        );
      }
      settings.plannerPlacements = {
        ...placements,
        [key]: {
          ...placements[key],
          band,
          ...(time && data.kind !== "event" ? { time } : {}),
          ...(/^#[0-9a-f]{6}$/i.test(data.color || "")
            ? { color: data.color }
            : {}),
          ...(["star", "heart", "leaf"].includes(data.icon)
            ? { icon: data.icon }
            : {}),
        },
      };
    }
  } else throw new Error("Choose a planner action.");
  await save("settings", {
    ...settings,
    plannerPersonal: { ...all, [actor]: personal },
  });
}
