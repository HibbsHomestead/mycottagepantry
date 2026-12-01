import { resaleCostBasis } from './resale-cost'
import { handmadeBom, handmadeEstimate } from './handmade'
import { configuredTaxRates } from './tax-configuration'
import {
  categoryTaxState,
  businessClassifications,
  classificationIds,
  productClassification,
} from './product-categories'
import { assertSamePreparedSource, preparedEstimateRate } from './prepared-requirement'

export type Item = { id: string; name: string; [key: string]: any }
export type Workspace = { [key: string]: Item[] }
export const units: Record<string, { category: string; factor: number }> = {
  mg: { category: 'weight', factor: 0.001 },
  g: { category: 'weight', factor: 1 },
  kg: { category: 'weight', factor: 1000 },
  oz: { category: 'weight', factor: 28.349523125 },
  lb: { category: 'weight', factor: 453.59237 },
  ml: { category: 'volume', factor: 1 },
  l: { category: 'volume', factor: 1000 },
  'fl oz': { category: 'volume', factor: 29.5735295625 },
  cup: { category: 'volume', factor: 236.5882365 },
  tbsp: { category: 'volume', factor: 14.78676478125 },
  tsp: { category: 'volume', factor: 4.92892159375 },
  // US liquid gallon = 231 cubic inches; inch = exactly 25.4 mm (NIST).
  pint: { category: 'volume', factor: 473.176473 },
  quart: { category: 'volume', factor: 946.352946 },
  gallon: { category: 'volume', factor: 3785.411784 },
  mm: { category: 'length', factor: 0.001 },
  cm: { category: 'length', factor: 0.01 },
  m: { category: 'length', factor: 1 },
  in: { category: 'length', factor: 0.0254 },
  ft: { category: 'length', factor: 0.3048 },
  yd: { category: 'length', factor: 0.9144 },
  each: { category: 'count', factor: 1 },
  sheet: { category: 'sheet', factor: 1 },
  dozen: { category: 'count', factor: 12 },
  package: { category: 'count', factor: 0 },
  case: { category: 'count', factor: 0 },
  bag: { category: 'count', factor: 0 },
  bottle: { category: 'count', factor: 0 },
  jar: { category: 'count', factor: 0 },
  can: { category: 'count', factor: 0 },
  box: { category: 'count', factor: 0 },
  pack: { category: 'count', factor: 0 },
  bundle: { category: 'count', factor: 0 },
  roll: { category: 'count', factor: 0 },
}
/** IDs are persisted unchanged; labels make the existing US convention explicit. */
export function unitLabel(unit: string) {
  return (
    (
      {
        ml: 'mL',
        l: 'L',
        oz: 'oz (weight)',
        'fl oz': 'US fl oz',
        cup: 'US cup',
        tsp: 'US tsp',
        tbsp: 'US tbsp',
        pint: 'US liquid pint',
        quart: 'US liquid quart',
        gallon: 'US gallon',
      } as Record<string, string>
    )[unit] || unit
  )
}
/** For new imports only: ambiguous regional volume measures require review. */
export function normalizeUnit(
  raw: string,
  usVolumeConfirmed = false,
): string | null {
  const text = raw.trim().toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ')
  if (/imperial|metric cup|uk/.test(text)) return null
  const explicitUS = /^us /.test(text)
  const value = text.replace(/^us /, '')
  const aliases: Record<string, string> = {
    milligram: 'mg',
    milligrams: 'mg',
    gram: 'g',
    grams: 'g',
    kilograms: 'kg',
    kilogram: 'kg',
    ounce: 'oz',
    ounces: 'oz',
    lbs: 'lb',
    pound: 'lb',
    pounds: 'lb',
    milliliter: 'ml',
    milliliters: 'ml',
    millilitre: 'ml',
    millilitres: 'ml',
    liter: 'l',
    liters: 'l',
    litre: 'l',
    litres: 'l',
    gallons: 'gallon',
    gal: 'gallon',
    quarts: 'quart',
    qt: 'quart',
    pints: 'pint',
    pt: 'pint',
    cups: 'cup',
    teaspoons: 'tsp',
    teaspoon: 'tsp',
    tablespoons: 'tbsp',
    tablespoon: 'tbsp',
    'fluid ounce': 'fl oz',
    'fluid ounces': 'fl oz',
    'fl oz': 'fl oz',
    ea: 'each',
    pieces: 'each',
    bags: 'bag',
    bottles: 'bottle',
    jars: 'jar',
    cans: 'can',
    boxes: 'box',
    packs: 'pack',
    cases: 'case',
    rolls: 'roll',
    packages: 'package',
  }
  const id = aliases[value] || value
  if (!Object.hasOwn(units, id)) return null
  if (
    ['tsp', 'tbsp', 'fl oz', 'cup', 'pint', 'quart', 'gallon'].includes(id) &&
    !explicitUS &&
    !usVolumeConfirmed
  )
    return null
  return id
}
export function parseQuantity(value: unknown): number {
  if (typeof value === 'number') return value
  const text = String(value ?? '').trim()
  const fraction = text.match(/^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/)
  if (fraction)
    return Number(fraction[3]) > 0
      ? Number(fraction[1] || 0) + Number(fraction[2]) / Number(fraction[3])
      : NaN
  return text ? Number(text) : NaN
}
export function ingredientUnits(conversions: any[] = []) {
  const registry = { ...units }
  for (const c of conversions)
    if (c.verified && c.unitDefinition) {
      const d = c.unitDefinition
      if (
        (units[d.abbreviation] &&
          ![
            'mg',
            'pint',
            'quart',
            'gallon',
            'bag',
            'bottle',
            'jar',
            'can',
            'box',
            'pack',
            'roll',
            'bundle',
          ].includes(d.abbreviation)) ||
        d.category !== 'count' ||
        !Number.isFinite(d.factor) ||
        d.factor <= 0
      )
        continue
      registry[d.abbreviation] = { category: 'count', factor: d.factor }
    }
  return registry
}
export function convert(
  q: number | string,
  from: string,
  to: string,
  conversions: any[] = [],
) {
  q = number(q, 'Quantity')
  const registry = ingredientUnits(conversions)
  const a = registry[from],
    b = registry[to]
  if (!a || !b)
    throw new Error('Choose a supported unit or define a custom count unit.')
  if (from === to) return q
  // An explicit ingredient-specific measurement takes precedence over a generic measure.
  const direct = conversions.find(
    (c) =>
      c.verified &&
      ((c.from === from && c.to === to) || (c.from === to && c.to === from)),
  )
  if (direct) {
    const x = number(direct.amountFrom, 'Conversion from quantity', 0.000001)
    const y = number(direct.amountTo, 'Conversion to quantity', 0.000001)
    return direct.from === from ? (q * y) / x : (q * x) / y
  }
  if (a.category === b.category && a.factor > 0 && b.factor > 0)
    return (q * a.factor) / b.factor
  const key = (unit: string) =>
    registry[unit].factor > 0 ? registry[unit].category : unit
  // Contextual package definitions can chain, e.g. case -> bottle -> gallon.
  // Dimension nodes include built-in factors, never an assumed package size.
  const graph = new Map<string, { to: string; ratio: number }[]>()
  for (const c of conversions) {
    if (!c.verified || !registry[c.from] || !registry[c.to]) continue
    const x =
      number(c.amountFrom, 'Conversion from quantity', 0.000001) *
      (registry[c.from].factor || 1)
    const y =
      number(c.amountTo, 'Conversion to quantity', 0.000001) *
      (registry[c.to].factor || 1)
    const f = key(c.from),
      t = key(c.to)
    graph.set(f, [...(graph.get(f) || []), { to: t, ratio: y / x }])
    graph.set(t, [...(graph.get(t) || []), { to: f, ratio: x / y }])
  }
  const ratios = new Map<string, number>([[key(from), 1]])
  const queue = [key(from)]
  for (let index = 0; index < queue.length; index++) {
    const node = queue[index]
    for (const edge of graph.get(node) || []) {
      const ratio = ratios.get(node)! * edge.ratio
      const existing = ratios.get(edge.to)
      if (existing !== undefined) {
        if (
          Math.abs(existing - ratio) >
          1e-9 * Math.max(Math.abs(existing), Math.abs(ratio))
        )
          throw new Error('Conflicting verified conversions require review.')
      } else {
        ratios.set(edge.to, ratio)
        queue.push(edge.to)
      }
    }
  }
  const ratio = ratios.get(key(to))
  if (ratio !== undefined)
    return (q * (a.factor || 1) * ratio) / (b.factor || 1)
  throw new Error(
    `A verified unit conversion from ${from} to ${to} is required.`,
  )
}
/** Only a missing relationship permits a display fallback; malformed data still throws. */
export function isMissingUnitConversion(
  error: unknown,
  from: string,
  to: string,
) {
  return (
    error instanceof Error &&
    error.message ===
      `A verified unit conversion from ${from} to ${to} is required.`
  )
}
export const baseUnit = (unit: string, conversions: any[] = []) => {
  const registry = ingredientUnits(conversions)
  if (!registry[unit]) throw new Error('Choose a supported unit.')
  return (
    { weight: 'g', volume: 'ml', count: 'each', length: 'm' } as Record<
      string,
      string
    >
  )[registry[unit].category]
}

