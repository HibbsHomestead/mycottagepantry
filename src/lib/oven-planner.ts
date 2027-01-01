import { validateDate, type Workspace } from "./domain";
import { productionRunLines } from "./production-run";

export const plannerLayouts = [
  "Color blocks",
  "Month",
  "Three boxes",
  "Horizontal",
  "Week + lists",
  "Checklist",
  "Hourly",
  "Seven boxes",
] as const;
export type PlannerLayout = (typeof plannerLayouts)[number];
export const plannerLists = [
  "Bake list",
  "Shopping list",
  "Errands",
  "Calls and emails",
  "Notes",
] as const;
export const defaultBands = [
  { id: "prep", name: "Prep", color: "#dce6d2" },
  { id: "bake", name: "Bake", color: "#f4dfc9" },
  { id: "pack", name: "Pack", color: "#e9dded" },
  { id: "pickup", name: "Deliver/Pickup", color: "#dbebef" },
  { id: "market", name: "Market", color: "#f6e8bb" },
  { id: "notes", name: "Notes", color: "#eee8db" },
];
export type PlannerCard = {
  id: string;
  kind: "run" | "event" | "pickup" | "note";
  title: string;
  date: string;
  time?: string;
  endTime?: string;
  band: string;
  status: "Planned" | "Ingredients" | "Made" | "Done";
  reference?: string;
  color?: string;
  icon?: string;
  key?: string;
};

export function plannerDay(day: string, offset: number) {
  return new Date(
    Date.parse(validateDate(day) + "T12:00:00Z") + offset * 86400000,
  )
    .toISOString()
    .slice(0, 10);
}
export function plannerWeek(day: string, starts: number) {
  const weekday = new Date(day + "T12:00:00Z").getUTCDay();
  return plannerDay(day, -((weekday - starts + 7) % 7));
}

export function ovenPlannerCards(state: Workspace): PlannerCard[] {
  const settings = state.settings?.[0];
  const placements = settings?.plannerPlacements || {};
  const make = (card: PlannerCard) => ({
    ...card,
    ...placements[card.kind + ":" + card.id],
    ...(card.key ? placements[card.kind + ":" + card.id + ":" + card.key] : {}),
  });
  const events = (state.events || []).filter(
    (e) => e.status !== "Canceled" && e.status !== "Cancelled",
  );
  return [
    ...(state.batches || [])
      .filter((run) => run.status !== "canceled")
      .flatMap((run) => {
        const lines = productionRunLines(run);
        const rows = lines.length ? lines : [run];
        return rows.map((line) => {
          const status =
            run.status === "completed"
              ? "Done"
              : line.boardStage === "made"
                ? "Made"
                : line.boardStage === "planned"
                  ? "Planned"
                  : line.boardStage === "ingredients" ||
                      run.status === "scheduled"
                    ? "Ingredients"
                    : "Planned";
          return make({
            id: run.id,
            key: line.id === run.id ? undefined : line.id,
            kind: "run",
            title: line.name || run.name,
            date: run.date,
            band: "bake",
            status,
          });
        });
      }),
    ...events.map((event) =>
      make({
        id: event.id,
        kind: "event",
        title: event.name,
        date: event.startDate,
        time: event.startTime,
        endTime: event.endTime,
        band: /pickup/i.test(event.type) ? "pickup" : "market",
        status: event.status === "Completed" ? "Done" : "Planned",
      }),
    ),
    ...(state.event_pickups || []).flatMap((link) => {
      const event = events.find((e) => e.id === link.eventId);
      return event
        ? [
            make({
              id: link.id,
              kind: "pickup",
              title: "Pre-order pickup",
              reference: event.id,
              date: link.plannerDate || event.startDate,
              time: link.plannerTime || event.startTime,
              endTime: link.plannerTime ? undefined : event.endTime,
              band: "pickup",
              status: link.pickupStatus === "Picked up" ? "Done" : "Planned",
            }),
          ]
        : [];
    }),
    ...(Object.values(settings?.personalPlanner?.notes || {}) as PlannerCard[]),
  ].filter((card) => /^\d{4}-\d{2}-\d{2}$/.test(card.date));
}

export function validatePlannerBands(raw: unknown) {
  if (
    !Array.isArray(raw) ||
    raw.length !== 6 ||
    new Set(raw.map((b) => b?.id)).size !== 6
  )
    throw new Error("Keep six unique planner bands.");
  return raw.map((b) => {
    if (
      !defaultBands.some((band) => band.id === b.id) ||
      typeof b.name !== "string" ||
      !b.name.trim() ||
      b.name.length > 32 ||
      !/^#[0-9a-f]{6}$/i.test(b.color)
    )
      throw new Error("Choose a band name and color.");
    return {
      id: b.id,
      name: b.name.trim(),
      color: b.color,
      hidden: b.hidden === true,
    };
  });
}
