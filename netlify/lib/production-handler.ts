import { createHash } from 'node:crypto'
import { basketAllocationIssues, basketOwnedWork, basketProduction, basketSources, inRunBasket } from '../../src/lib/basket-production'
import { basketChecklist, basketChecklistIssues, basketDefinitionChanged, checklistStages, postedBasketChecklist, updatedBasketChecklist, type ChecklistStage } from '../../src/lib/production-checklist'
import { productionOrderInvoices, validateBasketAssignments } from '../../src/lib/production-destinations'
import {
  convert,
  flatRecipePackagingCost,
  isMixedPack,
  unpackagedOutputUnit,
  number,
  roundMoney,
  validateDate,
  type Item,
  type Workspace,
} from '../../src/lib/domain'
import {
  productionDefinition,
  productionRequirements,
  productionYieldConvert,
} from '../../src/lib/production'
import {
  productionRunLines,
  combinedProductionRequirements,
} from '../../src/lib/production-run'
import { workflowOf } from '../../src/lib/product-workflows'
import { finishedMovement } from './product-workflow-handler'
import { activePrepLots, planPrepUsage } from '../../src/lib/stock-prep'
import { applyPrepUsage } from './stock-prep-handler'

type Context = {
  state: Workspace
  save: (table: string, item: Item) => Promise<void>
  today: string
  actor: string
  audit: (name: string, detail: string) => Promise<void>
  assertProductAccess?: (product: Item) => void
  authorizePreparedWrite?: (id: string) => void
  allowBasketDeficit?: (id: string) => void
  basketPreview?: (preview: { token: string; movements: Item[] }) => void
  basketDeficit?: boolean
  basketCostBasis?: Map<string, number>
  basketComponentTrace?: Map<string, { made: number; fromStock: number; inRunBatchId?: string; linked: { runId: string; lineId: string; name: string; quantity: number }[] }>
  canOverrideBasket?: boolean
}
const digest = (data: unknown) =>
  createHash('sha256').update(JSON.stringify(data)).digest('hex')