export function number(value: unknown, label: string, min = 0) {
  const n =
    typeof value === 'string' && value.includes('/')
      ? parseQuantity(value)
      : Number(value)
  if (!Number.isFinite(n) || n < min)
    throw new Error(`${label} must be at least ${min}.`)
  return n
}
export function recipeCost(
  recipe: Item,
  ingredients: Item[],
  recipes?: Item[],
): number {
  return costBreakdown(recipe, ingredients, { recipes }).total
}

/** A base batch expands its saved raw lines; prepared-stock lines stay intact. */
export function effectiveRecipeLines(
  recipe: Item,
  recipes?: Item[],
  path: string[] = [],
): any[] {
  if (path.includes(recipe.id))
    throw new Error(
      'A recipe cannot contain itself, directly or through another recipe.',
    )
  const own = (recipe.lines || []).map((line: any) => ({
    ...line,
    ...(path.length ? { sourceRecipePath: [...path, recipe.id] } : {}),
  }))
  if (!recipe.baseRecipeId) return own
  const base =
    recipes?.find((r) => r.id === recipe.baseRecipeId) ||
    (!recipes ? recipe.baseRecipe : undefined)
  if (!base || base.id !== recipe.baseRecipeId)
    throw new Error('The linked base recipe is unavailable in this oven.')
  const scale = number(recipe.baseMultiplier, 'Base batch multiplier', 0.000001)
  return [
    ...effectiveRecipeLines(base, recipes, [...path, recipe.id]).map(
      (line) => ({
        ...line,
        quantity:
          number(line.quantity, 'Base ingredient quantity', 0.000001) * scale,
      }),
    ),
    ...own,
  ]
}

export function baseIngredientOverlap(recipe: Item, recipes: Item[]) {
  if (!recipe.baseRecipeId) return null
  const base = recipes.find((r) => r.id === recipe.baseRecipeId)
  if (!base) return null
  const baseLines = effectiveRecipeLines(base, recipes)
  const ids = [
    ...new Set<string>(
      (recipe.lines || [])
        .filter((line: any) =>
          baseLines.some((b) => b.ingredientId === line.ingredientId),
        )
        .map((line: any) => line.ingredientId),
    ),
  ]
  return ids.length
    ? {
        ids,
        approval: JSON.stringify([
          recipe.baseRecipeId,
          Number(recipe.baseMultiplier),
          baseLines.map((l) => [l.ingredientId, Number(l.quantity), l.unit]),
          (recipe.lines || []).map((l: any) => [
            l.ingredientId,
            Number(l.quantity),
            l.unit,
          ]),
        ]),
      }
    : null
}

