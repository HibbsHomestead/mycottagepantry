// @vitest-environment node
import { expect, it, vi } from "vitest";
import { changePlanner } from "../../netlify/lib/oven-planner-handler";
import { recordLeftovers } from "../../netlify/lib/leftover-handler";
import {
  defaultBands,
  ovenPlannerCards,
  plannerWeek,
  validatePlannerBands,
} from "./oven-planner";
import { leftoverReport, saleableLeftover } from "./leftovers";
import { marketCapacity } from "./market-production";
import { demoData } from "./demo";
import type { Item, Workspace } from "./domain";

const stock = (quantity: number): Item => ({
  id: "bread",
  name: "Bread",
  workflow: "food",
  foodStockEnabled: true,
  stockCostKnown: true,
  cost: 1.5,
  quantity,
  price: 6,
});
const sample = (): Workspace => ({
  settings: [{ id: "settings", name: "Fixture Oven" }],
  products: [stock(10)],
  sales: [],
  events: [],
  event_pickups: [],
  event_batch_links: [],
  batches: [
    {
      id: "run-fixture",
      name: "Market run",
      date: "2027-01-01",
      productId: "bread",
      status: "completed",
      actualYield: 10,
      costSnapshot: { ingredient: 10 },
    },
  ],
});
function fixture(state = sample()) {
  const save = vi.fn(async (table: string, record: Item) => {
    state[table] ||= [];
    state[table] = [
      ...state[table].filter((row) => row.id !== record.id),
      record,
    ];
  });
  return {
    org: "fixture-oven",
    state,
    actor: "owner",
    role: "Owner",
    today: "2027-01-01",
    audit: vi.fn(async () => {}),
    save,
    recordSale: vi.fn(async () => {}),
    client: { query: vi.fn(async () => ({ rows: [] })) },
  };
}

it("uses configurable week boundaries and keeps all six bands", () => {
  expect(plannerWeek("2027-01-03", 1)).toBe("2026-12-28");
  expect(plannerWeek("2027-01-03", 0)).toBe("2027-01-03");
  expect(validatePlannerBands([...defaultBands].reverse())[0].name).toBe(
    "Notes",
  );
  expect(() => validatePlannerBands(defaultBands.slice(1))).toThrow();
});

it("projects the board stages and moves a run by editing its existing record", async () => {
  const ctx = fixture();
  ctx.state.batches[0] = {
    ...ctx.state.batches[0],
    status: "draft",
    productionVersion: 2,
    revision: 3,
    lines: [
      { id: "line-ingredients", name: "Bread", boardStage: "ingredients" },
      { id: "line-made", name: "Rolls", boardStage: "made" },
    ],
  };
  expect(ovenPlannerCards(ctx.state).map((card) => card.status)).toEqual([
    "Ingredients",
    "Made",
  ]);
  await changePlanner(
    {
      id: "run-fixture",
      name: "",
      operation: "move",
      kind: "run",
      date: "2027-01-03",
      expectedDate: "2027-01-01",
      band: "prep",
    },
    ctx,
  );
  expect(ctx.state.batches[0]).toMatchObject({
    date: "2027-01-03",
    revision: 4,
  });
  expect(
    ovenPlannerCards(ctx.state).map((card) => [
      card.date,
      card.band,
      card.status,
    ]),
  ).toEqual([
    ["2027-01-03", "prep", "Ingredients"],
    ["2027-01-03", "prep", "Made"],
  ]);
  expect(ctx.save.mock.calls.some(([table]) => table === "ledger")).toBe(false);
  await expect(
    changePlanner(
      {
        id: "run-fixture",
        name: "",
        operation: "move",
        kind: "run",
        expectedDate: "2027-01-01",
        date: "2027-01-04",
      },
      ctx,
    ),
  ).rejects.toThrow(/changed/);
});

it("keeps week notes and scratch notes separate and personal", async () => {
  const ctx = fixture();
  await changePlanner(
    {
      id: "",
      name: "",
      operation: "week",
      date: "2027-01-01",
      text: "Buy boxes",
    },
    ctx,
  );
  await changePlanner(
    {
      id: "",
      name: "",
      operation: "week",
      date: "2027-01-01",
      text: "Sketch",
      scratch: true,
    },
    ctx,
  );
  expect(ctx.state.settings[0].plannerPersonal.owner.weeks).toEqual({
    "2027-01-01": "Buy boxes",
    "2027-01-01:scratch": "Sketch",
  });
});

it("reports feasible market capacity without mutating the Oven", () => {
  const state = demoData();
  const product = state.products.find((p) => p.id === "loaf")!;
  const before = JSON.stringify(state);
  const result = marketCapacity(
    {
      id: "line",
      name: product.name,
      productId: product.id,
      mapping: { quantity: 1, unit: "loaves", verified: true },
    },
    state,
    [],
    7,
  );
  expect(result.packages).toBeGreaterThan(0);
  expect(result.packages).toBeLessThanOrEqual(7);
  expect(JSON.stringify(state)).toBe(before);
});

const session = () => ({
  id: "request-one",
  name: "",
  sourceKind: "run",
  sourceId: "run-fixture",
  rows: [
    {
      productId: "bread",
      taken: 10,
      sold: 4,
      leftover: 6,
      splits: [
        { outcomeId: "carry", quantity: 4 },
        { outcomeId: "waste", quantity: 2 },
      ],
    },
  ],
});
it("splits stock through balanced movements and posts waste once", async () => {
  const ctx = fixture();
  await recordLeftovers(session(), ctx);
  const original = ctx.state.products.find((row) => row.id === "bread")!;
  const carried = ctx.state.products.find(
    (row) => row.leftoverOrigin === "bread",
  )!;
  expect(original.quantity).toBe(4);
  expect(carried).toMatchObject({ quantity: 4, cost: 1.5, price: 6 });
  expect(ctx.state.ledger.map((row) => row.quantity)).toEqual([-4, 4, -2]);
  expect(ctx.state.journals[0].lines).toEqual([
    { account: "Inventory shrink/waste COGS", debit: 3, credit: 0 },
    { account: "Inventory asset", debit: 0, credit: 3 },
  ]);
  expect(leftoverReport(ctx.state, "2027-01")[0]).toMatchObject({
    waste: 2,
    expense: 300,
    ingredients: 200,
  });
  await recordLeftovers(session(), ctx);
  expect(ctx.state.ledger).toHaveLength(3);
  expect(
    saleableLeftover(
      { ...carried, leftoverExpires: "2027-01-01" },
      "2027-01-02",
    ),
  ).toBe(false);
});

it("rejects unbalanced splits before touching stock", async () => {
  const ctx = fixture();
  const data = session();
  data.rows[0].splits[1].quantity = 1;
  await expect(recordLeftovers(data, ctx)).rejects.toThrow(/Split exactly/);
  expect(ctx.save).not.toHaveBeenCalled();
});
