import { effectiveProductionSupplies, effectiveRecipeLines, isMixedPack, type Item, type Workspace } from './domain'
import { productionDefinition } from './production'
import {
  activeBasketAssignments,
  activeProduction,
  marketOutput,
} from './production-destinations'
import {
  combinedProductionRequirements,
  productionRunLines,
} from './production-run'
import { workflowOf } from './product-workflows'

function productionWasReversed(state: Workspace, run: Item, line: Item) {
  return state.ledger?.some(
    (entry) =>
      ['production_reversal', 'basket_reversal'].includes(entry.type) &&
      entry.batchId === run.id &&
      entry.productionLineId === line.id,
  )
}

export const inRunBasket = (line: Item) => line.basketMode === 'in-run'

function withInlinePrep(definition: Item, state: Workspace) {
  const inputs = new Map<string, Item>(definition.ingredients.map((item: Item) => [item.id, item]))
  const recipes = new Map<string, Item>()
  const visit = (item: Item, path: string[]) => {
    if (!item.compoundRecipeId) return
    const recipe = state.recipes.find((entry) => entry.id === item.compoundRecipeId)
    if (!recipe || path.includes(recipe.id)) throw new Error(`${item.name}: review the linked prep recipe.`)
    const pin = (entry: Item) => {
      if (recipes.has(entry.id)) return
      recipes.set(entry.id, entry)
      const base = state.recipes.find((source) => source.id === entry.baseRecipeId)
      if (base) pin(base)
    }
    pin(recipe)
    for (const input of [...effectiveRecipeLines(recipe, state.recipes), ...effectiveProductionSupplies(recipe, state.recipes)]) {
      const raw = state.ingredients.find((entry) => entry.id === input.ingredientId)
      if (!raw) throw new Error(`${item.name}: a prep ingredient is unavailable.`)
      inputs.set(raw.id, raw)
      if (!input.prepared) visit(raw, [...path, recipe.id])
    }
  }
  for (const item of definition.ingredients) visit(item, [])
  return { ...definition, ingredients: structuredClone([...inputs.values()]), basketPrepRecipes: structuredClone([...recipes.values()]) }
}

export function defaultBasketCoverage(line: Item, state: Workspace, parentId: string, preceding: Item[] = []) {
  if (line.definition?.product?.workflow !== 'kit' || isMixedPack(line.definition.product)) return line
  const basketPlan = Object.fromEntries(basketProduction(line, state, parentId).map((row) => {
    const choices = preceding.map((entry) => entry.basketPlan?.[row.component.productId] || {})
    const priorLinks = choices.reduce((sum, choice) => sum + Number(choice.linked || 0), 0)
    const priorStock = choices.reduce((sum, choice) => sum + Number(choice.stock || 0), 0)
    const linked = Math.min(row.required, Math.max(0, row.pending + row.posted - priorLinks))
    const stock = Math.min(row.required - linked, Math.floor(Math.max(0, row.eligible - priorStock - Math.min(priorLinks, row.posted))), row.allocated || (line.basketPlan ? 0 : row.required))
    return [row.component.productId, { stock, linked, inRun: row.resale ? 0 : row.required - linked - stock }]
  }))
  return { ...line, basketMode: 'in-run', basketPlan, basketParentId: parentId }
}

export function finishedBasketClaims(
  state: Workspace,
  productId: string,
  except: string,
) {
  const openBaskets = new Set<string>()
  const assigned = state.batches.reduce((total, run) => {
    if (
      run.id === except ||
      !activeProduction(run) ||
      run.status === 'completed'
    )
      return total
    const baskets = productionRunLines(run).filter((line) =>
      line.definition?.components?.some(
        (component: Item) => component.productId === productId,
      ),
    )
    if (!baskets.length) return total
    openBaskets.add(run.id)
    return total + baskets.reduce((sum, basket) => sum + Number(basket.basketPlan?.[productId]?.stock || 0), 0)
  }, 0)
  const openEvents = (state.events || []).filter(
    (event) => !['Completed', 'Cancelled'].includes(event.status),
  )
  const marketStock = state.batches.reduce((total, run) => {
    if (run.status !== 'completed') return total
    return (
      total +
      productionRunLines(run)
        .filter(
          (line) =>
            line.productId === productId &&
            !productionWasReversed(state, run, line),
        )
        .reduce((sum, line) => {
          const allocations = activeBasketAssignments(line, state)
          let left = Number(line.actualYield ?? line.output ?? 0)
          for (const allocation of allocations) {
            const filled = Math.min(left, allocation.quantity)
            left -= filled
            if (openBaskets.has(allocation.runId)) sum += filled
          }
          if (left <= 0) return sum
          const invoice = (state.finance_transactions || []).find(
            (entry) =>
              entry.id === run.orderId &&
              !entry.reversedBy &&
              entry.status !== 'void',
          )
          if (invoice) return sum + left
          const openMarket = openEvents.reduce((count, event) => {
            const allocated = marketOutput(run, line, event.id, state)
            const basketCredit = allocations
              .filter((entry) =>
                state.batches.some(
                  (parent) =>
                    parent.id === entry.runId && parent.eventId === event.id,
                ),
              )
              .reduce((value, entry) => value + entry.quantity, 0)
            return count + Math.max(0, allocated.completed - basketCredit)
          }, 0)
          return sum + Math.min(left, openMarket)
        }, 0)
    )
  }, 0)
  return assigned + marketStock
}