/** Non-edible usage stays separate from recipe.lines and all food declarations. */
export function effectiveProductionSupplies(
  recipe: Item,
  recipes?: Item[],
  path: string[] = [],
): Item[] {
  if (path.includes(recipe.id))
    throw new Error('Recipe base cycle requires review.')
  const own = (recipe.productionSupplies || []).map((line: Item) => ({
    ...line,
    productionSupply: true,
  }))
  if (!recipe.baseRecipeId) return own
  const base =
    recipes?.find((r) => r.id === recipe.baseRecipeId) || recipe.baseRecipe
  if (!base) throw new Error('Linked base recipe is unavailable.')
  const scale = number(recipe.baseMultiplier, 'Base batch multiplier', 0.000001)
  return [
    ...effectiveProductionSupplies(base, recipes, [...path, recipe.id]).map(
      (line) => ({
        ...line,
        quantity: number(line.quantity, 'Supply quantity') * scale,
      }),
    ),
    ...own,
  ]
}

export function isProductionSupply(item: Item) {
  return ['supply', 'material', 'packaging'].includes(item.usedAs)
}

export function recipeInputLines(recipe: Item, recipes?: Item[]): Item[] {
  return [
    ...effectiveRecipeLines(recipe, recipes),
    ...effectiveProductionSupplies(recipe, recipes),
  ]
}

export function knownCurrentIngredientCost(item: Item): number | undefined {
  const price = item.currentCost ?? item.cost
  return !item.needsCostSetup && price != null && price !== '' &&
    Number.isFinite(Number(price)) && Number(price) >= 0
    ? Number(price)
    : undefined
}

/** Aggregate production inputs before an actual-use override or stock deduction. */
export function recipeProductionLines(
  recipe: Item,
  ingredients: Item[],
  recipes?: Item[],
): any[] {
  if (!recipe.baseRecipeId && !(recipe.productionSupplies || []).length &&
    !(recipe.lines || []).some((line: Item) => line.prepared))
    return (recipe.lines || []).map((line: any) => ({
      ...line,
      sources: [line],
    }))
  const result = new Map<string, any>()
  for (const line of recipeInputLines(recipe, recipes)) {
    const item = ingredients.find((i) => i.id === line.ingredientId)
    if (!item) throw new Error('Ingredient is unavailable.')
    const quantity = convert(
      line.quantity,
      line.unit,
      item.unit,
      item.conversions,
    )
    const prior = result.get(item.id)
    if (prior) {
      assertSamePreparedSource(prior, line, item.name)
      prior.quantity += quantity
      prior.sources.push(line)
    } else
      result.set(item.id, {
        ingredientId: item.id,
        productionSupply: line.productionSupply === true,
        prepared: line.prepared,
        quantity,
        unit: item.unit,
        sources: [line],
      })
  }
  return [...result.values()]
}

export function packagingLines(product: Item): any[] {
  return (
    product.packagingLines ??
    (product.packagingId
      ? [
          {
            ingredientId: product.packagingId,
            quantity: product.packagingQuantity ?? 1,
            unit: 'each',
            required: true,
          },
        ]
      : [])
  )
}

export function flatRecipePackagingCost(recipe: Item, product?: Item) {
  return product?.unpackagedOutput === true ? 0 : number(recipe.packagingCost || 0, 'Batch packaging')
}
export function resolvePackagingCost(
  line: Record<string, unknown>,
  ingredients: Item[],
  { packages = 1, historical = false, basket = false } = {},
) {
  const item = ingredients.find((entry) => entry.id === line.ingredientId && entry.usedAs === 'packaging')
  if (!item) throw new Error('Choose an available packaging item.')
  const unit = (typeof line.unit === 'string' && line.unit) || (basket ? item.unit : 'each')
  const quantity = number(line.quantity, 'Packaging quantity', basket ? 0.000001 : 0)
  let matchingQuantity: number
  try {
    matchingQuantity = convert(1, unit, item.unit, item.conversions)
  } catch {
    throw new Error(`Needs unit conversion: ${unitLabel(unit)} to ${unitLabel(item.unit)} for ${item.name}.`)
  }
  const price = historical ? item.cost : (item.currentCost ?? item.cost)
  if ((!historical && item.needsCostSetup) || price == null || String(price).trim() === '')
    throw new Error(`Missing cost for ${item.name}.`)
  const unitCost = number(price, 'Packaging cost')
  const inventoryQuantity = quantity * matchingQuantity * packages
  return {
    ...line, name: item.name, inventoryQuantity, storageUnit: item.unit,
    unit, unitCost, matchingUnitCost: matchingQuantity * unitCost,
    cost: inventoryQuantity * unitCost,
  }
}

