import { type Item, type Workspace } from "./domain";
import { productionDefinition, productionRequirements } from "./production";
import { combinedProductionRequirements } from "./production-run";

export function marketCapacity(
  line: Item,
  state: Workspace,
  other: Item[] = [],
  maximum = 100000,
) {
  const prepare = (row: Item, quantity: number): Item => {
    const product = state.products.find((p) => p.id === row.productId);
    if (!product) throw new Error("Product unavailable.");
    return {
      ...row,
      definition:
        row.definition ||
        productionDefinition(product, state, row.mapping || {}),
      quantity,
      output: undefined,
    };
  };
  try {
    const fixed = other.map((row) => prepare(row, row.quantity));
    const fits = (quantity: number) => {
      const result = combinedProductionRequirements(
        [...fixed, prepare(line, quantity)],
        state,
      );
      return (
        !result.shortages.length &&
        !result.allocationIssues.length &&
        result.products.every((p) => !p.error) &&
        result.requirements.some((r) => r.tracked)
      );
    };
    if (!fits(1)) return { packages: 0, batches: 0 };
    let low = 1,
      high = Math.min(2, maximum);
    while (high < maximum && fits(high)) {
      low = high;
      high = Math.min(maximum, high * 2);
    }
    if (high === maximum && fits(high)) low = high;
    while (high - low > 1) {
      const middle = Math.floor((low + high) / 2);
      if (fits(middle)) low = middle;
      else high = middle;
    }
    return {
      packages: low,
      batches: productionRequirements(prepare(line, low).definition, low)
        .multiplier,
    };
  } catch {
    return { packages: 0, batches: 0 };
  }
}

export function marketPackageMapping(
  product: Item,
  state: Workspace,
  prior: Record<string, unknown>,
) {
  if (prior.verified === true) return prior;
  const yieldUnit = state.recipes.find(
    (recipe) => recipe.id === product.recipeId,
  )?.yieldUnit;
  const savedQuantity = Number(product.unitsPerPackage);
  return typeof yieldUnit === "string" &&
    yieldUnit &&
    Number.isFinite(savedQuantity) &&
    savedQuantity > 0
    ? { quantity: savedQuantity, unit: yieldUnit, verified: true }
    : prior;
}