export function basketSources(
  state: Workspace,
  parentId: string,
  productId: string,
) {
  return state.batches.filter(activeProduction).flatMap((run) =>
    productionRunLines(run).flatMap((line) => {
      if (line.productId !== productId) return []
      const allocations = activeBasketAssignments(line, state)
      const index = allocations.findIndex((entry) => entry.runId === parentId)
      if (index < 0) return []
      const assigned = allocations[index].quantity
      const preceding = allocations
        .slice(0, index)
        .reduce((sum, entry) => sum + entry.quantity, 0)
      const posted =
        run.status === 'completed' && !productionWasReversed(state, run, line)
          ? Math.min(
              assigned,
              Math.max(
                0,
                Number(line.actualYield ?? line.output ?? 0) - preceding,
              ),
            )
          : 0
      return [
        {
          run,
          line,
          assigned,
          posted,
          pending: run.status === 'completed' ? 0 : assigned,
        },
      ]
    }),
  )
}

export function basketProduction(
  line: Item,
  state: Workspace,
  parentId: string,
) {
  const product = state.products.find((entry) => entry.id === line.productId)
  if (workflowOf(product || line.definition?.product || {}) !== 'kit') return []
  const completed = state.batches.some(
    (run) => run.id === parentId && run.status === 'completed',
  )
  const components: Item[] =
    (completed ? line.definition?.components : product?.kitComponents) || []
  return components.map((component) => {
    const item = state.products.find(
      (entry) => entry.id === component.productId,
    )
    const name = item?.name || component.product?.name || 'Unavailable product'
    const required = Number(component.quantity) * Number(line.quantity || 0)
    const stock = Math.max(0, Number(item?.quantity || 0))
    const eligible = Math.max(
      0,
      stock - finishedBasketClaims(state, component.productId, parentId),
    )
    const choice = line.basketPlan?.[component.productId] || {}
    const allocated = Number(choice.stock || 0)
    const sources = basketSources(state, parentId, component.productId)
    const modern = inRunBasket(line)
    const inRun = modern ? Number(choice.inRun || 0) : 0
    const linked = Number(choice.linked || 0)
    const siblings = productionRunLines(state.batches.find((run) => run.id === parentId))
    const preceding = siblings.slice(0, Math.max(0, siblings.findIndex((entry) => entry.id === line.id)))
    const priorStock = modern ? preceding.reduce((sum, sibling) => sum + Number(sibling.basketPlan?.[component.productId]?.stock || 0), 0) : 0
    let priorLinked = modern ? preceding.reduce((sum, sibling) => sum + Number(sibling.basketPlan?.[component.productId]?.linked || 0), 0) : 0
    let remainingLink = modern ? linked : Infinity
    const assignedSources = sources.flatMap((source) => {
      const capacity = source.posted + source.pending
      const skipped = Math.min(priorLinked, capacity)
      priorLinked -= skipped
      const assigned = Math.min(remainingLink, capacity - skipped)
      remainingLink -= assigned
      if (!modern) return [source]
      return assigned > 0 ? [{ ...source, assigned, posted: source.posted ? assigned : 0, pending: source.pending ? assigned : 0 }] : []
    })
    const posted = assignedSources.reduce((sum, source) => sum + source.posted, 0)
    const pending = assignedSources.reduce((sum, source) => sum + source.pending, 0)
    const unplanned = Math.max(0, required - allocated - posted - pending - inRun)
    const packingRequired =
      Number(component.quantity) *
      (Number(line.output || line.quantity || 0) + Number(line.waste || 0))
    const physicalReady = Math.min(
      Math.max(0, eligible - priorStock - (modern ? eligibleLinkBefore(sources, preceding, component.productId) : 0)),
      line.basketPlan ? allocated + posted : eligible,
    )
    const resale = !!item && workflowOf(item) === 'resale'
    let requirementCandidate: Item | undefined
    let candidate: Item | undefined
    let setup = ''
    let shortages: string[] = []
    if (!resale && (modern ? inRun > 0 : unplanned > 0)) {
      try {
        if (
          !item ||
          item.archived ||
          !['food', 'handmade'].includes(workflowOf(item))
        )
          throw new Error('Link an active recipe or design product.')
        const recipe = state.recipes.find((entry) => entry.id === item.recipeId)
        const mapping =
          item.unitsPerPackage && recipe?.yieldUnit
            ? {
                quantity: item.unitsPerPackage,
                unit: item.contentUnit || recipe.yieldUnit,
                verified: true,
              }
            : {}
        const currentDefinition = () => productionDefinition(item, state, mapping)
        const definition = modern
          ? line.basketProductionDefinitions?.[component.productId] || withInlinePrep(currentDefinition(), state)
          : currentDefinition()
        const batch = definition.recipe
          ? Number(definition.recipe.yield) /
            Number(definition.product.unitsPerPackage)
          : 1
        if (choice.wholeBatch && (!Number.isSafeInteger(batch) || batch < 1))
          throw new Error(
            'A whole batch does not yield a whole number of selling packages. Use scaled production or review the package size.',
          )
        const quantity = modern ? inRun : choice.wholeBatch
          ? Math.ceil(unplanned / batch) * batch
          : unplanned
        requirementCandidate = {
          id: component.productId,
          name,
          productId: component.productId,
          quantity,
          mapping,
          definition,
        }
        const requirements = combinedProductionRequirements([requirementCandidate], state)
        const error = requirements.products[0]?.error
        if (error) throw new Error(error)
        candidate = requirementCandidate
        shortages = requirements.shortages.map(
          (entry) =>
            `Missing ${Number((entry.quantity - entry.available).toFixed(6))} ${entry.unit} ${entry.name}.`,
        )
      } catch (error) {
        candidate = undefined
        setup = (error as Error).message
      }
    }
    return {
      component,
      item,
      name,
      required,
      packingRequired,
      stock,
      eligible,
      allocated,
      sources: assignedSources,
      posted,
      pending,
      unplanned,
      ready: physicalReady + (modern && candidate ? Math.max(0, Math.min(inRun, packingRequired - allocated - linked)) : 0),
      physicalReady,
      inRun,
      linked,
      resale,
      requirementCandidate,
      candidate,
      setup,
      shortages,
      choice,
    }
  })
}