export function costBreakdown(
  recipe: Item,
  ingredients: Item[],
  options: any = {},
): {
  lines: any[]
  packaging: any[]
  supplies: any[]
  suppliesCost: number
  ingredient: number
  packagingCost: number
  laborMinutes: number
  laborRate: number
  labor: number
  overhead: number
  waste: number
  total: number
  plannedYield: number
  actualYield: number
  packages: number
  unitsPerPackage: number
  perItem: number
  perPackage: number
} {
  const multiplier = number(
    options.multiplier ?? 1,
    'Batch multiplier',
    0.000001,
  )
  const recipeLines = effectiveRecipeLines(recipe, options.recipes)
  const base = recipe.baseRecipeId
    ? options.recipes?.find((r: Item) => r.id === recipe.baseRecipeId) ||
      recipe.baseRecipe
    : undefined
  const baseCost: { overhead: number; waste: number } | undefined =
    options.baseCostOverride ||
    (base
      ? costBreakdown(base, ingredients, {
          recipes: options.recipes,
          multiplier:
            multiplier *
            number(recipe.baseMultiplier, 'Base batch multiplier', 0.000001),
          reusableBase: true,
          historical: options.historical,
        })
      : undefined)
  const plannedYield =
    number(recipe.yield, 'Recipe yield', 0.000001) * multiplier
  const actualYield = number(
    options.actualYield ?? plannedYield,
    'Actual yield',
    0.000001,
  )
  const missingCosts = recipeLines.filter((line: any) => {
    const i = ingredients.find((i) => i.id === line.ingredientId)
    if (!i || i.needsCostSetup) return true
    const price = line.prepared && !options.historical
      ? preparedEstimateRate(line, i)
      : i.currentCost ?? i.cost
    if (
      price == null ||
      price === '' ||
      !Number.isFinite(Number(price)) ||
      Number(price) < 0
    )
      return true
    try {
      convert(line.quantity, line.unit, i.unit, i.conversions)
      return false
    } catch {
      return true
    }
  }).length
  if (
    missingCosts &&
    (recipe.importProvenance ||
      recipeLines.some(
        (l: any) =>
          ingredients.find((i) => i.id === l.ingredientId)?.needsCostSetup,
      ))
  )
    throw new Error(
      `Cost incomplete — ${missingCosts} ingredient${missingCosts === 1 ? '' : 's'} need setup.`,
    )
  const lines = recipeLines.map((line: any) => {
    const i = ingredients.find((i) => i.id === line.ingredientId)
    if (!i) throw new Error('Ingredient is unavailable.')
    const quantity = number(line.quantity, 'Recipe quantity') * multiplier
    const normalized = convert(quantity, line.unit, i.unit, i.conversions)
    const unitCost = number(
      options.historical ? i.cost : line.prepared ? preparedEstimateRate(line, i) : (i.currentCost ?? i.cost),
      'Ingredient cost',
    )
    return {
      ingredientId: i.id,
      name: i.name,
      quantity,
      unit: line.unit,
      normalized,
      storageUnit: i.unit,
      unitCost,
      cost: normalized * unitCost,
      ...(line.sourceRecipePath
        ? { sourceRecipePath: line.sourceRecipePath }
        : {}),
    }
  })
  const ingredient = lines.reduce((s: number, l: any) => s + l.cost, 0)
  const supplies = effectiveProductionSupplies(recipe, options.recipes).map(
    (line: Item) => {
      const item = ingredients.find((i) => i.id === line.ingredientId)
      if (!item || !isProductionSupply(item))
        throw new Error('Choose an available non-edible production supply.')
      const price = options.historical ? item.cost
        : line.prepared ? preparedEstimateRate(line, item) : (item.currentCost ?? item.cost)
      if (
        item.needsCostSetup ||
        price == null ||
        price === '' ||
        !Number.isFinite(Number(price)) ||
        Number(price) < 0
      )
        throw new Error(`${item.name}: production supply cost is missing.`)
      const quantity =
        number(line.quantity, 'Supply quantity', 0.000001) * multiplier
      const normalized = convert(
        quantity,
        line.unit,
        item.unit,
        item.conversions,
      )
      const unitCost = number(price, 'Supply cost')
      return {
        ...line,
        name: item.name,
        quantity,
        normalized,
        storageUnit: item.unit,
        unitCost,
        cost: normalized * unitCost,
      }
    },
  )
  const suppliesCost = supplies.reduce(
    (sum: number, line: Item) => sum + line.cost,
    0,
  )

  const laborMinutes = number(
    options.laborMinutes ?? Number(recipe.laborMinutes || 0) * multiplier,
    'Labor minutes',
  )
  const laborRate = number(recipe.laborRate ?? 18, 'Labor rate')
  // Entered labor covers the whole recipe/run, including any linked base.
  // Base ingredient quantities still expand, but its labor is not added again.
  const labor = (laborMinutes / 60) * laborRate
  const product = options.product as Item | undefined
  const unitsPerPackage = number(
    product?.unitsPerPackage ?? 1,
    'Units per package',
    0.000001,
  )
  const packages = actualYield / unitsPerPackage
  const packaging = product
    ? packagingLines(product).map((line) => resolvePackagingCost(line, ingredients, { packages, historical: options.historical }))
    : []
  const packagingCost =
    packaging.reduce((s: number, l: any) => s + l.cost, 0) +
    (options.reusableBase
      ? 0
      : flatRecipePackagingCost(recipe, product) * multiplier)
  const overheadValue = number(recipe.overhead || 0, 'Overhead')
  const overheadMode = recipe.overheadMode || 'batch'
  if (!['batch', 'unit', 'percent'].includes(overheadMode))
    throw new Error('Choose a valid overhead method.')
  const ownOverhead =
    overheadMode === 'percent'
      ? ((ingredient + suppliesCost + packagingCost + labor) * overheadValue) /
        100
      : overheadMode === 'unit'
        ? overheadValue * actualYield
        : overheadValue * multiplier
  const overhead = ownOverhead + (baseCost?.overhead || 0)
  const wastePercent = number(recipe.wastePercent || 0, 'Waste percentage')
  if (wastePercent > 100)
    throw new Error('Waste percentage must not exceed 100%.')
  const subtotal = ingredient + packagingCost + labor + overhead
  const waste =
    (baseCost?.waste || 0) +
    (recipe.wasteMode === 'actual'
      ? number(
          options.wasteCost ?? recipe.wasteCost ?? 0,
          'Actual waste cost',
        ) * (options.wasteCost === undefined ? multiplier : 1)
      : (subtotal * wastePercent) / 100)
  // Normal discarded consumables are already costed; do not add food waste to their usage.
  const total = subtotal + suppliesCost + waste
  return {
    lines,
    packaging,
    supplies,
    suppliesCost,
    ingredient,
    packagingCost,
    laborMinutes,
    laborRate,
    labor,
    overhead,
    waste,
    total,
    plannedYield,
    actualYield,
    packages,
    unitsPerPackage,
    perItem: total / actualYield,
    perPackage: total / packages,
  }
}
export const isMixedPack = (product?: Item) =>
  product?.workflow === 'kit' && product.assemblyType === 'mixed-pack'