function productionLink(value: unknown, existing: string | undefined, records: Item[] | undefined, label: string) {
  if (value === undefined || value === existing) return existing
  if (value === '' || value === null) return null
  if (typeof value !== 'string' || !records?.some((record) => record.id === value))
    throw new Error(`Choose an existing ${label} from this business.`)
  return value
}
async function handleSingleProduction(
  action: string,
  table: string,
  data: Item,
  ctx: Context,
) {
  if (
    ![
      'productionSave',
      'productionComplete',
      'productionCancel',
      'productionReverse',
    ].includes(action)
  )
    return false
  if (table !== 'batches' || !/^[a-zA-Z0-9_-]{8,100}$/.test(data.id || ''))
    throw new Error('A stable production run ID is required.')
  const { state, save } = ctx
  const existing = state.batches.find((b) => b.id === data.id)
  if (existing && !existing.productionVersion)
    throw new Error(
      'Legacy runs retain their original workflow. Create a new product run separately.',
    )
  if (action === 'productionReverse') {
    if (
      !existing ||
      existing.status !== 'completed' ||
      existing.definition?.product?.workflow !== 'handmade'
    )
      throw new Error('Choose a completed handmade production run.')
    if (existing.usage?.some((line: Item) => line.prepLotId))
      throw new Error('This run used prepared stock. Review the linked stock correction before reversing it.')
    const reversalId = 'production-reversal-' + existing.id
    if (state.ledger.some((l) => l.id === reversalId)) return true
    const reason = String(data.reason || '').trim()
    if (!reason) throw new Error('Explain the reversal before posting it.')
    const p = state.products.find((p) => p.id === existing.productId)
    if (
      !p ||
      Number(p.quantity) < existing.actualYield ||
      p.stockCostKnown !== true
    )
      throw new Error('Finished output is unavailable for reversal.')
    if (
      state.ledger.some(
        (l) =>
          l.productId === p.id &&
          Number(l.quantity) < 0 &&
          String(l.occurredAt || '') >= existing.completedAt,
      )
    )
      throw new Error(
        'Finished units moved after this run. Resolve downstream sales/usage before a production correction; automatic disassembly is unavailable.',
      )
    const remaining = Number(p.quantity) - existing.actualYield
    const remainingValue =
      Number(p.quantity) * Number(p.cost) - existing.historicalCost
    if (remainingValue < -0.000001)
      throw new Error('Inventory valuation needs review before reversal.')
    await finishedMovement(
      ctx,
      p,
      reversalId,
      -existing.actualYield,
      -existing.historicalCost,
      {
        type: 'production_reversal',
        sourceId: existing.id,
        batchId: existing.id,
        reason,
      },
    )
    p.cost = remaining > 0 ? Math.max(0, remainingValue) / remaining : 0
    await save('products', p)
    for (const line of existing.usage) {
      if (!line.tracked || line.kind !== 'ingredient') continue
      const i = state.ingredients.find((i) => i.id === line.itemId)
      if (!i || i.unit !== line.unit)
        throw new Error(
          'Material stock unit changed; review the correction with your accountant.',
        )
      const quantity = Number(i.quantity) + line.quantity
      i.cost = (Number(i.quantity) * Number(i.cost) + line.cost) / quantity
      i.currentCost = i.cost
      i.quantity = quantity
      await save('ingredients', i)
      await save('ledger', {
        id: reversalId + '-' + i.id,
        name: i.name,
        ingredientId: i.id,
        quantity: line.quantity,
        amount: line.cost,
        unit: i.unit,
        type: 'production_reversal',
        sourceId: existing.id,
        batchId: existing.id,
        date: ctx.today,
        reason,
      })
    }
    const original = state.journals.find(
      (j) => j.id === 'production-journal-' + existing.id,
    )
    if (original)
      await save('journals', {
        id: reversalId,
        name: existing.name + ' production reversal',
        sourceId: existing.id,
        status: 'posted',
        date: ctx.today,
        lines: original.lines.map((l: Item) => ({
          ...l,
          debit: l.credit,
          credit: l.debit,
        })),
      })
    await ctx.audit(
      'Handmade production reversed',
      existing.name + ': ' + reason,
    )
    return true
  }
  if (action === 'productionSave') {
    const hash = digest([
      data.productId,
      data.quantity,
      data.mapping,
      data.date,
      data.note,
      data.status,
      data.legacyRunId,
    ])
    if (existing?.saveHash === hash) return true
    if (existing && existing.status !== 'draft')
      throw new Error(
        'Only drafts can be changed. Cancel an uncompleted plan and create a new run.',
      )
    const product = state.products.find((p) => p.id === data.productId)
    if (!product || product.archived)
      throw new Error('Choose an active product from this oven.')
    if (!existing && workflowOf(product) === 'kit')
      throw new Error('Save a basket from the production board to review its checklist before starting.')
    const quantity = number(data.quantity, 'Selling packages', 1)
    if (!Number.isInteger(quantity))
      throw new Error('Use whole selling packages.')
    if (!['draft', 'scheduled'].includes(data.status))
      throw new Error('Choose Save draft or Confirm plan.')
    const status = data.status
    const legacyRunId = existing?.legacyRunId || data.legacyRunId
    const legacy = legacyRunId
      ? state.batches.find((b) => b.id === legacyRunId)
      : undefined
    if (
      legacyRunId &&
      (!legacy ||
        legacy.productionVersion ||
        ['completed', 'canceled'].includes(legacy.status))
    )
      throw new Error(
        'The original legacy plan is unavailable or already closed. Review it before creating a replacement.',
      )
    const definition =
      status === 'scheduled'
        ? productionDefinition(product, state, data.mapping || {})
        : null
    if (definition) productionRequirements(definition, quantity)
    await save('batches', {
      id: data.id,
      name: product.name,
      productionVersion: 1,
      legacyRunId,
      productId: product.id,
      recipeId: definition?.recipe?.id || null,
      kind: product.workflow === 'kit' ? 'assembly' : 'manufacture',
      quantity,
      yield: quantity,
      count: definition
        ? productionRequirements(definition, quantity).multiplier
        : 0,
      status,
      mapping: data.mapping,
      definition,
      date: validateDate(data.date || ctx.today),
      note: String(data.note || '').slice(0, 2000),
      saveHash: hash,
    })
    if (status === 'scheduled' && legacy) {
      await save('batches', {
        ...legacy,
        status: 'canceled',
        replacementRunId: data.id,
      })
      await ctx.audit('Legacy plan replaced', legacy.name)
    }
    await ctx.audit('Production saved', `${product.name}: ${status}`)
    return true
  }
  if (!existing) throw new Error('Run unavailable.')
  if (action === 'productionCancel') {
    if (existing.status === 'canceled') return true
    if (existing.status === 'completed')
      throw new Error(
        'Completed runs cannot be canceled or disassembled. Their stock and history are immutable.',
      )
    await save('batches', { ...existing, status: 'canceled' })
    await ctx.audit('Production canceled', existing.name)
    return true
  }
  const hash = digest([
    data.output,
    data.waste,
    data.wasteReason,
    data.laborMinutes,
    data.usage,
    data.wasteCost,
    data.materialWaste,
  ])
  if (existing.status === 'completed') {
    if (existing.completionHash === hash) return true
    throw new Error('Run already completed with different actuals.')
  }
  if (existing.status !== 'scheduled' || !existing.definition)
    throw new Error('Schedule and review this run before completing it.')
  const d = structuredClone(existing.definition)
  d.ingredients = d.ingredients.map((i: Item) => {
    const current = state.ingredients.find((item) => item.id === i.id)
    if (!current) throw new Error(`${i.name}: input unavailable.`)
    if (d.basketPrepRecipes && i.compoundRecipeId) return i
    if (current.needsCostSetup || current.cost == null || current.cost === '')
      throw new Error(`${i.name}: stock cost is incomplete.`)
    return {
      ...i,
      cost:
        number(current.cost, 'Stock cost') *
        convert(1, i.unit, current.unit, current.conversions),
    }
  })
  const product = state.products.find((p) => p.id === existing.productId)
  if (!product) throw new Error('Output product unavailable.')
  if (product.unpackagedOutput === true && (unpackagedOutputUnit(product, state) !== d.recipe?.yieldUnit || d.recipe?.id !== product.recipeId || d.product.unitsPerPackage !== 1))
    throw new Error('The unpackaged recipe output basis changed. Save and review a new production plan.')
  if (
    product.workflow === 'handmade' &&
    Number(product.quantity || 0) > 0 &&
    product.stockCostKnown !== true
  )
    throw new Error(
      'Existing finished inventory cost needs review before blending new production.',
    )
  if (
    product.foodStockEnabled !== true &&
    !['handmade', 'kit'].includes(product.workflow) &&
    Number(product.quantity || 0) !== 0
  )
    throw new Error(
      'Existing food balance needs review before enabling finished stock. No opening stock is inferred.',
    )
  const basis = d.recipe
    ? { unit: d.recipe.yieldUnit, quantity: d.product.unitsPerPackage }
    : { unit: 'each', quantity: 1 }
  if (
    Number(product.quantity || 0) > 0 &&
    product.stockOutputBasis &&
    Math.abs(
      productionYieldConvert(
        product.stockOutputBasis.quantity,
        product.stockOutputBasis.unit,
        basis.unit,
        d.mapping?.conversions,
      ) - basis.quantity,
    ) > 1e-8
  )
    throw new Error(
      'This package size differs from existing finished stock. Use a separate product.',
    )
  const result = productionRequirements(d, existing.quantity, data)
  const reason = String(data.wasteReason || '').trim()
  if (
    (result.waste > 0 ||
      Number(data.wasteCost) > 0 ||
      Object.values(data.materialWaste || {}).some((q) => Number(q) > 0)) &&
    !reason
  )
    throw new Error('Explain the waste.')
  const usage: Item[] = []
  let ingredient = 0,
    packagingCost = 0,
    suppliesCost = 0
  for (const line of result.requirements) {
    const item = (
      line.kind === 'product' ? state.products : state.ingredients
    ).find((i) => i.id === line.itemId)
    if (!item) throw new Error(`${line.name} is unavailable.`)
    const quantity =
      line.kind === 'product'
        ? line.quantity
        : convert(line.quantity, line.unit, item.unit, item.conversions)
    if (line.kind === 'product' && item.stockCostKnown !== true)
      throw new Error(`${line.name}: produce or receive finished stock first.`)
    const allowDeficit = ctx.basketDeficit && line.kind === 'ingredient' && !line.source.prepared && !activePrepLots(state.lots || [], item.id).length
    if (line.tracked && Number(item.quantity) + 1e-8 < quantity && !allowDeficit)
      throw new Error(
        `${line.name}: insufficient stock. Produce or receive stock separately.`,
      )
    if (item.needsCostSetup || item.cost == null)
      throw new Error(`${line.name}: stock cost is incomplete.`)
    const prepared = line.tracked && line.kind === 'ingredient'
      ? planPrepUsage(item, state.lots, quantity, data.prepSources?.[item.id], line.source.prepared)
      : undefined
    const customBasis = line.kind === 'product' ? ctx.basketCostBasis?.get(item.id) : undefined
    const unitCost = prepared?.unitCost ?? customBasis ?? number(item.cost, 'Stock unit cost')
    const amount = prepared?.cost ?? quantity * unitCost
    const supplyAmount = Number(line.supplyQuantity || 0) * unitCost
    const hasAllocations = ['supplyQuantity', 'packagingQuantity', 'ingredientQuantity'].some(key => Object.hasOwn(line, key))
    const packageAmount =
      (hasAllocations ? Number(line.packagingQuantity || 0) : line.kind === 'ingredient' && item.usedAs === 'packaging' ? quantity : 0) * unitCost
    suppliesCost += supplyAmount
    packagingCost += packageAmount
    ingredient += amount - supplyAmount - packageAmount
    const movementId = `production-${existing.id}-${line.id}`
    const actualLine = {
      ...line,
      materialWaste: data.materialWaste?.[line.itemId] || 0,
      actualUsed: data.usage?.[line.itemId],
      enteredQuantity: line.quantity,
      enteredUnit: line.unit,
      quantity,
      unit: line.kind === 'product' ? line.unit : item.unit,
      unitCost,
      cost: amount,
      ...(prepared?.lot ? { prepLotId: prepared.lot.id, prepLocation: prepared.lot.location } : {}),
    }
    usage.push(actualLine)
    await save('batch_usage', {
      ...actualLine,
      id: movementId,
      batchId: existing.id,
      ingredientId: line.kind === 'ingredient' ? line.itemId : undefined,
      productId: line.kind === 'product' ? line.itemId : undefined,
      unitCost,
      cost: amount,
    })
    if (!line.tracked) continue
    if (line.kind === 'product') {
      const remainingValue = Number(item.quantity) * Number(item.cost) - amount
      if (customBasis !== undefined && remainingValue < -0.000001) throw new Error(`${item.name}: review finished stock valuation.`)
      await finishedMovement(ctx, item, movementId, -line.quantity, -amount, {
        type: 'assembly_consumption',
        batchId: existing.id,
        sourceId: existing.id,
        reason: reason || (isMixedPack(d.product) ? 'Mixed-pack assembly' : 'Basket assembly'),
        ...(ctx.basketComponentTrace?.has(item.id) ? { componentSources: ctx.basketComponentTrace.get(item.id) } : {}),
      })
      if (customBasis !== undefined && item.quantity > 0) {
        item.cost = Math.max(0, remainingValue) / item.quantity
        await save('products', item)
      }
    } else {
      if (prepared) await applyPrepUsage(ctx, item, prepared)
      else {
        item.quantity = allowDeficit ? item.quantity - quantity : Math.max(0, item.quantity - quantity)
        if (item.quantity < 0) ctx.allowBasketDeficit?.(item.id)
        await save('ingredients', item)
      }
      await save('ledger', {
        id: movementId,
        name: item.name,
        ingredientId: item.id,
        quantity: -quantity,
        unit: item.unit,
        amount: -amount,
        type: 'batch_consumption',
        ...(prepared?.lot ? { prepLotId: prepared.lot.id, location: prepared.lot.location } : {}),
        batchId: existing.id,
        sourceId: existing.id,
        date: ctx.today,
        reason: reason || 'Product production',
      })
    }
  }
  const c = result.cost
  // Keep configured flat recipe packaging and allocation rules, replacing estimated input costs with actual stock costs.
  const flatPackaging = d.recipe
    ? flatRecipePackagingCost(d.recipe, d.product) * result.multiplier
    : 0
  const total =
    ingredient +
    suppliesCost +
    packagingCost +
    flatPackaging +
    c.labor +
    c.overhead +
    c.waste
  const snapshot = {
    lines: usage,
    ingredient,
    suppliesCost,
    supplies: usage
      .filter((line) => Number(line.supplyQuantity) > 0)
      .map((line) => ({
        ...line,
        quantity: line.supplyQuantity,
        cost: line.supplyQuantity * line.unitCost,
      })),
    packagingCost: packagingCost + flatPackaging,
    laborMinutes: c.laborMinutes,
    laborRate: c.laborRate,
    labor: c.labor,
    overhead: c.overhead,
    waste: c.waste,
    total,
    actualYield: result.output,
    unitsPerPackage: 1,
    perItem: total / result.output,
    perPackage: total / result.output,
    costingPolicy: 'actual_stock_and_pinned_allocations',
  }
  if (product.workflow !== 'kit' && product.workflow !== 'handmade')
    product.foodStockEnabled = true
  product.stockOutputBasis = basis
  await finishedMovement(
    ctx,
    product,
    `production-output-${existing.id}`,
    result.output,
    total,
    {
      type: 'production_receipt',
      batchId: existing.id,
      sourceId: existing.id,
      reason: 'Completed product production',
    },
  )
  const transferred = roundMoney(
    usage.filter((l) => l.tracked).reduce((sum, l) => sum + l.cost, 0),
  )
  const value = roundMoney(total)
  if (value || transferred)
    await save('journals', {
      id: `production-journal-${existing.id}`,
      name: `${existing.name} production`,
      sourceId: existing.id,
      date: ctx.today,
      status: 'posted',
      lines: [
        { account: 'Inventory asset', debit: value, credit: 0 },
        { account: 'Inventory asset', debit: 0, credit: transferred },
        {
          account: 'Production cost allocation',
          debit: 0,
          credit: roundMoney(value - transferred),
        },
      ],
    })
  await save('batches', {
    ...existing,
    status: 'completed',
    completionHash: hash,
    actualYield: result.output,
    waste: result.waste,
    wasteReason: reason,
    basketPrep: 'basketPrep' in result ? result.basketPrep : undefined,
    usage,
    historicalCost: total,
    costSnapshot: snapshot,
    completedAt: new Date().toISOString(),
  })
  await ctx.audit(
    'Production completed',
    `${existing.name}: ${result.output} packages`,
  )
  return true
}

