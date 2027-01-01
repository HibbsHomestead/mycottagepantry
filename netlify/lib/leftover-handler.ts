import { randomUUID } from "node:crypto";
import { roundMoney, type Item, type Workspace } from "../../src/lib/domain";
import {
  leftoverDefaults,
  leftoverSources,
  type LeftoverOutcome,
} from "../../src/lib/leftovers";
import { plannerDay } from "../../src/lib/oven-planner";
import { finishedMovement } from "./product-workflow-handler";

type Stock = Parameters<typeof finishedMovement>[0];
const ids = /^[\w-]{1,160}$/;
const quantity = (value: unknown) => {
  const count = Number(value);
  if (!Number.isSafeInteger(count) || count < 0 || count > 100000)
    throw new Error("Use a whole package quantity between zero and 100,000.");
  return count;
};

export function validateOutcomes(raw: unknown): LeftoverOutcome[] {
  if (
    !Array.isArray(raw) ||
    !raw.length ||
    raw.length > 30 ||
    new Set(raw.map((item) => item?.id)).size !== raw.length
  )
    throw new Error("Choose between one and 30 unique outcomes.");
  return raw.map((value) => {
    if (
      !ids.test(value.id) ||
      typeof value.name !== "string" ||
      !value.name.trim() ||
      value.name.length > 60 ||
      !["stock", "revenue", "expense"].includes(value.type)
    )
      throw new Error("Enter a name and type for each outcome.");
    const optional = (key: string, max: number, integer = false) => {
      if (value[key] === "" || value[key] == null) return undefined;
      const n = Number(value[key]);
      if (
        !Number.isFinite(n) ||
        n < 0 ||
        n > max ||
        (integer && !Number.isInteger(n))
      )
        throw new Error("Check the outcome price, percentage or expiration.");
      return n;
    };
    return {
      id: value.id,
      name: value.name.trim(),
      type: value.type,
      hidden: value.hidden === true,
      price: value.type === "expense" ? undefined : optional("price", 1000000),
      discount: value.type === "stock" ? optional("discount", 100) : undefined,
      days: value.type === "stock" ? optional("days", 365, true) : undefined,
    };
  });
}