export function mixedLabelQuantity(product?: Item) {
  return product?.mixedLabelStockId
    ? packagingLines(product).filter((line) => line.ingredientId === product.mixedLabelStockId)
        .reduce((total, line) => total + Number(line.quantity), 0)
    : 0
}

export function unpackagedOutputUnit(product: Item, workspace: Workspace) {
  const recipe = workspace.recipes.find((entry) => entry.id === product.recipeId)
  const unit = product.contentUnit
  if (product.workflow !== 'food' || product.unpackagedOutput !== true ||
    Number(product.unitsPerPackage) !== 1 || packagingLines(product).length ||
    typeof unit !== 'string' || !unit.trim() || !recipe || recipe.compound ||
    workspace.ingredients.some((entry) => entry.compoundRecipeId === recipe.id) ||
    unit !== recipe.yieldUnit || !Number.isSafeInteger(Number(recipe.yield)) || Number(recipe.yield) < 1 ||
    (units[unit] && unit !== 'each'))
    throw new Error('Set up a separate unpackaged recipe output: link the flavor recipe, verify a whole individual-unit yield and remove all individual packaging and labels.')
  const stockBasis = product.stockOutputBasis
  if (Number(product.quantity) > 0 &&
    (stockBasis?.unit !== unit || Number(stockBasis?.quantity) !== 1 || product.stockCostKnown !== true))
    throw new Error('Existing unpackaged stock has no matching verified output basis. Review the stock before allocating it.')
  return unit as string
}

export function assemblyComponentUnit(component: Item, line: Item, workspace: Workspace, mixed: boolean) {
  if (line.basis === 'package' && component.unpackagedOutput !== true) return 'package'
  if (mixed && line.basis === 'unpackaged') {
    const unit = unpackagedOutputUnit(component, workspace)
    if (line.contentUnit === unit) return unit
    throw new Error(`Verify the content unit against the source recipe yield (${unit}).`)
  }
  throw new Error('Choose a whole selling package or a verified unpackaged output for a mixed pack.')
}

export function validateKit(product: Item, workspace: Workspace) {
  if (
    !Array.isArray(product.kitComponents) ||
    !product.kitComponents.length ||
    product.kitComponents.length > 100
  )
    throw new Error('Add 1 to 100 included products.')
  const seen = new Set<string>()
  for (const line of product.kitComponents) {
    const component = workspace.products.find((p) => p.id === line.productId)
    if (!component)
      throw new Error(
        `Component ${line.productId} is unavailable; restore its reference.`,
      )
    if (component.id === product.id || component.workflow === 'kit')
      throw new Error('Baskets cannot contain baskets.')
    assemblyComponentUnit(component, line, workspace, isMixedPack(product))
    if (isMixedPack(product) && component.archived) throw new Error(`${component.name} is archived.`)
    const quantity = number(line.quantity, 'Component quantity', 1)
    if (!Number.isSafeInteger(quantity)) throw new Error('Use whole component quantities.')
    if (seen.has(component.id))
      throw new Error(
        'Combine duplicate product entries into one package quantity.',
      )
    seen.add(component.id)
  }
  if (isMixedPack(product) && product.expectedContents !== '' && product.expectedContents != null) {
    const expected = number(product.expectedContents, 'Expected contents count', 1)
    const actual = product.kitComponents.reduce((sum: number, line: Item) => sum + Number(line.quantity), 0)
    if (!Number.isSafeInteger(expected) || actual !== expected)
      throw new Error(`Contents count mismatch: ${actual} selected; expected ${expected}.`)
  }
  for (const line of packagingLines(product)) {
    number(line.quantity, 'Basket packaging quantity', 0.000001)
    const packaging = workspace.ingredients.find(
      (i) => i.id === line.ingredientId && i.usedAs === 'packaging',
    )
    if (!packaging) throw new Error('Choose available basket packaging.')
    convert(
      number(line.quantity, 'Basket packaging quantity', 0.000001),
      line.unit || packaging.unit,
      packaging.unit,
      packaging.conversions,
    )
  }
  if (isMixedPack(product) && product.mixedLabelStockId) {
    const labels = packagingLines(product).filter((line) => line.ingredientId === product.mixedLabelStockId)
    if (!labels.length || labels.some((line) => (line.unit || 'each') !== 'each' || !Number.isSafeInteger(Number(line.quantity))))
      throw new Error('Add the configured label stock to Packaging in whole individual labels.')
  }
  number(product.assemblyMinutes ?? 0, 'Assembly minutes')
  number(product.assemblyRate ?? 0, 'Assembly hourly rate')
  if (isMixedPack(product)) number(product.assemblyOverhead ?? 0, 'Packing overhead per pack')
  return product
}
export function kitCosting(
  product: Item,
  workspace: Workspace,
  options: { allowResaleEstimate?: boolean } = {},
): ReturnType<typeof costBreakdown> {
  validateKit(product, workspace)
  const lines = basketComponentCosts(product, workspace, options).map((line) => {
    if (line.issue) throw new Error(line.issue)
    const { component: _component, ...costLine } = line
    return { ...costLine, cost: line.cost! }
  })
  const ingredient = lines.reduce((sum, line) => sum + line.cost, 0)
  const additional = basketAssemblyCosts(product, workspace)
  if (additional.packagingIssue || additional.laborIssue) throw new Error(additional.packagingIssue || additional.laborIssue)
  const { packaging, packagingCost, laborMinutes, laborRate, labor, overhead } = additional
  const total = ingredient + packagingCost! + labor! + overhead
  return {
    lines, packaging, supplies: [], suppliesCost: 0, ingredient, packagingCost: packagingCost!,
    laborMinutes: laborMinutes!, laborRate: laborRate!, labor: labor!, overhead, waste: 0, total,
    plannedYield: 1, actualYield: 1, packages: 1, unitsPerPackage: 1,
    perItem: total, perPackage: total,
  }
}