function basketOverride(run: Item, data: Item, ctx: Context, posted: boolean) {
  const lines = productionRunLines(run)
  if (!ctx.canOverrideBasket || !lines.length || lines.some((line) => line.definition?.product?.workflow !== 'kit'))
    throw new Error('An owner or manager must approve an assembly override.')
  const event = ctx.state.events.find((entry) => entry.id === run.eventId)
  const eventDate = event?.endDate || event?.date || event?.startDate || run.dueDate || run.date
  if ((!eventDate || eventDate >= ctx.today) && data.fulfilledOutside !== true)
    throw new Error('The event must be past, or confirm it was fulfilled outside the app.')
  const reason = String((posted ? data.overrideReason : data.reason) || '').trim()
  if (!reason || reason.length > 2000) throw new Error('Enter an override reason (up to 2,000 characters).')
  return {
    reason, posted, fulfilledOutside: data.fulfilledOutside === true, actor: ctx.actor,
    prior: { status: run.status, revision: run.revision, eventDate, lines: lines.map((line) => ({ id: line.id, quantity: line.quantity, output: line.output, checklist: line.checklist })) },
  }
}

async function closeBasketWithoutPosting(run: Item, data: Item, ctx: Context) {
  const override = basketOverride(run, data, ctx, false)
  for (const line of productionRunLines(run)) {
    const product = ctx.state.products.find((entry) => entry.id === line.productId)
    if (product) ctx.assertProductAccess?.(product)
  }
  const at = new Date().toISOString()
  await ctx.save('batches', {
    ...run, status: 'completed', revision: Number(run.revision) + 1,
    actualYield: 0, historicalCost: null, lines: productionRunLines(run).map((line) => ({ ...line, actualYield: 0 })),
    completedAt: at, finalizedBy: ctx.actor, basketOverride: { ...override, at },
    auditTrail: [...(run.auditTrail || []), { ...override, event: 'Finalized without posting stock', at }],
  })
  await ctx.audit('Basket finalized without posting', `${run.name}: ${override.reason}`)
  return true
}