export async function recordLeftovers(
  data: Item,
  ctx: Stock & {
    state: Workspace;
    role: string;
    recordSale(item: Item): Promise<void>;
  },
) {
  if (!["Owner", "Manager"].includes(ctx.role))
    throw new Error("Only an Owner or Manager can record leftovers.");
  const settings = ctx.state.settings[0];
  if (data.operation === "outcomes") {
    await ctx.save("settings", {
      ...settings,
      leftoverOutcomes: validateOutcomes(data.outcomes),
    });
    return;
  }
  if (
    !["event", "run"].includes(data.sourceKind) ||
    !ids.test(data.sourceId) ||
    !ids.test(data.id)
  )
    throw new Error("Choose an Oven event or finished run.");
  const sources = leftoverSources(ctx.state, data.sourceKind, data.sourceId);
  if (
    !sources.available ||
    (sources.event &&
      sources.event.status !== "Completed" &&
      sources.event.endDate > ctx.today)
  )
    throw new Error("Choose a past Oven event or finished run.");
  const key = data.sourceKind + ":" + data.sourceId;
  const sessions = settings.leftoverSessions || {};
  if (sessions[key]?.id === data.id) return;
  if (sessions[key])
    throw new Error("Leftovers were already recorded for this event or run.");
  if (
    !Array.isArray(data.rows) ||
    !data.rows.length ||
    data.rows.length > 100 ||
    new Set(data.rows.map((row: Item) => row.productId)).size !==
      data.rows.length
  )
    throw new Error("Choose up to 100 unique products.");
  const outcomes: LeftoverOutcome[] =
    settings.leftoverOutcomes || leftoverDefaults;
  const rows = data.rows.map((row: Item) => {
    const source = sources.products.find(
      (item) => item.product.id === row.productId,
    );
    if (!source) throw new Error("Choose finished stock in this Oven.");
    const { product } = source;
    const taken = quantity(row.taken),
      sold = quantity(row.sold),
      leftover = quantity(row.leftover);
    if (sold > taken || leftover > taken - sold)
      throw new Error(
        "Sold and leftover quantities cannot exceed the quantity taken.",
      );
    if (data.sourceKind === "run" && taken > source.output)
      throw new Error("Quantity taken exceeds the actual finished output.");
    if (leftover > Number(product.quantity))
      throw new Error(
        `${product.name}: only ${product.quantity} finished packages are available.`,
      );
    if (
      leftover > 0 &&
      (product.stockCostKnown !== true ||
        !Number.isFinite(Number(product.cost)) ||
        product.cost == null ||
        Number(product.cost) < 0)
    )
      throw new Error(
        `${product.name}: finish recording the stock cost before posting leftovers.`,
      );
    if (!Array.isArray(row.splits) || row.splits.length > 30)
      throw new Error("Choose valid leftover outcomes.");
    const splits = row.splits
      .map((split: Item) => {
        const outcome = outcomes.find(
          (entry) => entry.id === split.outcomeId && !entry.hidden,
        );
        if (!outcome) throw new Error("Choose an available leftover outcome.");
        const count = quantity(split.quantity);
        const price =
          split.price === "" || split.price == null
            ? (outcome.price ?? product.price)
            : Number(split.price);
        if (
          outcome.type === "revenue" &&
          (!Number.isFinite(price) || price < 0 || price > 1000000)
        )
          throw new Error(
            "Enter an actual sale price for the revenue outcome.",
          );
        return { outcome, count, price };
      })
      .filter((split: any) => split.count > 0);
    if (
      splits.reduce((sum: number, split: any) => sum + split.count, 0) !==
      leftover
    )
      throw new Error("Split exactly the leftover quantity across outcomes.");
    return {
      product,
      taken,
      sold,
      leftover,
      splits,
      ingredientPerPackage: source.ingredientPerPackage,
    };
  });
  const recorded: Item[] = [];
  for (const {
    product,
    taken,
    sold,
    leftover,
    splits,
    ingredientPerPackage,
  } of rows) {
    const results: Item[] = [];
    const origin = product.leftoverOrigin || product.id;
    const originName =
      ctx.state.products.find((item) => item.id === origin)?.name ||
      product.name;
    for (const { outcome, count, price } of splits) {
      const cost = count * Number(product.cost || 0);
      const id = randomUUID();
      const ingredientCost =
        ingredientPerPackage == null
          ? null
          : roundMoney(ingredientPerPackage * count);
      if (outcome.type === "revenue") {
        await ctx.recordSale({
          id,
          name: product.name + " · " + outcome.name,
          productId: product.id,
          quantity: count,
          amount: price * count,
          date: ctx.today,
          channel: String(data.channel || "Other").slice(0, 40),
        });
      } else {
        await finishedMovement(ctx, product, id + "-out", -count, -cost, {
          type: outcome.type === "stock" ? "transfer_out" : "waste",
          sourceId: data.id,
          reason: outcome.name,
        });
        if (outcome.type === "stock") {
          const suggestedExpiry =
            outcome.days === undefined
              ? undefined
              : plannerDay(ctx.today, outcome.days);
          const expiry =
            [product.leftoverExpires, suggestedExpiry]
              .filter(Boolean)
              .sort()[0] || null;
          const updated: Item = {
            ...product,
            id,
            name: originName + " · " + outcome.name + " · " + ctx.today,
            workflow: product.workflow === "kit" ? "food" : product.workflow,
            quantity: 0,
            cost: 0,
            foodStockEnabled: true,
            // A carried package is sellable finished stock, not a new recipe definition.
            recipeId: null,
            kitComponents: [],
            price:
              outcome.price ??
              roundMoney(
                Number(product.price || 0) *
                  (1 - (outcome.discount || 0) / 100),
              ),
            leftoverOrigin: origin,
            leftoverOutcome: outcome.id,
            leftoverExpires: expiry,
          };
          await finishedMovement(ctx, updated, id + "-in", count, cost, {
            type: "transfer_in",
            sourceId: data.id,
            reason: outcome.name,
          });
        } else if (roundMoney(cost) > 0) {
          const account =
            outcome.id === "donate"
              ? "Advertising / marketing"
              : "Inventory shrink/waste COGS";
          await ctx.save("expenses", {
            id: "leftover-expense-" + id,
            name: outcome.name + " · " + product.name,
            date: ctx.today,
            amount: roundMoney(cost),
            category: account,
            inventory: false,
            status: "posted",
            transactionId: id,
            leftoverRecordId: data.id,
            ingredientCost,
          });
          await ctx.save("journals", {
            id,
            name: outcome.name + " · " + product.name,
            sourceId: data.id,
            date: ctx.today,
            status: "posted",
            lines: [
              { account, debit: roundMoney(cost), credit: 0 },
              {
                account: "Inventory asset",
                debit: 0,
                credit: roundMoney(cost),
              },
            ],
          });
        }
      }
      results.push({
        id,
        name: outcome.name,
        outcomeId: outcome.id,
        type: outcome.type,
        quantity: count,
        cost: roundMoney(cost),
        ingredientCost,
      });
    }
    recorded.push({
      id: product.id,
      name: product.name,
      productId: product.id,
      originProductId: origin,
      originName,
      taken,
      sold,
      leftover,
      splits: results,
    });
  }
  await ctx.save("settings", {
    ...settings,
    leftoverSessions: {
      ...sessions,
      [key]: {
        id: data.id,
        sourceId: data.sourceId,
        eventName: sources.event?.name,
        date: ctx.today,
        rows: recorded,
      },
    },
  });
  await ctx.audit("Leftovers recorded", key);
}