export function basketAssemblyCosts(product: Item, workspace: Workspace) {
  const packaging: (ReturnType<typeof resolvePackagingCost> & { quantity: number; ingredientId: string })[] = []
  const packagingErrors: string[] = []
  for (const line of packagingLines(product)) {
    try { packaging.push({ ...resolvePackagingCost(line, workspace.ingredients, { basket: true }), quantity: Number(line.quantity), ingredientId: line.ingredientId }) }
    catch (error) { packagingErrors.push((error as Error).message) }
  }
  let laborMinutes: number | undefined, laborRate: number | undefined, labor: number | undefined
  let overhead = 0
  let laborIssue = ''
  try {
    laborMinutes = number(product.assemblyMinutes ?? 0, 'Assembly minutes')
    laborRate = number(product.assemblyRate ?? 0, 'Assembly rate')
    labor = (laborMinutes / 60) * laborRate
    if (isMixedPack(product)) overhead = number(product.assemblyOverhead ?? 0, 'Packing overhead per pack')
  } catch (error) { laborIssue = (error as Error).message }
  return { packaging, packagingCost: packagingErrors.length ? undefined : packaging.reduce((sum, line) => sum + line.cost, 0),
    packagingIssue: packagingErrors.join(' '), laborMinutes, laborRate, labor, laborIssue, overhead }
}

type BasketComponentCost = Item & {
  component?: Item
  unitCost?: number
  source?: string
  cost?: number
  issue?: string
}

export function basketComponentCosts(
  product: Item,
  workspace: Workspace,
  options: { allowResaleEstimate?: boolean } = {},
): BasketComponentCost[] {
  const components: Item[] = Array.isArray(product.kitComponents) ? product.kitComponents : []
  return components.map((line) => {
    const component = workspace.products.find((entry) => entry.id === line.productId)
    const name = component?.name || `Unavailable product (${line.productId})`
    try {
      if (!component) throw new Error('Restore the product reference.')
      if (component.id === product.id || component.workflow === 'kit')
        throw new Error('Baskets cannot contain baskets.')
      const quantity = number(line.quantity, 'Component quantity', 1)
      assemblyComponentUnit(component, line, workspace, isMixedPack(product))
      if (!Number.isSafeInteger(quantity)) throw new Error('Choose a whole component quantity.')
      if (components.filter((entry) => entry.productId === component.id).length !== 1)
        throw new Error('Combine duplicate package quantities.')
      const { unitCost, source } = basketPackageCost(component, workspace, options)
      return { ...line, name, component, unitCost, source: line.basis === 'unpackaged' ? 'Recipe cost per unpackaged output' : source, cost: unitCost * quantity }
    } catch (error) {
      return { ...line, name, component, issue: `${name}: ${(error as Error).message}` }
    }
  })
}

export function basketPackageCost(
  component: Item,
  workspace: Workspace,
  options: { allowResaleEstimate?: boolean } = {},
) {
  if (component.needsCostSetup)
    throw new Error('Review the product’s flagged cost setup.')
  const handmade = component.workflow === 'handmade'
  const bom = handmade ? handmadeBom(component, workspace) : undefined
  if (handmade && !bom) throw new Error('Bill of materials is missing.')
  if (!handmade && component.workflow !== 'resale') {
    const recipe = workspace.recipes.find((entry) => entry.id === component.recipeId)
    if (!recipe) throw new Error('Connect a recipe with costed ingredients.')
    const ingredients = effectiveRecipeLines(recipe, workspace.recipes)
    if (!ingredients.length) throw new Error('Add costed ingredients to the linked recipe.')
    const sources = [
      ...ingredients,
      ...effectiveProductionSupplies(recipe, workspace.recipes),
      ...packagingLines(component),
    ]
    for (const source of sources) {
      const ingredient = workspace.ingredients.find((entry) => entry.id === source.ingredientId)
      const price = source.prepared && ingredient
        ? preparedEstimateRate(source, ingredient)
        : ingredient?.currentCost ?? ingredient?.cost
      if (
        !ingredient || ingredient.needsCostSetup || price == null ||
        String(price).trim() === '' || !Number.isFinite(Number(price)) || Number(price) < 0
      )
        throw new Error(
          `Cost incomplete: missing cost for ${ingredient?.name || `ingredient or packaging ${source.ingredientId}`}.`,
        )
    }
  }
  const unitCost = productCosting(bom ? { ...component, bom } : component, workspace, options).perPackage
  if (!Number.isFinite(unitCost) || unitCost < 0) throw new Error('Package cost is invalid.')
  const source = component.workflow === 'resale'
    ? resaleCostBasis(component).label
    : handmade ? 'Current bill of materials estimate' : 'Current recipe estimate'
  return { unitCost, source }
}
export function productCosting(
  product: Item,
  workspace: Workspace,
  options: { allowResaleEstimate?: boolean } = {},
) {
  if (product.workflow === 'handmade' && product.bom) {
    const c = handmadeEstimate(product, workspace)
    const bom = product.bom
    const packaging: Item[] = c.lines
      .filter(
        (l) =>
          workspace.ingredients.find((i) => i.id === l.itemId)?.usedAs ===
          'packaging',
      )
      .map((l) => ({
        ...l,
        inventoryQuantity: l.quantity,
        storageUnit: l.unit,
        unitCost: l.quantity ? l.cost / l.quantity : 0,
      }))
    return {
      lines: c.lines.filter(
        (l) => !packaging.some((p) => p.itemId === l.itemId),
      ),
      packaging,
      supplies: [],
      suppliesCost: 0,
      ingredient: c.materials,
      packagingCost: c.packaging,
      laborMinutes: Number(bom.laborMinutes),
      laborRate: Number(bom.laborRate),
      labor: c.labor,
      overhead: c.overhead,
      waste: 0,
      total: c.total,
      plannedYield: Number(bom.output),
      actualYield: Number(bom.output),
      packages: Number(bom.output),
      unitsPerPackage: 1,
      perPackage: c.unit,
      perItem: c.unit,
    }
  }
  if (product.workflow === 'kit') return kitCosting(product, workspace, options)
  if (product.workflow === 'resale') {
    const basis = resaleCostBasis(
      options.allowResaleEstimate
        ? product
        : { ...product, purchaseDefaults: undefined },
    )
    if (basis.cost === undefined)
      throw new Error(
        'Purchase cost not recorded. Receive resale stock or configure an estimate.',
      )
    return costBreakdown(
      {
        id: 'resale-basis',
        name: 'Received stock basis',
        yield: 1,
        lines: [],
        overhead: basis.cost,
        laborRate: 0,
      },
      [],
      { product: { ...product, unitsPerPackage: 1, packagingLines: [] } },
    )
  }
  const recipe = workspace.recipes.find((r) => r.id === product.recipeId)
  if (!recipe) throw new Error('Choose a recipe.')
  return costBreakdown(recipe, workspace.ingredients, {
    product,
    recipes: workspace.recipes,
  })
}
export type TaxRate = {
  id: string
  name: string
  jurisdiction: string
  jurisdictionType?: string
  ratePercent: number
  behavior: 'inclusive' | 'exclusive'
  order?: number
  compound?: boolean
  active?: boolean
  start?: string
  end?: string
  appliesTo?:
    'all_products' | 'product_category' | 'selected_products' | 'classification'
  category?: string
  classification?: 'food' | 'non_food'
  productIds?: string[]
  taxAccountId?: string
  notes?: string
}
export function validateDate(date: string) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  )
    throw new Error('Use a valid calendar date.')
  return date
}
export function validateTaxRates(rates: TaxRate[], business?: Item) {
  if (
    !Array.isArray(rates) ||
    new Set(rates.map((r) => r.id)).size !== rates.length
  )
    throw new Error('Tax rates require unique IDs.')
  for (const r of rates) {
    if (!r.id || !r.name || !r.jurisdiction)
      throw new Error('Tax name and jurisdiction are required.')
    if (r.ratePercent == null || String(r.ratePercent).trim() === '')
      throw new Error(
        'Enter a tax percentage; enter 0 explicitly for a zero-percent rate.',
      )
    if (number(r.ratePercent, 'Tax rate') > 100)
      throw new Error('Tax rate must not exceed 100%.')
    if (!['inclusive', 'exclusive'].includes(r.behavior))
      throw new Error('Choose a tax behavior.')
    if (
      r.appliesTo === 'classification' &&
      (!r.classification ||
        !classificationIds.includes(r.classification) ||
        (business &&
          !businessClassifications(business).includes(r.classification)))
    )
      throw new Error('Choose a classification from this business.')
    number(r.order ?? 0, 'Tax calculation order')
    for (const date of [r.start, r.end]) if (date) validateDate(date)
    if (r.start && r.end && r.start > r.end)
      throw new Error('Tax end date precedes start date.')
  }
  return rates
}
/** A deliberate sale-level rate selection overrides inheritance for this calculation only. */
export function saleTaxProduct(product: Item, taxRateIds: unknown): Item {
  return Array.isArray(taxRateIds)
    ? { ...product, taxSource: undefined, taxRateIds }
    : product
}
export type BusinessPriceTaxMode = 'before' | 'includes'
export const businessPriceTaxMode = (business?: Item): BusinessPriceTaxMode =>
  business?.defaultPriceTaxMode === 'includes' ? 'includes' : 'before'

