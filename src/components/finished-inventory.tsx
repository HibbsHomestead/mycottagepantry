import { SubmissionForm } from './submission-form'
import { FormErrorNotice } from './form-error-notice'
import { inventoryQuantity } from '@/lib/inventory-quantity'
import { RecordLink, purchaseTransactions } from './linked-purchase-records'
import { useState } from 'react'
import { ovenTimestamp } from '@/lib/oven-dates'
import { receivedDateReview } from '@/lib/received-dates'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from './ui/dialog'
import { money, type Workspace, type Item } from '@/lib/domain'
import { tracksFinishedStock } from '@/lib/product-workflows'
import { PantryPhoto } from './pantry-photo'
import { ClipboardPenLine, PackagePlus, Wrench } from 'lucide-react'
import { CatalogViewToggle } from './catalog-controls'
import { ItemDeleteButton } from './item-deletion'
import {
  InventoryCategory,
  InventoryQuickAction,
  InventoryQuickActions,
  InventoryRecordCard,
  InventoryRecordName,
  openInventoryRecord,
} from './inventory-record-card'
import {
  stockEntrySummary,
  stockUnitLabel,
  suspiciousResaleCounts,
} from '@/lib/resale-stock'
export function FinishedInventory({
  workspace,
  open,
  role,
  search,
}: {
  workspace: Workspace
  open: (kind: string, item?: Item) => void
  role: string
  search: string
}) {
  const [view, setView] = useState<'cards' | 'table'>('cards')
  const items = workspace.products.filter(
    (p) =>
      tracksFinishedStock(p) &&
      p.name.toLowerCase().includes(search.toLowerCase()),
  )
  const canMove = ['Owner', 'Manager', 'Production Staff'].includes(role)
  const suspicious = suspiciousResaleCounts(workspace)
  function stockActions(product: Item) {
    return (
      <InventoryQuickActions>
        {canMove && (product.workflow === 'resale' ? (
          <InventoryQuickAction icon={PackagePlus} label="Receive stock" onClick={() => open('trade-receive', product)} />
        ) : (
          <InventoryQuickAction icon={Wrench} label={product.workflow === 'kit' ? 'Assemble' : 'Produce'} onClick={() => open('batch', product)} />
        ))}
        {canMove && product.workflow !== 'kit' && (
          <InventoryQuickAction icon={ClipboardPenLine} label="Adjust stock" onClick={() => open('trade-adjust', product)} />
        )}
        <ItemDeleteButton table="products" item={product} />
      </InventoryQuickActions>
    )
  }
  const reorder = (product: Item) => Number(product.quantity || 0) <= Number(product.threshold || 0)
  const status = (product: Item) => <span className={`status ${reorder(product) ? 'amber' : 'green'}`}>{reorder(product) ? 'Reorder' : 'In stock'}</span>
  const onHand = (product: Item) => `${inventoryQuantity(product.quantity)} ${product.workflow === 'resale' ? stockUnitLabel(product, Number(product.quantity || 0)) : 'each'}`
  const unitCost = (product: Item) => product.stockCostKnown ? money(product.cost) : 'Awaiting receipt / production'
  const source = (product: Item) => workspace.vendors.find((vendor) => vendor.id === product.supplierId)?.name
  return (
    <>
      <p className="form-hint">
        Finished selling packages from product production, basket assembly, and
        resale receipts. Legacy food runs create no inferred opening balances.
        Prep / portion stock is unavailable here because finished stock is tracked by selling package.
      </p>
      {suspicious.length > 0 && (
        <details className="panel resale-count-review">
          <summary>
            Review {suspicious.length} possible pack-count{' '}
            {suspicious.length === 1 ? 'mistake' : 'mistakes'}
          </summary>
          <p className="form-hint">
            Nothing has been changed. These counts may include pack contents
            multiplied twice. Approve a correction only after checking the
            shelf. Corrections use Adjust stock, which records an inventory
            ledger entry and audit record, and posts the value difference under
            your current adjustment accounting (inventory shrink for a
            decrease). Ask your accountant if the original entry should instead
            be reversed against its opening entry.
          </p>
          <ul>
            {suspicious.map((s) => (
              <li key={s.product.id}>
                <strong>{s.product.name}</strong>: {s.current} on hand.{' '}
                {s.reason} Proposed count: {s.proposed}.
                {canMove && s.product.stockCostKnown && (
                  <>
                    {' '}
                    <button
                      type="button"
                      className="btn secondary"
                      onClick={() =>
                        open('trade-adjust', {
                          ...s.product,
                          proposedAdjustment: s.proposed - s.current,
                          reason: `Owner-approved pack-count correction: ${s.current} → ${s.proposed}`,
                        })
                      }
                    >
                      Review correction
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
      <CatalogViewToggle view={view} onView={setView} label="Finished goods view" />
      {view === 'cards' ? <div className="pantry-card-grid">
        {items.map((p) => (
          <InventoryRecordCard name={p.name} key={p.id} onOpen={() => open('product-detail', p)}>
            <div className="pantry-card-top">
              {status(p)}
              <InventoryCategory category={p.category || p.workflow} />
            </div>
            <div className="pantry-card-photo-button">
              <PantryPhoto
                item={p}
                assets={workspace.graphic_assets || []}
                kind="product"
              />
            </div>
            <div className="pantry-card-main">
              <InventoryRecordName card name={p.name} onOpen={() => open('product-detail', p)} />
              {(p.brand || source(p)) && <p className="muted inventory-record-source" title={p.brand || source(p)}>{p.brand || source(p)}</p>}
              <dl>
                <dt>On hand</dt>
                <dd>{onHand(p)}</dd>
                <dt>Average unit cost</dt>
                <dd>{unitCost(p)}</dd>
                {p.variant && <><dt>Variant</dt><dd>{p.variant}</dd></>}
                {p.sku && <><dt>SKU</dt><dd>{p.sku}</dd></>}
                {p.stockEntry?.quantity > 0 && (
                  <>
                    <dt>
                      {p.stockEntry.choice === 'purchase'
                        ? 'First purchase'
                        : 'Starting stock'}
                    </dt>
                    <dd>{stockEntrySummary(p.stockEntry)}</dd>
                  </>
                )}
                <dt>Reorder threshold</dt>
                <dd>{inventoryQuantity(p.threshold)}</dd>
                {p.workflow === 'resale' && p.purchaseQuantity && (
                  <>
                    <dt>Last purchase</dt>
                    <dd>
                      {p.purchaseQuantity} {p.purchaseUnit} × {p.itemsPerUnit}{' '}
                      {stockUnitLabel(p, Number(p.itemsPerUnit))} ·{' '}
                      {money(p.purchaseCost)}
                    </dd>
                    <dt>Supplier</dt>
                    <dd>
                      {source(p) || 'Not assigned'}
                    </dd>
                  </>
                )}
              </dl>
            </div>
            <footer>{stockActions(p)}</footer>
          </InventoryRecordCard>
        ))}
      </div> : items.length > 0 && (
        <div className="finished-inventory-table table-wrap">
          <table aria-label="Finished goods">
            <thead><tr>{['Item', 'Category', 'On hand', 'Average unit cost', 'Status', 'Actions'].map((column) => <th key={column} scope="col">{column}</th>)}</tr></thead>
            <tbody>
              {items.map((product) => {
                const openDetails = () => open('product-detail', product)
                return <tr className="inventory-record-row" key={product.id} onClick={(event) => openInventoryRecord(event, openDetails)}>
                  <td><InventoryRecordName name={product.name} onOpen={openDetails} /></td>
                  <td><InventoryCategory category={product.category || product.workflow} /></td>
                  <td>{onHand(product)}</td>
                  <td>{unitCost(product)}</td>
                  <td>{status(product)}</td>
                  <td>{stockActions(product)}</td>
                </tr>
              })}
            </tbody>
          </table>
        </div>
      )}
      {!items.length && (
        <div className="calm-empty">
          <h3>No tracked finished goods yet</h3>
          <p>
            Create a handmade or resale product, then complete production or
            receive stock.
          </p>
        </div>
      )}
    </>
  )
}
export function HandmadeProduction({
  workspace,
  open,
  role,
}: {
  workspace: Workspace
  open: (kind: string, item?: Item) => void
  role: string
}) {
  const designs = workspace.recipes.filter((r) => r.workflow === 'handmade')
  const runs = workspace.batches.filter((b) =>
    designs.some((r) => r.id === b.recipeId),
  )
  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Handmade production</h2>
          <p>
            Actual material use, waste and finished stock in one transaction.
          </p>
        </div>
        {['Owner', 'Manager'].includes(role) && (
          <button className="btn" onClick={() => open('trade-run')}>
            Plan handmade run
          </button>
        )}
      </div>
      {runs.map((b) => (
        <div className="batch-row" key={b.id}>
          <div>
            <strong>{b.name}</strong>
            <p>
              {b.date} ·{' '}
              {b.status === 'completed'
                ? `${b.actualYield} good items · ${b.waste || 0} wasted · ${money(b.historicalCost)} locked cost`
                : `${b.yield} planned`}
            </p>
          </div>
          {!['completed', 'canceled'].includes(b.status) &&
            ['Owner', 'Manager', 'Production Staff'].includes(role) && (
              <button
                className="btn secondary"
                onClick={() => open('trade-complete', b)}
              >
                Complete production
              </button>
            )}
          {b.productionVersion && (
            <button
              className="btn secondary"
              onClick={() => open('production', b)}
            >
              View run
            </button>
          )}
          {b.status === 'completed' && !b.productionVersion && (
            <details className="calculation-box">
              <summary>Locked production costs</summary>
              <p>
                Materials {money(b.costSnapshot?.ingredient || 0)} · labor{' '}
                {b.costSnapshot?.laborMinutes} minutes at{' '}
                {money(b.costSnapshot?.laborRate || 0)}/hour · other{' '}
                {money(b.costSnapshot?.overhead || 0)}
              </p>
              <p>Cost per good item: {money(b.costSnapshot?.perItem || 0)}</p>
              {(b.usage || []).map((line: Item) => (
                <p key={line.ingredientId}>
                  {line.name}: {line.used} used + {line.wasted} waste{' '}
                  {line.enteredUnit} · {money(line.cost)}
                </p>
              ))}
              {b.wasteReason && <p>{b.wasteReason}</p>}
            </details>
          )}
        </div>
      ))}
      {!runs.length && (
        <p className="calm-empty">
          Save a design and handmade product, then plan a production run.
        </p>
      )}
    </section>
  )
}

export function PurchaseStockReceipts({
  workspace,
  open,
  role,
  correctDate,
}: {
  workspace: Workspace
  open: (kind: string, item?: Item) => void
  role: string
  correctDate?: (data: Record<string, Item[string]>) => Promise<void>
}) {
  const [record, setRecord] = useState<Item | null>(null)
  const [date, setDate] = useState(''),
    [reason, setReason] = useState(''),
    [approved, setApproved] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const [operationId, setOperationId] = useState('')
  const resale = workspace.products.filter((p) => p.workflow === 'resale')
  const receipts = workspace.ledger
    .filter((l) => l.type === 'purchase_receipt')
    .sort(
      (a, b) =>
        (b.receivedDate || b.date || '').localeCompare(
          a.receivedDate || a.date || '',
        ) ||
        (b.addedAt || b.occurredAt || '').localeCompare(
          a.addedAt || a.occurredAt || '',
        ),
    )
    .slice(0, 20)
  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Inventory purchase receipts</h2>
          <p>
            Shared receipt history for ingredients, craft materials, packaging
            and resale goods. Purchase orders remain planning records; line
            receiving is unavailable.
          </p>
        </div>
      </div>
      {['Owner', 'Manager', 'Production Staff'].includes(role) && (
        <div className="toolbar">
          <button
            className="btn secondary"
            onClick={() => open('receive-picker')}
          >
            Receive input stock
          </button>
          {resale.length > 0 && (
            <label className="field">
              <span>Receive resale stock</span>
              <select
                defaultValue=""
                onChange={(event) => {
                  const product = resale.find(
                    (p) => p.id === event.target.value,
                  )
                  if (product) open('trade-receive', product)
                  event.target.value = ''
                }}
              >
                <option value="">Choose resale product…</option>
                {resale.map((p) => (
                  <option value={p.id} key={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
      {receipts.length > 0 ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Item</th>
                <th>Received</th>
                <th>Acquisition cost</th>
                <th>Received date</th>
                <th>Purchase date</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {receipts.map((l) => (
                <tr key={l.id}>
                  <td>{l.name}</td>
                  <td>
                    {inventoryQuantity(l.quantity)} {l.unit}
                  </td>
                  <td>{money(l.amount)}</td>
                  <td>
                    {l.receivedDate || l.date}
                    {receivedDateReview(l, workspace.settings[0]) && (
                      <small> · Local date needs review</small>
                    )}
                    <button
                      className="text-button"
                      onClick={() => {
                        setRecord(l)
                        setDate(
                          receivedDateReview(l, workspace.settings[0]) ||
                            l.receivedDate ||
                            l.date,
                        )
                        setReason('')
                        setApproved(false)
                        setError('')
                        setOperationId(crypto.randomUUID())
                      }}
                    >
                      Details / review date
                    </button>
                  </td>
                  <td>{l.purchaseDate || 'Not recorded'}</td>
                  <td>
                    {['Owner', 'Manager', 'Read-only Accountant'].includes(
                      role,
                    ) ? (
                      <RecordLink kind="purchase" id={l.id}>
                        View purchase
                      </RecordLink>
                    ) : (
                      'Stock receipt'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="calm-empty">
          Purchase stock receipts appear here after receiving. Uploading a
          receipt alone does not add stock.
        </p>
      )}
      {record && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !busy) setRecord(null)
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Purchase receipt details</DialogTitle>
              <DialogDescription>
                Calendar dates and the original system timestamp are kept
                separately. A date correction adds an audit annotation; stock
                and accounting entries stay intact.
              </DialogDescription>
            </DialogHeader>
            <p>
              <strong>{record.name}</strong>
            </p>
            <p>
              Added at:{' '}
              {ovenTimestamp(
                record.addedAt || record.occurredAt,
                workspace.settings[0],
              )}
            </p>
            <p>
              Received date: {record.receivedDate || record.date} · Purchase
              date: {record.purchaseDate || 'Not recorded'}
            </p>
            {['Owner', 'Manager', 'Read-only Accountant'].includes(role) &&
              (purchaseTransactions(workspace, record).length ? (
                purchaseTransactions(workspace, record).map((t) => (
                  <p key={t.id}>
                    <RecordLink
                      kind="finance"
                      id={t.id}
                      onOpen={() => setRecord(null)}
                    >
                      View in Finance · {t.date} · {money(t.amount)}
                    </RecordLink>
                  </p>
                ))
              ) : (
                <p>No financial entry linked</p>
              ))}
            {record.dateCorrection && (
              <p>
                Original date: {record.originalReceivedDate}. Approved{' '}
                {ovenTimestamp(record.dateCorrection.at, workspace.settings[0])}
                : {record.dateCorrection.reason}
              </p>
            )}
            {receivedDateReview(record, workspace.settings[0]) && (
              <p>
                Proposed received date:{' '}
                {receivedDateReview(record, workspace.settings[0])}, based on
                when this entry was added in the Oven timezone. Confirm the
                physical receiving date; the upload time alone cannot establish
                it.
              </p>
            )}
            {correctDate && ['Owner', 'Manager'].includes(role) && (
              <SubmissionForm
                onSubmit={async (e) => {
                  e.preventDefault()
                  if (busy) return
                  setBusy(true)
                  setError('')
                  try {
                    await correctDate({
                      id: record.id,
                      expectedDate: record.receivedDate || record.date,
                      receivedDate: date,
                      reason,
                      confirmed: approved,
                      operationId,
                    })
                    setRecord(null)
                  } catch (e) {
                    setError(
                      e instanceof Error
                        ? e.message
                        : 'Correction failed. Your entries are preserved.',
                    )
                  } finally {
                    setBusy(false)
                  }
                }}
              >
                <label className="field">
                  <span>Correct received date</span>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </label>
                <label className="field">
                  <span>Correction reason</span>
                  <input
                    required
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </label>
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={approved}
                    onChange={(e) => setApproved(e.target.checked)}
                  />{' '}
                  I approve this received date correction.
                </label>

                <FormErrorNotice message={error} />
                <button className="btn" disabled={busy || !approved}>
                  {busy ? 'Saving…' : 'Approve date correction'}
                </button>
              </SubmissionForm>
            )}
          </DialogContent>
        </Dialog>
      )}
    </section>
  )
}