function eligibleLinkBefore(sources: ReturnType<typeof basketSources>, preceding: Item[], productId: string) {
  let left = preceding.reduce((sum, line) => sum + Number(line.basketPlan?.[productId]?.linked || 0), 0)
  return sources.reduce((total, source) => {
    const count = Math.min(left, source.posted + source.pending)
    left -= count
    return total + Math.min(count, source.posted)
  }, 0)
}

export function basketOwnedWork(lines: Item[], state: Workspace, parentId: string) {
  return lines.flatMap((line) => inRunBasket(line)
    ? basketProduction(line, state, parentId).flatMap((row) => row.candidate && row.inRun
      ? [{ basketLineId: line.id, row, line: row.candidate }]
      : [])
    : [])
}

export function basketOutputState(lines: Item[], state: Workspace, parentId: string) {
  const work = basketOwnedWork(lines, state, parentId)
  if (!work.length) return state
  return { ...state, products: state.products.map((item) => {
    const owned = work.filter((entry) => entry.line.productId === item.id)
    if (!owned.length) return item
    const quantity = owned.reduce((sum, entry) => sum + entry.line.quantity, 0)
    const cost = owned.reduce((sum, entry) => sum + combinedProductionRequirements([entry.line], state).total, 0)
    return { ...item, quantity: Number(item.quantity || 0) + quantity, cost: (Number(item.quantity || 0) * Number(item.cost || 0) + cost) / (Number(item.quantity || 0) + quantity), stockCostKnown: true }
  }) }
}

export function basketAllocationIssues(
  lines: Item[],
  state: Workspace,
  parentId: string,
) {
  return lines.flatMap((line) =>
    !line.basketPlan
      ? []
      : basketProduction(line, state, parentId)
          .flatMap((entry) => {
            if (inRunBasket(line) && entry.inRun && !entry.candidate) return [`${entry.name}: ${entry.setup || 'review component setup'}`]
            if (inRunBasket(line) && entry.pending) return [`${entry.name}: waiting for linked output to post (${entry.pending} packages).`]
            return entry.ready < entry.packingRequired
              ? [`${entry.name}: ${entry.packingRequired - entry.ready} more packages needed. Finish a linked run or allocate available stock.`]
              : []
          }),
  )
}
