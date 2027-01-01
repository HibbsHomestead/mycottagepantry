import type { Item, Workspace } from "./domain";
import { productionRunLines } from "./production-run";
import { tracksFinishedStock } from "./product-workflows";

export const leftoverDefaults = [
  { id: "carry", name: "Carry to next market", type: "stock" },
  { id: "day-old", name: "Day-old discount", type: "stock" },
  { id: "donate", name: "Give away / donate", type: "expense" },
  { id: "personal", name: "Staff or personal use", type: "expense" },
  { id: "waste", name: "Discard / waste", type: "expense" },
] as const;
export type LeftoverOutcome = {
  id: string;
  name: string;
  type: "stock" | "revenue" | "expense";
  price?: number;
  discount?: number;
  days?: number;
  hidden?: boolean;
};
export function saleableLeftover(product: Item, today: string) {
  return (
    !product.leftoverOrigin ||
    (Number(product.quantity) > 0 &&
      (!product.leftoverExpires || product.leftoverExpires >= today))
  );
}

export function leftoverSources(
  w: Workspace,
  kind: "event" | "run",
  id: string,
) {
  const event =
    kind === "event" ? w.events?.find((e) => e.id === id) : undefined;
  const runs = (w.batches || []).filter(
    (run) =>
      run.status === "completed" &&
      (kind === "run"
        ? run.id === id
        : run.eventId === id ||
          w.event_batch_links?.some(
            (link) => link.eventId === id && link.recordId === run.id,
          )),
  );
  const output = new Map<string, number>();
  const ingredients = new Map<string, { packages: number; amount: number }>();
  for (const run of runs) {
    const lines = productionRunLines(run);
    for (const line of lines.length ? lines : [run]) {
      if (!line.productId || line.basketMode === "in-run-component") continue;
      const count = Number(line.actualYield ?? line.output ?? line.yield ?? 0);
      output.set(line.productId, (output.get(line.productId) || 0) + count);
      if (count > 0 && Number.isFinite(line.costSnapshot?.ingredient)) {
        const basis = ingredients.get(line.productId) || {
          packages: 0,
          amount: 0,
        };
        ingredients.set(line.productId, {
          packages: basis.packages + count,
          amount: basis.amount + line.costSnapshot.ingredient,
        });
      }
    }
  }
  return {
    available: !!event || runs.length > 0,
    event,
    products: (w.products || [])
      .filter(
        (p) =>
          !p.archived &&
          (kind === 'event' || !p.leftoverOrigin) &&
          !p.unpackagedOutput &&
          tracksFinishedStock(p) &&
          (kind === "event" || output.has(p.id)),
      )
      .map((product) => {
        const basis = ingredients.get(product.id);
        return {
          product,
          output: output.get(product.id) || 0,
          ingredientPerPackage: basis
            ? basis.amount / basis.packages
            : undefined,
        };
      }),
  };
}

export function leftoverReport(w: Workspace, month: string) {
  const groups = new Map<
    string,
    {
      name: string;
      waste: number;
      giveaways: number;
      other: number;
      expense: number;
      ingredients: number;
      sold: number;
      net: number;
    }
  >();
  const get = (id: string, name: string) => {
    if (!groups.has(id))
      groups.set(id, {
        name,
        waste: 0,
        giveaways: 0,
        other: 0,
        expense: 0,
        ingredients: 0,
        sold: 0,
        net: 0,
      });
    return groups.get(id)!;
  };
  for (const session of Object.values(
    w.settings?.[0]?.leftoverSessions || {},
  ) as Item[]) {
    if (!session.date.startsWith(month)) continue;
    for (const row of session.rows as Item[])
      for (const split of row.splits as Item[]) {
        if (split.type !== "expense") continue;
        const total = get(row.originProductId || row.productId, row.originName || row.name);
        if (split.outcomeId === "waste") total.waste += split.quantity;
        else if (split.outcomeId === "donate")
          total.giveaways += split.quantity;
        else total.other += split.quantity;
        total.expense += Math.round(split.cost * 100);
        if (split.ingredientCost != null)
          total.ingredients += Math.round(split.ingredientCost * 100);
      }
  }
  for (const sale of w.sales || []) {
    if (!sale.date?.startsWith(month)) continue;
    const product = w.products?.find((p) => p.id === sale.productId);
    const origin = sale.leftoverOrigin || product?.leftoverOrigin;
    if (!origin) continue;
    const total = get(
      origin,
      w.products?.find((p) => p.id === origin)?.name ||
        product?.name ||
        "Product",
    );
    total.sold += Number(sale.quantity || 0);
    total.net += Math.round(Number(sale.amount || 0) * 100);
  }
  return [...groups.values()];
}