export function resolvedPriceTaxMode(product: Item, business: Item) {
  switch (product.priceTaxMode) {
    case 'inherit':
      return businessPriceTaxMode(business)
    case 'before':
    case 'saved-before':
      return 'before'
    case 'includes':
    case 'saved-includes':
      return 'includes'
    default:
      return 'configured'
  }
}

export function priceTaxLabel(rates: TaxRate[]) {
  const nonzero = rates.filter((r) => Number(r.ratePercent) > 0)
  if (!nonzero.length) return 'No applicable tax'
  if (nonzero.every((r) => r.behavior === 'exclusive')) return 'Tax added at sale'
  if (nonzero.every((r) => r.behavior === 'inclusive')) return 'Price includes tax'
  return 'Includes some taxes · others added'
}

/** Show the stored price basis even when applicable rates cannot be resolved. */
export function savedPriceTaxLabel(product: Item, business: Item) {
  const mode = resolvedPriceTaxMode(product, business)
  return mode === 'includes'
    ? 'Saved price · includes tax'
    : mode === 'before'
      ? 'Saved price · before tax'
      : 'Saved price · per-rate tax behaviors'
}

export function applicableTaxes(
  product: Item,
  business: Item,
  date = new Date().toISOString().slice(0, 10),
): TaxRate[] {
  const priceTaxMode = resolvedPriceTaxMode(product, business)
  const inherited =
    product.taxSource === 'category'
      ? categoryTaxState(product, business)
      : undefined
  if (inherited?.issue) throw new Error(inherited.issue)
  if (
    !inherited &&
    (product.taxStatus === 'exempt' || product.taxStatus === 'zero_rated')
  )
    return []
  const configured = configuredTaxRates(business)
  const result = configured
    .filter((r) => !inherited || inherited.ids.includes(r.id))
    .filter(
      (r) =>
        r.active !== false &&
        (!r.start || r.start <= date) &&
        (!r.end || r.end >= date) &&
        (!inherited && Array.isArray(product.taxRateIds)
          ? product.taxRateIds.includes(r.id)
          : !r.appliesTo ||
            r.appliesTo === 'all_products' ||
            (r.appliesTo === 'product_category' &&
              (inherited
                ? Boolean(r.category) &&
                  (r.category === inherited.category?.name ||
                    inherited.category?.previousNames?.includes(
                      r.category || '',
                    ))
                : r.category === product.category)) ||
            (r.appliesTo === 'classification' &&
              !!r.classification &&
              r.classification === productClassification(product, business)) ||
            (r.appliesTo === 'selected_products' &&
              r.productIds?.includes(product.id))),
    )
    .filter(
      (r) =>
        (inherited ? [] : product.taxAssignments || []).find(
          (a: any) => a.taxRateId === r.id,
        )?.active !== false,
    )
    .map((r) => {
      const assignment = (inherited ? [] : product.taxAssignments || []).find(
        (a: any) => a.taxRateId === r.id,
      )
      return {
        ...r,
        order: assignment?.order ?? r.order,
        behavior:
          priceTaxMode === 'before'
            ? 'exclusive'
            : priceTaxMode === 'includes'
              ? 'inclusive'
              : assignment?.behavior || r.behavior,
      }
    })
  if (inherited && !result.length)
    throw new Error(
      'No configured category tax treatment applies on this date. Review jurisdiction, scope and effective dates; this is not tax exempt.',
    )
  validateTaxRates(result)
  return result
}
/** Resolve a category draft using the same scope, date and validity checks as pricing. */
export function categoryTaxDescription(category: Item, business: Item) {
  const id = category.id || 'category-tax-preview'
  try {
    return applicableTaxes(
      {
        id: 'category-tax-preview',
        name: 'Category tax preview',
        productCategoryId: id,
        taxSource: 'category',
      },
      {
        ...business,
        productCategories: [
          ...(business.productCategories || []).filter(
            (c: Item) => c.id !== id,
          ),
          { ...category, id },
        ],
      },
    )
      .map(
        (r) =>
          `${r.name} · ${r.jurisdiction} · ${r.ratePercent}% · ${r.behavior}`,
      )
      .join('; ')
  } catch (error) {
    return (error as Error).message
  }
}
export const roundMoney = (value: number) =>
  Math.round((value + Number.EPSILON) * 100) / 100
