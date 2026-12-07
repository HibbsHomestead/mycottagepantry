import { basketOutputState, basketOwnedWork, basketProduction, inRunBasket } from './basket-production'
import type { Item, Workspace } from './domain'
import { combinedProductionRequirements, productionRunLines } from './production-run'
import { activePrepLots } from './stock-prep'

export function basketDeficitAllowed(entry: Item, state: Workspace) {
  return entry.kind === 'ingredient' && !entry.source?.prepared && activePrepLots(state.lots, entry.itemId).length === 0
}

export function blockingProductionRequirements(calculation: ReturnType<typeof combinedProductionRequirements>, lines: Item[], state: Workspace) {
  if (!lines.length || !lines.every(inRunBasket)) return calculation
  return { ...calculation, shortages: calculation.shortages.filter((entry) => !basketDeficitAllowed(entry, state)) }
}

export type ProductionShortage = {
  id: string
  itemId: string
  name: string
  unit: string
  needed: number
  onHand: number
  missing: number
  kind: 'material' | 'finished' | 'linked'
  warning: boolean
  prepared?: boolean
  lineId?: string
  linkedRun?: Item
}

export function productionShortages(run: Item, state: Workspace): ProductionShortage[] {
  if (['completed', 'canceled'].includes(run.status)) return []
  const lines = productionRunLines(run)
  if (!lines.length) return []
  const current = { ...state, batches: [...state.batches.filter((row) => row.id !== run.id), run] }
  const ownedWork = basketOwnedWork(lines, current, run.id)
  const available = basketOutputState(lines, current, run.id)
  const pull = combinedProductionRequirements([...lines, ...ownedWork.map(({ line }) => line)], available)
  const legacy = combinedProductionRequirements(lines.filter((line) => !inRunBasket(line)), available)
  const shortages: ProductionShortage[] = pull.shortages.filter((entry) => entry.kind === 'ingredient').map((entry) => ({
    id: `material:${entry.id}`,
    itemId: entry.itemId,
    name: entry.name,
    unit: entry.unit,
    needed: entry.quantity,
    onHand: entry.available,
    missing: entry.quantity - entry.available,
    kind: 'material',
    prepared: !!entry.source?.prepared,
    warning: basketDeficitAllowed(entry, state) && !legacy.shortages.some((row) => row.itemId === entry.itemId),
  }))
  for (const line of lines) {
    for (const row of basketProduction(line, current, run.id)) {
      const pending = Math.min(row.pending, Math.max(0, row.packingRequired - row.ready))
      const base = { itemId: row.component.productId, name: row.name, unit: row.component.basis === 'unpackaged' ? row.component.contentUnit || 'each' : 'package', warning: false, lineId: line.id }
      if (pending > 0) shortages.push({ ...base, id: `linked:${line.id}:${base.itemId}`, kind: 'linked', needed: pending + row.posted, onHand: row.posted, missing: pending, linkedRun: row.sources.find((source) => source.pending > 0)?.run })
      const missing = row.packingRequired - row.ready - pending
      if (missing > 1e-8) shortages.push({ ...base, id: `finished:${line.id}:${base.itemId}`, kind: 'finished', needed: row.packingRequired - pending, onHand: row.ready, missing })
    }
  }
  return shortages
}

export function productionDeficits(state: Workspace) {
  return state.ingredients.filter((item) => !item.archived && Number(item.quantity) < 0).map((item) => {
    const movement = (state.ledger || []).filter((row) => row.ingredientId === item.id && Number(row.quantity) < 0 && row.batchId && row.type !== 'basket_reversal').sort((first, second) => String(second.createdAt || second.date).localeCompare(String(first.createdAt || first.date)))[0]
    return { item, run: state.batches.find((run) => run.id === movement?.batchId), date: movement?.date }
  })
}