const stockSnapshot = (item: Item) => ({
  quantity: Number(item.quantity || 0), cost: Number(item.cost || 0), unit: item.unit,
  stockCostKnown: item.stockCostKnown, foodStockEnabled: item.foodStockEnabled, stockOutputBasis: item.stockOutputBasis,
})

async function postManagedBasket(
  run: Item, data: Item, ctx: Context, action: string, completionHash: string, override?: ReturnType<typeof basketOverride>,
) {
  const lines = productionRunLines(run)
  if (!lines.length || lines.some((line) => line.definition?.product?.workflow !== 'kit')) throw new Error('Choose an assembly run.')
  const sourceState = ctx.state
  const work = basketOwnedWork(lines, sourceState, run.id)
  const state = structuredClone(sourceState)
  const writes: { table: string; item: Item }[] = []
  const completed: Item[] = []
  const components: Item[] = []
  const deficits = new Set<string>()
  const apply = async (line: Item, key: string, result: Item[], extra: Partial<Context> = {}) => {
    const childId = 'line-' + digest([run.id, key]).slice(0, 40)
    const child = { ...run, ...line, id: childId, status: 'scheduled', productionVersion: 1, lines: undefined } as Item
    await handleSingleProduction('productionComplete', 'batches', { ...line, id: childId } as Item, {
      ...ctx, ...extra, state: { ...state, batches: [...state.batches, child] },
      allowBasketDeficit: (id) => { deficits.add(id) },
      authorizePreparedWrite: undefined,
      audit: async () => {},
      save: async (table, item) => {
        if (table === 'batches') result.push({ ...line, ...item, id: key, batchPostingId: childId, runId: run.id, lines: undefined })
        else writes.push({ table, item: structuredClone({ ...item,
          ...(['ledger', 'batch_usage'].includes(table) ? { batchId: run.id, productionLineId: key } : {}),
          ...(['ledger', 'journals'].includes(table) ? { sourceId: run.id, productionLineId: key } : {}),
        }) })
      },
    })
  }
  for (const entry of work) {
    const product = sourceState.products.find((item) => item.id === entry.line.productId)
    if (!product || product.archived) throw new Error('A component is no longer active. Review coverage.')
    ctx.assertProductAccess?.(product)
    const key = 'component-' + digest([entry.basketLineId, entry.line.productId]).slice(0, 32)
    await apply({ ...entry.line, output: entry.line.quantity, basketLineId: entry.basketLineId }, key, components, { basketDeficit: true })
  }
  for (const line of lines) {
    const rows = basketProduction(line, sourceState, run.id)
    const basis = new Map<string, number>()
    const trace: NonNullable<Context['basketComponentTrace']> = new Map()
    for (const row of rows) {
      const own = components.find((component) => component.basketLineId === line.id && component.productId === row.component.productId)
      if (!row.packingRequired) continue
      const made = Math.min(Number(own?.actualYield || 0), Math.max(0, row.packingRequired - row.allocated - row.linked))
      const stock = row.packingRequired - made
      let remainingLink = Math.max(0, stock - row.allocated)
      const linked = row.sources.flatMap((source) => {
        const quantity = Math.min(remainingLink, source.posted)
        remainingLink -= quantity
        return quantity ? [{ runId: source.run.id, lineId: source.line.id, name: source.run.name, quantity }] : []
      })
      trace.set(row.component.productId, { made, fromStock: stock - linked.reduce((sum, source) => sum + source.quantity, 0), inRunBatchId: own?.batchPostingId, linked })
      if (inRunBasket(line)) {
        if (stock > 0 && row.item?.stockCostKnown !== true) throw new Error(`${row.name}: recorded finished stock cost is required.`)
        basis.set(row.component.productId, (made * Number(own?.costSnapshot.perPackage || 0) + stock * Number(row.item?.cost || 0)) / row.packingRequired)
      }
    }
    await apply({ ...line, checklist: postedBasketChecklist(line, sourceState), componentBatchIds: components.filter((entry) => entry.basketLineId === line.id).map((entry) => entry.batchPostingId), linkedComponentBatches: [...trace.values()].flatMap((entry) => entry.linked), componentTrace: Object.fromEntries(trace) }, line.id, completed, { basketCostBasis: basis, basketComponentTrace: trace, basketDeficit: inRunBasket(line) })
  }
  const movements = writes.filter(({ table }) => table === 'ledger').map(({ item }) => item)
  const balances = [...new Map(movements.map((movement) => {
    const table = movement.ingredientId ? 'ingredients' : 'products'
    const id = movement.ingredientId || movement.productId
    const before = stockSnapshot(sourceState[table].find((item) => item.id === id)!)
    const after = stockSnapshot(state[table].find((item) => item.id === id)!)
    return [`${table}:${id}`, { table, id, before, after }]
  })).values()]
  const summary = movements.map((item) => ({ id: item.id, name: item.name, type: item.type, unit: item.unit, quantity: item.quantity, amount: item.amount, productId: item.productId, ingredientId: item.ingredientId, productionLineId: item.productionLineId }))
  const token = digest([run.id, run.revision, ctx.today, summary, balances, override])
  if (action === 'productionBasketPreview') {
    if (!ctx.basketPreview) throw new Error('Movement review is unavailable.')
    ctx.basketPreview({ token, movements: summary.map((item) => ({ ...item, resultingQuantity: balances.find((balance) => balance.id === (item.productId || item.ingredientId) && balance.table === (item.ingredientId ? 'ingredients' : 'products'))?.after.quantity })) })
    return true
  }
  if (data.previewToken !== token) throw new Error('Preview the current stock movements and confirm them before posting.')
  for (const { table, item } of writes) {
    if (table === 'ingredients' && item.quantity < 0 && deficits.has(item.id)) ctx.allowBasketDeficit?.(item.id)
    if (table === 'ingredients' && state.lots?.some((lot) => lot.kind === 'ingredient_prep' && lot.ingredientId === item.id)) ctx.authorizePreparedWrite?.(item.id)
    if (table === 'lots') Object.assign(ctx.state.lots.find((lot) => lot.id === item.id)!, item)
    await ctx.save(table, item)
  }
  const at = new Date().toISOString()
  await ctx.save('batches', {
    ...run, lines: completed, componentBatches: components, status: 'completed', completionHash, completedAt: at,
    revision: Number(run.revision) + 1, finalizedBy: ctx.actor,
    basketOverride: override && { ...override, at },
    basketPosting: { movementIds: movements.map((entry) => entry.id), journalIds: writes.filter(({ table }) => table === 'journals').map(({ item }) => item.id), balances, usesLots: writes.some(({ table }) => table === 'lots') },
    historicalCost: completed.reduce((sum, line) => sum + line.historicalCost, 0),
    actualYield: completed.reduce((sum, line) => sum + line.actualYield, 0),
    usage: [...components, ...completed].flatMap((line) => line.usage.map((entry: Item) => ({ ...entry, productionLineId: line.id }))),
    auditTrail: [...(run.auditTrail || []), { ...override, event: override ? 'Override: output recorded and posted' : 'Basket output recorded and posted', at, actor: ctx.actor, revision: Number(run.revision) + 1 }],
  })
  await ctx.audit('Basket output posted', `${run.name}${override ? ': ' + override.reason : ''}`)
  return true
}

