import { useMemo, useRef, useState } from 'react'
import { ArrowRight, ClipboardCopy, GripVertical, MoreHorizontal, Printer, Search, Tag } from 'lucide-react'
import type { Item, Workspace } from '@/lib/domain'
import { productionDefinition } from '@/lib/production'
import { combinedProductionRequirements, productionRunLines } from '@/lib/production-run'
import { inventoryQuantity } from '@/lib/inventory-quantity'
import { workflowOf } from '@/lib/product-workflows'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu'
import './production-kanban.css'

export const kanbanColumns = ['Planned', 'Ingredients', 'Made', 'Done'] as const
export type KanbanColumn = (typeof kanbanColumns)[number]
const stageKey = { Planned: 'planned', Ingredients: 'ingredients', Made: 'made' } as const
type OpenStage = keyof typeof stageKey

/** Runs shown in the picker: open multi-product runs that are not basket plans. */
export function kanbanRuns(state: Workspace) {
  return state.batches
    .filter((run) => run.productionVersion === 2 && ['draft', 'scheduled'].includes(run.status))
    .filter((run) => !productionRunLines(run).some((line) => line.basketPlan || line.definition?.product?.workflow === 'kit'))
    .sort((a, b) => String(b.updatedAt || b.date || '').localeCompare(String(a.updatedAt || a.date || '')))
}

/** The column a product card sits in. Completed runs show every card in Done. */
export function cardColumn(run: Item | undefined, line: Item): KanbanColumn {
  if (run?.status === 'completed') return 'Done'
  if (line.boardStage === 'made') return 'Made'
  if (line.boardStage === 'ingredients') return 'Ingredients'
  if (line.boardStage === 'planned') return 'Planned'
  return run?.status === 'scheduled' ? 'Ingredients' : 'Planned'
}

function withDefinition(line: Item, state: Workspace): Item {
  if (line.definition) return line
  const product = state.products.find((p) => p.id === line.productId)
  if (!product) return line
  try {
    return { ...line, definition: productionDefinition(product, state, line.mapping || {}) }
  } catch {
    return line
  }
}

/** Reuse the last confirmed "recipe output per selling package" for this product, like Duplicate does. */
export function lastMapping(productId: string, state: Workspace) {
  const runs = [...state.batches].filter((run) => run.productionVersion === 2).sort((a, b) => String(b.updatedAt || b.date || '').localeCompare(String(a.updatedAt || a.date || '')))
  for (const run of runs) {
    const line = productionRunLines(run).find((entry) => entry.productId === productId && entry.mapping?.verified === true)
    if (line) return structuredClone(line.mapping)
  }
  return { quantity: '', unit: '', verified: false }
}

/** Setup the board cannot complete inline; the full run editor handles it. */
export function lineSetupIssue(line: Item, state: Workspace) {
  const product = state.products.find((p) => p.id === line.productId)
  if (!product) return 'Product unavailable.'
  try {
    productionDefinition(product, state, line.mapping || {})
    return ''
  } catch (error) {
    return (error as Error).message
  }
}

export type GroceryRow = { id: string; itemId: string; name: string; unit: string; have: number; need: number; buy: number; kind: string; tracked: boolean }

/** Whole-run grocery list: have, need and buy; items to buy first. */
export function runGroceryRows(lines: Item[], state: Workspace): GroceryRow[] {
  const result = combinedProductionRequirements(lines.map((line) => withDefinition({ ...line, output: undefined }, state)), state)
  return result.requirements
    .map((r) => {
      const need = Number(r.quantity) || 0
      const have = Math.max(0, Number(r.available) || 0)
      return { id: r.id, itemId: r.itemId, name: r.name, unit: r.unit, have, need, buy: r.tracked ? Math.max(0, need - have) : 0, kind: r.kind, tracked: !!r.tracked }
    })
    .sort((a, b) => Number(b.buy > 1e-8) - Number(a.buy > 1e-8) || a.name.localeCompare(b.name))
}

const qty = (value: number) => inventoryQuantity(Math.abs(value) >= 100 ? Math.round(value) : Math.round(value * 100) / 100)
// Round purchases up so the list never under-buys.
const buyQty = (value: number) => inventoryQuantity(value >= 100 ? Math.ceil(value) : Math.ceil(value * 100) / 100)
export const groceryText = (rows: GroceryRow[]) =>
  rows.map((row) => `${row.name}: have ${qty(row.have)}, need ${qty(row.need)}, buy ${buyQty(row.buy)} ${row.unit}`).join('\n')