export function calculateTax(enteredPrice: number, rates: TaxRate[]) {
  number(enteredPrice, 'Selling price')
  validateTaxRates(rates)
  let prior = 0
  const factors = [...rates]
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.id.localeCompare(b.id))
    .map((r) => {
      const baseFactor = r.compound ? 1 + prior : 1
      const factor = (baseFactor * Number(r.ratePercent)) / 100
      prior += factor
      return { ...r, baseFactor, factor }
    })
  const divisor =
    1 +
    factors
      .filter((r) => r.behavior === 'inclusive')
      .reduce((s, r) => s + r.factor, 0)
  const revenueExact = enteredPrice / divisor
  const revenue = roundMoney(revenueExact)
  // Allocate each behavior's total by largest remainder: no negative penny taxes
  // and no tax assigned to a zero-rate jurisdiction.
  const allocated = new Map<string, number>()
  for (const behavior of ['inclusive', 'exclusive'] as const) {
    const group = factors.filter((r) => r.behavior === behavior)
    const totalCents =
      behavior === 'inclusive'
        ? Math.round(roundMoney(enteredPrice) * 100) - Math.round(revenue * 100)
        : Math.round(
            roundMoney(group.reduce((s, r) => s + revenueExact * r.factor, 0)) *
              100,
          )
    const rows = group.map((r) => ({
      id: r.id,
      exact: revenueExact * r.factor * 100,
      cents: Math.floor(revenueExact * r.factor * 100 + 1e-9),
    }))
    let remaining = totalCents - rows.reduce((s, r) => s + r.cents, 0)
    for (const r of [...rows].sort(
      (a, b) => b.exact - b.cents - (a.exact - a.cents),
    )) {
      if (remaining > 0 && r.exact > 0) {
        r.cents++
        remaining--
      }
    }
    for (const r of rows) allocated.set(r.id, r.cents / 100)
  }
  const snapshot = factors.map((r) => ({
    ...r,
    taxableBase: revenueExact * r.baseFactor,
    amount: allocated.get(r.id) || 0,
    exactAmount: revenueExact * r.factor,
  }))
  const tax = roundMoney(snapshot.reduce((s, r) => s + r.amount, 0))
  return {
    enteredPrice,
    revenue,
    revenueExact,
    tax,
    customerTotal: roundMoney(revenue + tax),
    snapshot,
    divisor,
  }
}
export function profitability(
  product: Item,
  cost: number,
  business: Item,
  price = Number(product.price || 0),
) {
  const tax = calculateTax(price, applicableTaxes(product, business))
  const profit = tax.revenueExact - cost
  const margin = tax.revenueExact > 0 ? (profit / tax.revenueExact) * 100 : 0
  const target = number(product.targetMargin ?? 65, 'Target margin')
  if (target >= 100) throw new Error('Target margin must be below 100%.')
  return {
    ...tax,
    profit,
    margin,
    suggested: (cost / (1 - target / 100)) * tax.divisor,
  }
}

export function saleTaxReviewKey(tax: ReturnType<typeof calculateTax>) {
  return JSON.stringify([
    tax.enteredPrice, tax.revenue, tax.tax, tax.customerTotal,
    tax.snapshot.map(({ id, behavior, ratePercent, compound, order, amount }) => [
      id, behavior, ratePercent, Boolean(compound), order ?? 0, amount,
    ]),
  ])
}

export const money = (n: number) =>
  !Number.isFinite(n)
    ? 'Unpriced'
    : new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
      }).format(Number.isFinite(n) ? n : 0)
export const allergens = [
  'Milk',
  'Egg',
  'Fish',
  'Crustacean shellfish',
  'Tree nuts',
  'Peanuts',
  'Wheat',
  'Soybeans',
  'Sesame',
]
export function csv(rows: Record<string, unknown>[]) {
  if (!rows.length) return ''
  const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))]
  return [
    keys,
    ...rows.map((r) =>
      keys.map((k) =>
        typeof r[k] === 'object' ? JSON.stringify(r[k]) : (r[k] ?? ''),
      ),
    ),
  ]
    .map((row) =>
      row
        .map(
          (v) =>
            '"' +
            String(
              typeof v === 'string' && /^[=+@]/.test(v) ? "'" + v : v,
            ).replaceAll('"', '""') +
            '"',
        )
        .join(','),
    )
    .join('\n')
}