async function reverseBasketPosting(run: Item, data: Item, ctx: Context) {
  if (!ctx.canOverrideBasket) throw new Error('An owner or manager must approve a reversal.')
  const reason = String(data.reason || '').trim()
  if (!reason || reason.length > 2000) throw new Error('Enter a reversal reason (up to 2,000 characters).')
  const posting = run.basketPosting
  const originalIds = new Set<string>(posting.movementIds)
  const entries = posting.movementIds.map((id: string) => ctx.state.ledger.find((entry) => entry.id === id)) as (Item | undefined)[]
  const prior = ctx.state.ledger.find((entry) => entry.batchId === run.id && entry.type === 'basket_reversal')
  if (prior) {
    if (prior.reason !== reason) throw new Error('This output has already been reversed with a different reason.')
    return true
  }
  if (entries.some((entry) => !entry) || posting.usesLots) throw new Error('This posting needs linked stock corrections because it used prepared lots or has missing movements.')
  for (const balance of posting.balances) {
    const item = ctx.state[balance.table].find((entry) => entry.id === balance.id)
    const reference = balance.table === 'ingredients' ? 'ingredientId' : 'productId'
    const original = (entries as Item[]).filter((entry) => entry[reference] === balance.id)
    const stamp = (entry: Item) => String(entry.addedAt || entry.occurredAt || '')
    const last = original.reduce((latest, entry) => stamp(entry) > latest ? stamp(entry) : latest, '')
    if (!item || item.unit !== balance.after.unit || Math.abs(Number(item.quantity) - balance.after.quantity) > 1e-8 || Math.abs(Number(item.cost) - balance.after.cost) > 1e-8 || ctx.state.ledger.some((entry) => !originalIds.has(entry.id) && entry[reference] === balance.id && stamp(entry) >= last))
      throw new Error('Inventory moved or changed after this posting. Resolve downstream movements before reversing it.')
    if (balance.table === 'products') ctx.assertProductAccess?.(item)
    const restored = { ...item, ...balance.before }
    if (balance.table === 'products' && balance.after.stockCostKnown === true) {
      restored.stockCostKnown = true
      restored.foodStockEnabled = balance.after.foodStockEnabled
    }
    if (balance.table === 'ingredients' && restored.quantity < 0) ctx.allowBasketDeficit?.(item.id)
    await ctx.save(balance.table, restored)
  }
  for (const entry of (entries as Item[]).reverse()) await ctx.save('ledger', {
    id: 'basket-reverse-' + digest(entry.id).slice(0, 40), name: entry.name, type: 'basket_reversal',
    batchId: run.id, sourceId: run.id, productionLineId: entry.productionLineId, originalMovementId: entry.id,
    originalMovementType: entry.type,
    ingredientId: entry.ingredientId, productId: entry.productId, unit: entry.unit,
    quantity: -Number(entry.quantity), amount: -Number(entry.amount), reason, date: ctx.today,
  })
  for (const id of posting.journalIds) {
    const original = ctx.state.journals.find((entry) => entry.id === id)
    if (!original) throw new Error('An original journal is missing. Review this correction.')
    await ctx.save('journals', { id: 'basket-reverse-' + digest(id).slice(0, 40), name: `${run.name} reversal`, originalJournalId: id,
      sourceId: run.id, reason, status: 'posted', date: ctx.today,
      lines: original.lines.map((line: Item) => ({ ...line, debit: line.credit, credit: line.debit })),
    })
  }
  await ctx.audit('Basket posting reversed', `${run.name}: ${reason}`)
  return true
}

/** Product lines share the enclosing workspace transaction and tenant lock. The
 * established single-product engine retains all unit, stock and costing rules. */