export const madeText = (rows: { name: string; quantity: number }[]) =>
  rows.map((row) => `${row.name}\t${row.quantity}`).join('\n')

function printTable(title: string, head: string[], rows: (string | number)[][]) {
  const view = window.open('', '_blank', 'noopener=no,width=800,height=900')
  if (!view) return
  const cell = (value: string | number, tag = 'td') => `<${tag}>${String(value).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!)}</${tag}>`
  view.document.write(`<!doctype html><title>${title}</title><style>body{font:14px system-ui;margin:24px}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #ccc;padding:6px;text-align:left}</style><h1>${title}</h1><table><tr>${head.map((h) => cell(h, 'th')).join('')}</tr>${rows.map((row) => `<tr>${row.map((v) => cell(v)).join('')}</tr>`).join('')}</table>`)
  view.document.close()
  view.focus()
  view.print()
}

async function copy(text: string, done: (message: string) => void) {
  try {
    await navigator.clipboard.writeText(text)
    done('Copied.')
  } catch {
    done('Copy is unavailable in this browser. Select the list and copy it.')
  }
}

export function ProductionKanban({
  state,
  busy,
  canPlan,
  canComplete,
  mutate,
  addToShoppingList,
  openRecord,
  printLabels,
  more,
}: {
  state: Workspace
  busy: boolean
  canPlan: boolean
  canComplete: boolean
  mutate: (action: string, table: string, data: Record<string, unknown>) => Promise<unknown>
  addToShoppingList: (runId: string, shortageIds: string[]) => Promise<void>
  openRecord: (kind: string, item?: Item) => void
  printLabels: (items: { productId: string; quantity: number }[]) => void
  more: { label: string; action: () => void }[]
}) {
  const runs = kanbanRuns(state)
  const [selectedId, setSelectedId] = useState(() => runs[0]?.id || '')
  const [newId, setNewId] = useState(() => crypto.randomUUID())
  const runId = selectedId || newId
  const run = state.batches.find((entry) => entry.id === runId)
  const lines = useMemo(() => productionRunLines(run), [run])
  const [made, setMade] = useState<Record<string, string>>({})
  const [quantities, setQuantities] = useState<Record<string, string>>({})
  const [query, setQuery] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(false)
  const [added, setAdded] = useState<Record<string, boolean>>({})
  const [dragging, setDragging] = useState<{ id: string; startX: number; startY: number; x: number; y: number } | null>(null)
  const dropTarget = useRef<KanbanColumn | null>(null)
  const working = useRef(false)
  const completed = run?.status === 'completed'
  const editable = !completed && canPlan

  const products = state.products.filter((p) => !p.archived && ['food', 'handmade'].includes(workflowOf(p)))
  const matches = query.trim()
    ? products.filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase()) && !lines.some((line) => line.productId === p.id)).slice(0, 8)
    : []
  const grocery = useMemo(() => (lines.length && !completed ? runGroceryRows(lines, state) : []), [lines, state, completed])
  const shortBy = (line: Item) => {
    try {
      return combinedProductionRequirements([withDefinition({ ...line, output: undefined }, state)], state).shortages.length
    } catch {
      return 0
    }
  }
  const madeValue = (line: Item) => made[line.id] ?? String(line.output === '' || line.output == null ? line.quantity : line.output)
  const madeRows = lines.map((line) => ({
    line,
    name: line.name || state.products.find((p) => p.id === line.productId)?.name || 'Product',
    quantity: completed ? Number(line.actualYield ?? line.output ?? 0) : Number(madeValue(line)) || 0,
  }))

  async function run_(task: () => Promise<unknown>, success = '') {
    if (working.current) return
    working.current = true
    setError('')
    try {
      await task()
      if (success) setMessage(success)
    } catch (failure) {
      setError((failure as Error).message)
    } finally {
      working.current = false
    }
  }

  function save(next: Item[], status = run?.status === 'scheduled' ? 'scheduled' : 'draft', extra: Record<string, unknown> = {}) {
    const names = next.map((line) => line.name || state.products.find((p) => p.id === line.productId)?.name).filter(Boolean)
    return mutate('productionSave', 'batches', {
      ...(run || {}),
      id: runId,
      name: !run || run.name === 'Production run' || run.name === lines.map((line) => line.name).join(', ').slice(0, 200) ? names.join(', ').slice(0, 200) || 'Production run' : run.name,
      date: run?.date,
      status,
      expectedRevision: Number(run?.revision || 0),
      lines: next,
      ...extra,
    })
  }

  function addProduct(product: Item) {
    if (!editable) return
    setQuery('')
    const line = { id: crypto.randomUUID(), name: product.name, productId: product.id, quantity: 1, output: '', waste: 0, laborMinutes: '', wasteReason: '', mapping: lastMapping(product.id, state), usage: {}, materialWaste: {}, note: '', boardStage: 'planned' }
    void run_(async () => {
      await save([...lines, line])
      if (!selectedId) setSelectedId(runId)
    })
  }

  function setQuantity(line: Item, value: string) {
    const quantity = Number(value)
    setQuantities((current) => ({ ...current, [line.id]: value }))
    if (!editable || !Number.isInteger(quantity) || quantity < 1 || quantity === line.quantity) return
    void run_(() => save(lines.map((entry) => (entry.id === line.id ? { ...entry, quantity } : entry))))
  }

  function move(ids: string[], to: KanbanColumn) {
    if (completed || !ids.length) return
    if (to === 'Done') {
      setPreview(true)
      return
    }
    if (!editable) return
    const stage = stageKey[to as OpenStage]
    void run_(() => save(lines.map((line) => (ids.includes(line.id) ? { ...line, boardStage: stage } : line))), `${ids.length === 1 ? 'Card' : 'Cards'} moved to ${to}.`)
  }

  async function saveRun() {
    if (!run) return
    const next = lines.map((line) => ({ ...line, output: Number(madeValue(line)), boardStage: 'made' }))
    await run_(async () => {
      let revision = Number(run.revision || 0)
      if (canPlan) {
        await save(next, 'scheduled')
        revision++
      } else {
        if (run.status !== 'scheduled') throw new Error('An Owner or Manager needs to start this run before it can be saved.')
        await mutate('productionRecordActuals', 'batches', { id: run.id, lines: next, expectedRevision: revision })
        revision++
      }
      await mutate('productionComplete', 'batches', { id: run.id, lines: next, expectedRevision: revision })
      setPreview(false)
      setMade({})
    }, 'Run saved. Finished stock added and ingredients used through the inventory ledger.')
  }

  // Pointer drag works for mouse and touch; "Move to next" covers everything else.
  function startDrag(event: React.PointerEvent, line: Item) {
    if (completed || (!editable && cardColumn(run, line) !== 'Made')) return
    event.currentTarget.setPointerCapture(event.pointerId)
    setDragging({ id: line.id, startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY })
  }
  function trackDrag(event: React.PointerEvent) {
    if (!dragging) return
    setDragging({ ...dragging, x: event.clientX, y: event.clientY })
    const column = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-kanban-column]')
    dropTarget.current = (column?.dataset.kanbanColumn as KanbanColumn) || null
  }
  function endDrag() {
    const line = lines.find((entry) => entry.id === dragging?.id)
    const target = dropTarget.current
    setDragging(null)
    dropTarget.current = null
    if (line && target && target !== cardColumn(run, line)) move([line.id], target)
  }

  const next: Record<KanbanColumn, KanbanColumn | undefined> = { Planned: 'Ingredients', Ingredients: 'Made', Made: 'Done', Done: undefined }
  const shortages = grocery.filter((row) => row.buy > 1e-8)
  const previewRows = useMemo(() => {
    if (!preview) return []
    try {
      return combinedProductionRequirements(lines.map((line) => withDefinition({ ...line, output: Number(madeValue(line)) }, state)), state).requirements
    } catch {
      return []
    }
  }, [preview, lines, state, made])
  const previewShort = previewRows.filter((r) => r.tracked && r.quantity > r.available + 1e-8)

  return (
    <section className="production-kanban" aria-label="Production run board">
      <header className="kanban-header">
        <label className="kanban-run-picker">
          <span>Run</span>
          <select
            value={selectedId}
            onChange={(event) => {
              setSelectedId(event.target.value)
              if (!event.target.value) setNewId(crypto.randomUUID())
              setMade({})
              setQuantities({})
              setMessage('')
              setError('')
            }}
          >
            {run && !runs.some((entry) => entry.id === run.id) && <option value={run.id}>{run.name} · {completed ? 'done' : run.status}</option>}
            {runs.map((entry) => (
              <option key={entry.id} value={entry.id}>{entry.name} · {entry.date}</option>
            ))}
            <option value="">New run</option>
          </select>
        </label>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className="btn secondary" aria-label="More production options"><MoreHorizontal size={16} /> More</button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {run && <DropdownMenuItem onSelect={() => openRecord(completed ? 'batch-detail' : 'production', run)}>Open full run editor</DropdownMenuItem>}
            {more.map((item) => (
              <DropdownMenuItem key={item.label} onSelect={item.action}>{item.label}</DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </header>
      {(message || error) && <p className={error ? 'error-text' : 'kanban-status'} role={error ? 'alert' : 'status'}>{error || message}</p>}
      <div className="kanban-board" onPointerMove={trackDrag} onPointerUp={endDrag} onPointerCancel={() => setDragging(null)}>
        {kanbanColumns.map((column) => {
          const cards = lines.filter((line) => cardColumn(run, line) === column)
          return (
            <section key={column} className="kanban-column" data-kanban-column={column} data-drop={dragging ? 'true' : undefined} aria-label={column}>
              <header>
                <h3>{column} <small>{cards.length}</small></h3>
              </header>
              <div className="kanban-column-body">
                {column === 'Planned' && editable && (
                  <div className="kanban-add">
                    <label>
                      <span className="sr-only">Add product</span>
                      <Search size={15} aria-hidden="true" />
                      <input type="search" placeholder="Add product…" value={query} disabled={busy} onChange={(event) => setQuery(event.target.value)} />
                    </label>
                    {!!matches.length && (
                      <ul className="kanban-matches">
                        {matches.map((product) => (
                          <li key={product.id}><button type="button" disabled={busy} onClick={() => addProduct(product)}>{product.name}</button></li>
                        ))}
                      </ul>
                    )}
                    {query.trim() && !matches.length && <p className="muted">No matching recipe products.</p>}
                  </div>
                )}
                {cards.map((line) => {
                  const product = state.products.find((p) => p.id === line.productId)
                  const short = column === 'Planned' || column === 'Ingredients' ? shortBy(line) : 0
                  const target = next[column]
                  return (
                    <article key={line.id} className="kanban-card" data-dragging={dragging?.id === line.id ? 'true' : undefined} style={dragging?.id === line.id ? { transform: `translate(${dragging.x - dragging.startX}px, ${dragging.y - dragging.startY}px)` } : undefined}>
                      <div className="kanban-card-top">
                        {!completed && <span className="kanban-grip" aria-hidden="true" onPointerDown={(event) => startDrag(event, line)}><GripVertical size={16} /></span>}
                        <strong>{line.name || product?.name}</strong>
                        {!!short && <span className="kanban-badge">Short {short}</span>}
                      </div>
                      {column !== 'Done' && !completed && (() => {
                        const issue = lineSetupIssue(line, state)
                        return issue ? (
                          <p className="kanban-setup">
                            {issue}{' '}
                            {canPlan && run && <button type="button" className="text-button" onClick={() => openRecord('production', run)}>Set up in run editor</button>}
                          </p>
                        ) : null
                      })()}
                      {column === 'Done' ? (
                        <p className="kanban-qty">{madeRows.find((row) => row.line.id === line.id)?.quantity} made</p>
                      ) : column === 'Made' ? (
                        <label className="kanban-qty">
                          <span>Made</span>
                          <input type="number" min="0" step="1" inputMode="numeric" value={madeValue(line)} disabled={!canComplete || busy} onChange={(event) => setMade((current) => ({ ...current, [line.id]: event.target.value }))} />
                          <small>of {line.quantity} planned</small>
                        </label>
                      ) : (
                        <label className="kanban-qty">
                          <span>Quantity</span>
                          <input type="number" min="1" step="1" inputMode="numeric" value={quantities[line.id] ?? String(line.quantity)} disabled={!editable || busy} onChange={(event) => setQuantity(line, event.target.value)} />
                        </label>
                      )}
                      {target && target !== 'Done' && editable && (
                        <button type="button" className="btn secondary kanban-next" disabled={busy} onClick={() => move([line.id], target)}>
                          Move to {target} <ArrowRight size={14} aria-hidden="true" />
                        </button>
                      )}
                    </article>
                  )
                })}
                {column === 'Ingredients' && !!grocery.length && (
                  <div className="kanban-grocery">
                    <table>
                      <caption>Grocery list for this run</caption>
                      <thead><tr><th>Item</th><th>Have</th><th>Need</th><th>Buy</th></tr></thead>
                      <tbody>
                        {grocery.map((row) => (
                          <tr key={row.id} data-buy={row.buy > 1e-8 ? 'true' : undefined}>
                            <td>
                              {row.name} <small className="kanban-unit">({row.unit})</small>
                              {row.buy > 1e-8 && row.kind === 'ingredient' && run && (added[row.id] ? <small>On list</small> : (
                                <button type="button" className="text-button" disabled={busy} onClick={() => void run_(async () => { await addToShoppingList(run.id, [`material:${row.id}`]); setAdded((current) => ({ ...current, [row.id]: true })) }, `${row.name} added to the shopping list.`)}>Add to shopping list</button>
                              ))}
                            </td>
                            <td>{qty(row.have)}</td>
                            <td>{qty(row.need)}</td>
                            <td>{row.buy > 1e-8 ? buyQty(row.buy) : '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {!cards.length && column !== 'Planned' && <p className="muted kanban-empty">{column === 'Done' ? 'Saved runs show here.' : 'Move cards here.'}</p>}
                {!cards.length && column === 'Planned' && !editable && <p className="muted kanban-empty">No products planned.</p>}
              </div>
              <footer>
                {column === 'Planned' && (
                  <button type="button" className="btn" disabled={busy || !editable || !cards.length} onClick={() => move(cards.map((line) => line.id), 'Ingredients')}>Make grocery list</button>
                )}
                {column === 'Ingredients' && (
                  <div className="kanban-actions">
                    <button type="button" className="btn secondary" disabled={!grocery.length} onClick={() => void copy(groceryText(shortages.length ? [...shortages, ...grocery.filter((row) => row.buy <= 1e-8)] : grocery), setMessage)}><ClipboardCopy size={15} /> Copy</button>
                    <button type="button" className="btn secondary" disabled={!grocery.length} onClick={() => printTable(`Grocery list · ${run?.name || 'Production run'}`, ['Item', 'Have', 'Need', 'Buy', 'Unit'], grocery.map((row) => [row.name, qty(row.have), qty(row.need), buyQty(row.buy), row.unit]))}><Printer size={15} /> Print</button>
                  </div>
                )}
                {column === 'Made' && (
                  <button type="button" className="btn" disabled={busy || !run || !lines.length || completed || !canComplete} onClick={() => setPreview(true)}>Save run</button>
                )}
                {column === 'Done' && (
                  <div className="kanban-actions">
                    <button type="button" className="btn secondary" disabled={!completed} onClick={() => void copy(madeText(madeRows), setMessage)}><ClipboardCopy size={15} /> Copy list</button>
                    <button type="button" className="btn" disabled={!completed} onClick={() => printLabels(madeRows.filter((row) => row.quantity > 0).map((row) => ({ productId: row.line.productId, quantity: Math.min(200, row.quantity) })))}><Tag size={15} /> Print labels</button>
                  </div>
                )}
              </footer>
            </section>
          )
        })}
      </div>
      <Dialog open={preview} onOpenChange={(open) => { if (!working.current) setPreview(open) }}>
        <DialogContent className="app-dialog kanban-preview">
          <DialogTitle>Save run</DialogTitle>
          <DialogDescription>Adds the made amounts to finished stock and uses the ingredients below through the inventory ledger. Saved runs can't be edited.</DialogDescription>
          <h4>Products made</h4>
          <ul className="kanban-preview-list">
            {madeRows.map((row) => <li key={row.line.id}><span>{row.name}</span><strong>+{row.quantity}</strong></li>)}
          </ul>
          <h4>Ingredients used</h4>
          <ul className="kanban-preview-list">
            {previewRows.map((r) => {
              const short = r.tracked && r.quantity > r.available + 1e-8
              const item = state.ingredients.find((entry) => entry.id === r.itemId)
              return (
                <li key={r.id} data-short={short ? 'true' : undefined}>
                  <span>{r.name}</span>
                  <span>−{qty(r.quantity)} {r.unit} · on hand {qty(Math.max(0, r.available))}</span>
                  {short && item && <button type="button" className="text-button" onClick={() => { setPreview(false); openRecord('receive', item) }}>Add stock</button>}
                </li>
              )
            })}
          </ul>
          {madeRows.some((row) => row.quantity < 1 || !Number.isInteger(row.quantity)) && <p className="kanban-note">Enter a whole made amount of at least 1 for each product. To leave a product out, remove it in the full run editor (More).</p>}
          {!!previewShort.length && <p className="kanban-note">Stock can't go below zero. Add stock for the short items or lower the made amounts, then save.</p>}
          {error && <p className="error-text" role="alert">{error}</p>}
          <div className="actions">
            <button type="button" className="btn" disabled={busy || !!previewShort.length || madeRows.some((row) => row.quantity < 1 || !Number.isInteger(row.quantity))} onClick={() => void saveRun()}>Confirm and save run</button>
            <button type="button" className="btn secondary" disabled={busy} onClick={() => setPreview(false)}>Back</button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  )
}