export async function handleProduction(
  action: string,
  table: string,
  data: Item,
  ctx: Context,
) {
  const existing = ctx.state.batches.find((b) => b.id === data.id)
  if (!Array.isArray(data.lines) && existing?.productionVersion !== 2)
    return handleSingleProduction(action, table, data, ctx)
  if (
    ![
      'productionSave',
      'productionComplete',
      'productionCancel',
      'productionReverse',
      'productionRecordActuals',
      'productionChecklist',
      'productionBasketPreview',
      'productionBasketClose',
    ].includes(action)
  )
    return false
  if (table !== 'batches' || !/^[a-zA-Z0-9_-]{8,100}$/.test(data.id || ''))
    throw new Error('A stable production run ID is required.')
  if (existing && !existing.productionVersion)
    throw new Error('Use the original workflow for this legacy recipe run.')
  const revision = Number(existing?.revision || 0)
  const planHash = action === 'productionSave' && data.planContents === true ? digest(data) : undefined
  if (planHash && existing?.basketPlanHash === planHash && revision === Number(data.expectedRevision) + 1) return true
  const completionHash = data.previewToken ? digest(['basket-post', data.expectedRevision, data.previewToken]) : digest(['finalize', data.expectedRevision])
  if (action === 'productionComplete' && existing?.status === 'completed') {
    if (existing.completionHash === completionHash) return true
    throw new Error(
      'This run is finalized. Reopen it to view its recorded output.',
    )
  }
  if (action === 'productionReverse') {
    if (existing?.basketPosting) return reverseBasketPosting(existing, data, ctx)
    if (
      !existing ||
      existing.status !== 'completed' ||
      productionRunLines(existing).some(
        (l) => l.definition?.product?.workflow !== 'handmade',
      )
    )
      throw new Error(
        'Automatic reversal supports handmade-only runs. Food or mixed runs require separately linked authorized stock corrections.',
      )
    for (const line of productionRunLines(existing)) {
      const childId = 'line-' + digest([existing.id, line.id]).slice(0, 40)
      const child = {
        ...line,
        id: childId,
        completedAt: existing.completedAt,
        status: 'completed',
        productionVersion: 1,
      }
      await handleSingleProduction(
        action,
        table,
        { ...data, id: childId },
        {
          ...ctx,
          state: { ...ctx.state, batches: [...ctx.state.batches, child] },
          save: async (target, item) =>
            ctx.save(target, {
              ...item,
              ...(['ledger', 'batch_usage'].includes(target)
                ? { batchId: existing.id, productionLineId: line.id }
                : {}),
              ...(['ledger', 'journals'].includes(target)
                ? { sourceId: existing.id, productionLineId: line.id }
                : {}),
            }),
        },
      )
    }
    await ctx.audit('Production reversed', existing.name + ': ' + data.reason)
    return true
  }
  if (existing && ['completed', 'canceled'].includes(existing.status)) {
    if (action === 'productionBasketClose' && existing.basketOverride?.reason === String(data.reason || '').trim() && existing.basketOverride?.prior.revision === data.expectedRevision && existing.basketOverride?.posted === false) return true
    if (action === 'productionCancel' && existing.status === 'canceled')
      return true
    throw new Error('Finalized or cancelled runs are read-only.')
  }
  if (existing && data.expectedRevision !== revision)
    throw new Error(
      'This run changed in another session. Close and reopen it before saving; your changes have not overwritten it.',
    )
  if (action === 'productionChecklist') {
    if (!existing || !checklistStages.includes(data.stage)) throw new Error('Choose a saved basket and checklist stage.')
    const stage = data.stage as ChecklistStage
    if (stage !== 'reviewed' && existing.status !== 'scheduled') throw new Error('Start the basket before recording assembly progress.')
    const lines = productionRunLines(existing)
    const line = lines.find((entry) => entry.id === data.lineId)
    if (!line) throw new Error('Reopen this basket before saving the checklist.')
    const product = ctx.state.products.find((entry) => entry.id === line.productId && !entry.archived)
    if (!product || workflowOf(product) !== 'kit') throw new Error('Choose an active basket.')
    ctx.assertProductAccess?.(product)
    const entry = basketChecklist(line, ctx.state, stage).find((item) => item.key === data.key)
    if (!entry || entry.signature !== data.signature) throw new Error('The requirements changed. Reopen the checklist and review the quantities.')
    if (data.checked === true && stage !== 'reviewed' && entry.available + 1e-8 < entry.required)
      throw new Error(`${entry.name}: ${entry.required - entry.available} ${entry.unit} still needed. Record partial progress instead.`)
    const quantity = data.checked === true ? entry.required : number(data.quantity ?? 0, 'Checklist quantity')
    if (quantity > entry.required || (!entry.supply && !Number.isSafeInteger(quantity))) throw new Error('Enter an actual quantity from zero up to the required amount (whole packages for products).')
    line.checklist = { ...line.checklist, [stage]: { ...line.checklist?.[stage], [entry.key]: { signature: entry.signature, quantity, checked: data.checked === true } } }
    await ctx.save('batches', { ...existing, lines, revision: revision + 1 })
    return true
  }
  if (action === 'productionRecordActuals') {
    if (!existing || !Array.isArray(data.lines))
      throw new Error('Choose a saved production run.')
    if (existing.status !== 'scheduled') throw new Error('Start the run before recording output.')
    const lines = productionRunLines(existing).map((line) => {
      const input = data.lines.find((l: Item) => l.id === line.id)
      if (!input) throw new Error('Reopen this run before recording actuals.')
      return {
        ...line,
        output: input.output,
        waste: input.waste,
        wasteReason: input.wasteReason,
        laborMinutes: input.laborMinutes,
        usage: input.usage,
        prepSources: input.prepSources,
        materialWaste: input.materialWaste,
      }
    })
    return handleProduction(
      'productionSave',
      table,
      { ...existing, lines, expectedRevision: revision },
      ctx,
    )
  }
  if (action === 'productionCancel') {
    if (!existing) throw new Error('Run unavailable.')
    await ctx.save('batches', {
      ...existing,
      status: 'canceled',
      auditTrail: [
        ...(existing.auditTrail || []),
        { event: 'Cancelled', actor: ctx.actor, at: new Date().toISOString() },
      ],
      revision: revision + 1,
    })
    await ctx.audit('Production cancelled', existing.name)
    return true
  }
  if (action === 'productionSave') {
    if (!['draft', 'scheduled'].includes(data.status))
      throw new Error('Choose Save draft or Start run.')
    if (existing?.status === 'scheduled' && data.status === 'draft')
      throw new Error('Started runs cannot return to Planned.')
    if (
      !Array.isArray(data.lines) ||
      !data.lines.length ||
      data.lines.length > 100
    )
      throw new Error('Add between one and 100 products.')
    const ids = new Set<string>()
    const lines = data.lines.map((input: Item) => {
      if (!/^[a-zA-Z0-9_-]{8,100}$/.test(input.id) || ids.has(input.id))
        throw new Error(
          'Each product line needs a unique reference. Reopen the run.',
        )
      ids.add(input.id)
      const product = ctx.state.products.find(
        (p) => p.id === input.productId && !p.archived,
      )
      if (!product)
        throw new Error('Choose an active product from this business.')
      if (!['food', 'handmade', 'kit'].includes(workflowOf(product)))
        throw new Error(
          'Receive resale products through stock receipts; they cannot be manufactured.',
        )
      ctx.assertProductAccess?.(product)
      const quantity = number(input.quantity, 'Planned selling packages', 1)
      if (!Number.isInteger(quantity))
        throw new Error('Use whole selling packages.')
      const prior = productionRunLines(existing).find((l) => l.id === input.id)
      const sameSetup =
        prior?.productId === input.productId &&
        digest(prior?.mapping || {}) === digest(input.mapping || {})
      let definition = sameSetup && workflowOf(product) !== 'kit' ? prior?.definition : undefined
      // Drafts can retain incomplete setup. Starting/finalizing requires a valid definition.
      if (!definition) {
        try {
          definition = productionDefinition(
            product,
            ctx.state,
            input.mapping || {},
          )
        } catch (e) {
          if (data.status !== 'draft') throw e
        }
      }
      if (prior?.basketPlan && data.planContents !== true && (quantity !== prior.quantity || !definition || basketDefinitionChanged(prior, definition, ctx.state)))
        throw new Error('Preview and save basket contents and component work before recording output or starting.')
      if (isMixedPack(product) && data.status === 'scheduled' && !prior?.basketPlan && data.planContents !== true)
        throw new Error('Preview and save linked component work before starting the mixed pack.')
      const actual = {
        id: input.id,
        name: product.name,
        ...(input.output !== '' && input.output != null
          ? { output: number(input.output, 'Actual good output', 1) }
          : {}),
        waste: number(input.waste || 0, 'Rejected output'),
        wasteReason: String(input.wasteReason || '').slice(0, 2000),
        ...(input.laborMinutes !== '' && input.laborMinutes != null
          ? { laborMinutes: number(input.laborMinutes, 'Actual labor minutes') }
          : {}),
        usage: input.usage || {},
        prepSources: input.prepSources || {},
        materialWaste: input.materialWaste || {},
      }
      if (definition)
        productionRequirements(definition, quantity, actual as Item)
      return {
        productId: product.id,
        quantity,
        mapping: input.mapping || {},
        definition,
        checklist: updatedBasketChecklist({ productId: product.id, quantity, definition, ...actual }, sameSetup ? prior : undefined, ctx.state),
        basketAssignments: validateBasketAssignments({ ...input, basketAssignments: input.basketAssignments ?? prior?.basketAssignments }, quantity, data.id, ctx.state),
        ...actual,
        note: String(input.note || '').slice(0, 2000),
        // Production board column; display only, no stock effect.
        ...(['planned', 'ingredients', 'made'].includes(input.boardStage) ? { boardStage: input.boardStage } : {}),
        ...(workflowOf(product) === 'kit' && (prior?.basketPlan || data.planContents === true) ? {
          basketParentId: data.id,
          basketMode: !isMixedPack(product) && (prior?.basketMode === 'in-run' || (data.planContents === true && input.basketMode === 'in-run')) ? 'in-run' : undefined,
          basketPlan: data.planContents === true ? input.basketPlan || {} : prior?.basketPlan,
          basketProductionDefinitions: data.planContents === true ? undefined : prior?.basketProductionDefinitions,
        } : {}),
      }
    })
    const managedBaskets = lines.filter((line) => line.basketPlan)
    const managedBasket = managedBaskets[0]
    if (managedBasket && (managedBaskets.some((line) => !line.definition) || (lines.length !== 1 && (managedBaskets.length !== lines.length || managedBaskets.some((line) => !inRunBasket(line))))))
      throw new Error('Plan each basket in its own run with valid contents and packaging.')
    const coverageState = { ...ctx.state, batches: [...ctx.state.batches.filter((run) => run.id !== data.id), { ...existing, id: data.id, name: data.name || 'Production run', lines, status: data.status }] }
    if (data.planContents === true) for (const basket of managedBaskets) {
      const rows = basketProduction(basket, coverageState, data.id)
      basket.basketProductionDefinitions = {}
      basket.basketPlan = Object.fromEntries(rows.map((row) => {
        if (!Number.isSafeInteger(row.required) || row.required < 1)
          throw new Error(`${row.name}: choose a basket count with a valid whole-package requirement.`)
        if (inRunBasket(basket)) {
          if (![row.allocated, row.inRun, row.linked].every((value) => Number.isSafeInteger(value) && value >= 0) || row.allocated + row.inRun + row.linked !== row.required)
            throw new Error(`${row.name}: split coverage across exactly ${row.required} packages.`)
          if (row.allocated + row.posted > row.eligible || row.physicalReady < row.allocated + row.posted)
            throw new Error(`${row.name}: insufficient eligible finished stock for this allocation.`)
          if (row.inRun && !row.candidate) throw new Error(`${row.name}: ${row.setup || 'choose an active production recipe or design'}.`)
          if (row.candidate?.definition) {
            ctx.assertProductAccess?.(row.item!)
            basket.basketProductionDefinitions[row.component.productId] = row.candidate.definition
          }
          return [row.component.productId, { stock: row.allocated, inRun: row.inRun, linked: row.linked }]
        }
        if (!Number.isSafeInteger(row.allocated) || row.allocated < 0 || row.allocated > row.eligible || row.allocated > Math.max(0, row.required - row.pending - row.posted))
          throw new Error(`${row.name}: allocate whole packages within the remaining demand and ${row.eligible} eligible on hand. Existing linked runs are not resized.`)
        const choice = row.choice
        return [row.component.productId, { stock: row.allocated, wholeBatch: choice.wholeBatch === true, useExistingRun: choice.useExistingRun === true }]
      }))
    }
    if (productionRunLines(existing).some((line) => line.basketPlan) && !managedBasket)
      throw new Error('A linked basket cannot be replaced. Cancel the parent and create a new plan; its component work remains.')
    if ((ctx.state.event_batch_links || []).some((link) => link.recordId === data.id && link.allocations?.some((allocation: Item) => !lines.some((line) => line.id === allocation.lineId && line.productId === allocation.productId))))
      throw new Error('Remove the market allocation before removing or replacing its product line.')
    if (data.status === 'scheduled' && existing?.status !== 'scheduled') {
      const issues = basketChecklistIssues(lines, ctx.state, ['reviewed'])
      if (issues.length) throw new Error(`Review the basket contents on the board before starting: ${issues.join(' ')}`)
    }
    for (const line of lines) {
      try {
        const estimate = combinedProductionRequirements(
          [
            {
              ...line,
              output: undefined,
              waste: 0,
              usage: {},
              materialWaste: {},
              laborMinutes: undefined,
            },
          ],
          ctx.state,
        )
        Object.assign(line, {
          estimatedCost: estimate.costKnown ? estimate.total : null,
        })
      } catch {
        Object.assign(line, { estimatedCost: null })
      }
    }
    const first = lines[0]
    const legacyRunId = existing?.legacyRunId || data.legacyRunId
    const legacy = legacyRunId
      ? ctx.state.batches.find((b) => b.id === legacyRunId)
      : undefined
    if (
      legacyRunId &&
      (!legacy ||
        legacy.productionVersion ||
        (['completed', 'canceled'].includes(legacy.status) &&
          legacy.replacementRunId !== data.id))
    )
      throw new Error(
        'The original recipe plan is unavailable or already closed.',
      )
    const usesCarriedStock = data.carryPlans !== undefined && data.planType === 'market'
    const carryPlans = usesCarriedStock ? (() => {
      if (!Array.isArray(data.carryPlans) || data.carryPlans.length > 30 ||
        new Set(data.carryPlans.map((row: Item) => row.productId)).size !== data.carryPlans.length)
        throw new Error('Choose up to 30 unique carried stock lines.')
      return data.carryPlans.map((row: Item) => {
        const product = ctx.state.products.find(p => p.id === row.productId && p.leftoverOrigin)
        const quantity = Number(row.quantity)
        if (!product || !Number.isSafeInteger(quantity) || quantity < 1 ||
          quantity > Number(product.quantity) || (product.leftoverExpires && product.leftoverExpires < (data.date || ctx.today)))
          throw new Error('Choose available, unexpired carried stock and enter a whole package count.')
        return { productId: product.id, quantity }
      })
    })() : existing?.carryPlans
    const record = {
      ...existing,
      id: data.id,
      name: String(data.name || 'Production run').slice(0, 200),
      estimatedCost: lines.every((l: Item) => l.estimatedCost != null)
        ? lines.reduce((sum: number, l: Item) => sum + l.estimatedCost, 0)
        : null,
      auditTrail: [
        ...(existing?.auditTrail || []),
        {
          event:
            data.status === 'scheduled' ? 'Saved in progress' : 'Saved draft',
          actor: ctx.actor,
          at: new Date().toISOString(),
          revision: revision + 1,
        },
      ],
      productionVersion: 2,
      revision: revision + 1,
      lines,
      basketPlanHash: planHash,
      legacyRunId,
      productId: first.productId,
      recipeId: first.definition?.recipe?.id || null,
      quantity: lines.reduce((sum: number, l: Item) => sum + l.quantity, 0),
      kind: lines.every((line) => line.definition?.product?.workflow === 'kit') ? 'assembly' : 'manufacture',
      status: data.status,
      date: validateDate(data.date || ctx.today),
      carryPlans,
      planType: data.planType === 'market' || data.planType === 'preorders' ? data.planType : existing?.planType,
      dueDate: data.dueDate === undefined ? existing?.dueDate : data.dueDate ? validateDate(data.dueDate) : null,
      eventId: productionLink(data.eventId, existing?.eventId, ctx.state.events, 'market or event'),
      orderId: productionLink(data.orderId, existing?.orderId, productionOrderInvoices(ctx.state).filter((invoice) => !invoice.reversedBy), 'customer order invoice'),
      note: String(data.note || '').slice(0, 2000),
      costingPolicy:
        'Per-line existing recipe/BOM allocations; no additional shared run charges',
    } as Item
    const plannedState = { ...ctx.state, batches: [...ctx.state.batches.filter((run) => run.id !== record.id), record] }
    for (const [targetId, productId] of new Map<string, [string, string]>(lines.flatMap((line) =>
      (line.basketAssignments || []).map((assignment) => [`${assignment.runId}:${line.productId}`, [assignment.runId, line.productId]] as const),
    )).values()) {
      const basket = ctx.state.batches.find((run) => run.id === targetId && ['draft', 'scheduled'].includes(run.status))
      const parentLines = productionRunLines(basket).filter((line) => line.basketPlan)
      if (!parentLines.length) continue
      const rows = parentLines.flatMap((line) => basketProduction(line, plannedState, targetId).filter((entry) => entry.component.productId === productId))
      const row = rows[0]
      const priorCoverage = basketSources(ctx.state, targetId, productId).reduce((total, source) => total + source.pending + source.posted, 0)
      const coverage = basketSources(plannedState, targetId, productId).reduce((total, source) => total + source.pending + source.posted, 0)
      if (parentLines.some(inRunBasket) && coverage > priorCoverage && coverage > rows.reduce((sum, entry) => sum + entry.linked, 0))
        throw new Error(`${row?.name || 'Component'}: linked runs exceed this basket’s link coverage.`)
      if (record.orderId && (record.orderId !== existing?.orderId || (row && row.pending + row.posted > priorCoverage)))
        throw new Error('Use a separate run for order-linked output or remove its basket assignments before linking the order.')
      if (row && row.pending + row.posted > priorCoverage && row.allocated + row.pending + row.posted > row.required)
        throw new Error(`${row.name}: linked runs exceed this basket’s unmet demand.`)
    }
    await ctx.save('batches', record)
    if (managedBasket && !inRunBasket(managedBasket) && data.planContents === true) {
      const state = plannedState
      for (const row of basketProduction(managedBasket, state, record.id)) {
        if (!row.candidate || row.choice.useExistingRun) continue
        const childId = 'basket-work-' + digest([record.id, revision, row.component.productId]).slice(0, 40)
        await handleProduction('productionSave', 'batches', {
          id: childId,
          name: row.name,
          date: record.date,
          dueDate: record.dueDate,
          eventId: record.eventId,
          status: 'draft',
          expectedRevision: 0,
          lines: [{ ...row.candidate, id: `${childId}-line`, basketAssignments: [{ runId: record.id, quantity: row.unplanned }] }],
        } as Item, { ...ctx, state })
      }
    }
    if (data.status === 'scheduled' && legacy && legacy.status !== 'canceled') {
      await ctx.save('batches', {
        ...legacy,
        status: 'canceled',
        replacementRunId: data.id,
      })
      await ctx.audit('Legacy plan replaced', legacy.name)
    }
    await ctx.audit(
      'Production saved',
      `${data.name || 'Production run'}: ${data.status}; ${lines.length} products; revision ${revision + 1}`,
    )
    return true
  }
  if (!existing) throw new Error('Save this run before finalizing.')
  const lines = productionRunLines(existing)
  if (action === 'productionBasketClose') return closeBasketWithoutPosting(existing, data, ctx)
  const managedPosting = lines.some(inRunBasket) || action === 'productionBasketPreview' || !!data.previewToken || !!data.overrideReason
  const override = data.overrideReason ? basketOverride(existing, data, ctx, true) : undefined
  if (existing.status !== 'scheduled' && !(override && existing.status === 'draft')) throw new Error('Start the run before finalizing production.')
  for (const line of lines) {
    const currentProduct = ctx.state.products.find(
      (p) => p.id === line.productId,
    )
    if (!currentProduct) throw new Error('Output product unavailable.')
    if (
      currentProduct.archived ||
      workflowOf(currentProduct) !==
        workflowOf(line.definition?.product || currentProduct)
    )
      throw new Error(
        `${currentProduct.name}: product setup changed. Review this line before finalizing.`,
      )
    ctx.assertProductAccess?.(currentProduct)
    if (workflowOf(currentProduct) === 'kit') {
      if (isMixedPack(currentProduct) && !line.basketPlan)
        throw new Error('Save a linked mixed-pack plan before finalizing.')
      const current = productionDefinition(currentProduct, ctx.state, line.mapping || {})
      if (basketDefinitionChanged(line, current, ctx.state))
        throw new Error(`${line.name}: basket contents or packaging changed. Save the updated plan and review the affected checklist lines before finalizing.`)
    }
    if (!line.definition)
      throw new Error(
        `${line.name}: complete the recipe/BOM setup before finalizing.`,
      )
    if (line.output == null || line.output === '')
      throw new Error(
        `${line.name}: record actual good output before finalizing.`,
      )
  }
  const checklistIssues = override ? [] : basketChecklistIssues(lines, ctx.state, checklistStages)
  if (checklistIssues.length) throw new Error(`Finish the basket checklists before finalizing: ${checklistIssues.join(' ')}`)
  const allocationIssues = basketAllocationIssues(lines, ctx.state, existing.id)
  if (allocationIssues.length) throw new Error(allocationIssues.join(' '))
  if (managedPosting) return postManagedBasket(existing, data, ctx, action, completionHash, override)
  // Check the aggregate against current stock before applying any product line.
  combinedProductionRequirements(lines, ctx.state, true)
  const completed: Item[] = []
  for (const line of lines) {
    const childId = 'line-' + digest([existing.id, line.id]).slice(0, 40)
    const child = {
      ...existing,
      ...line,
      id: childId,
      productionVersion: 1,
      status: 'scheduled',
      lines: undefined,
    }
    const childState = { ...ctx.state, batches: [...ctx.state.batches, child] }
    await handleSingleProduction(
      'productionComplete',
      'batches',
      { ...line, id: childId } as Item,
      {
        ...ctx,
        state: childState,
        save: async (target, item) => {
          if (target === 'batches') {
            completed.push({
              ...line,
              ...item,
              id: line.id,
              runId: existing.id,
              lines: undefined,
            })
            return
          }
          await ctx.save(target, {
            ...item,
            ...(['batch_usage', 'ledger'].includes(target)
              ? { batchId: existing.id, productionLineId: line.id }
              : {}),
            ...(['ledger', 'journals'].includes(target)
              ? { sourceId: existing.id, productionLineId: line.id }
              : {}),
          })
        },
      },
    )
  }
  await ctx.save('batches', {
    ...existing,
    lines: completed,
    status: 'completed',
    completionHash,
    revision: revision + 1,
    completedAt: new Date().toISOString(),
    finalizedBy: ctx.actor,
    auditTrail: [
      ...(existing.auditTrail || []),
      {
        event: 'Finalized',
        actor: ctx.actor,
        at: new Date().toISOString(),
        revision: revision + 1,
      },
    ],
    historicalCost: completed.reduce((sum, l) => sum + l.historicalCost, 0),
    actualYield: completed.reduce((sum, l) => sum + l.actualYield, 0),
    usage: completed.flatMap((l) =>
      l.usage.map((u: Item) => ({ ...u, productionLineId: l.id })),
    ),
  })
  await ctx.audit(
    'Production finalized',
    `${existing.name}: ${lines.length} products; all stock and costs posted`,
  )
  return true
}
