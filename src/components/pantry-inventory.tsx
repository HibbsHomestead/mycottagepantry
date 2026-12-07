import { SummaryCards } from './summary-cards'
import { useLabelPrintingAllowed } from '@/lib/label-print-access'
import { ItemDeleteButton } from './item-deletion'
import {
  InventoryCategory,
  InventoryQuickAction,
  InventoryQuickActions,
  InventoryRecordCard,
  InventoryRecordName,
  openInventoryRecord,
} from './inventory-record-card'
import { CatalogSearch, CatalogViewToggle } from './catalog-controls'
import { WorkspaceTabs } from './workspace-tabs'
import { convertStockBalance, inventoryQuantity } from '@/lib/inventory-quantity'
import { SectionCategoryTools } from './section-categories'
import { assignedCategoryId } from '@/lib/section-categories'
import type { CategoryScope } from '@/lib/category-details'
import { barcodeMatches } from '@/lib/barcodes'
import { PantryPhoto } from './pantry-photo'
import { pantryDisplayUnit, precise, stockStatus } from '@/lib/ingredients'
import { useState, useEffect, type ReactNode } from 'react'
import type { InventoryLabelSelection } from './inventory-tools'
import {
  sortIngredients,
  validPantrySort,
  type PantrySort,
} from '@/lib/ingredients'
import {
  Package,
  TriangleAlert,
  Clock3,
  PackagePlus,
  ClipboardPenLine,
  Printer,
  Scissors,
  ArrowRightLeft,
  SlidersHorizontal,
  ArrowRight,
} from 'lucide-react'
import { convert, money, type Item, type Workspace } from '@/lib/domain'
import {
  inventoryReviewReasons,
  type InventoryReviewReason,
} from '@/lib/inventory-review'
import { InventoryReviewBadges } from './inventory-review'
import { isFabric, supportsExpiry } from '@/lib/fabric'
import { stockPrepUnavailable } from '@/lib/stock-prep'
import { productionDeficits } from '@/lib/production-shortages'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from './ui/dropdown-menu'
const stockTone = (status: string) =>
  ['Expired', 'Out of stock', 'Negative stock'].includes(status)
    ? 'pink'
    : ['Low stock', 'Expiring soon'].includes(status)
      ? 'amber'
      : status === 'Not tracked'
        ? 'neutral'
        : 'green'
const tabs = [
  'All items',
  'Ingredients',
  'Packaging',
  'Supplies',
  'Craft materials',
  'Low stock',
  'Needs review',
  'Expiring soon',
]
export function PantryInventory({
  ingredients,
  filter,
  setFilter,
  search,
  setSearch,
  open,
  savedSort,
  onSort,
  assets = [],
  savedView,
  onView,
  typeFilter,
  actions,
  labelSelection,
  workspace,
  onCategorySettings,
  canManageCategories = false,
  canPrepStock = false,
  canReconcile = false,
}: {
  onCategorySettings?: (patch: Partial<Item>) => void
  canManageCategories?: boolean
  canPrepStock?: boolean
  canReconcile?: boolean
  workspace?: Workspace
  actions?: ReactNode
  labelSelection?: InventoryLabelSelection
  typeFilter?: string
  assets?: Item[]
  savedView?: 'cards' | 'table'
  onView?: (view: 'cards' | 'table') => void
  savedSort?: PantrySort
  onSort?: (sort: PantrySort) => void
  ingredients: Item[]
  filter: string
  setFilter: (filter: string) => void
  search: string
  setSearch: (search: string) => void
  open: (kind: string, item?: Item) => void
}) {
  const labelPrinting = useLabelPrintingAllowed()
  function quickActions(item: Item) {
    return (
      <InventoryQuickActions>
        <InventoryQuickAction icon={PackagePlus} label="Receive stock" onClick={() => open('receive', {
          ...item,
          quantity: item.purchaseQuantity || 1,
          unit: item.purchaseUnit || item.unit,
          price: item.packagePrice || 0,
        })} />
        <InventoryQuickAction icon={ClipboardPenLine} label="Adjust / record waste" onClick={() => open('adjust', { ...item, quantity: -1 })} />
        {labelPrinting && <InventoryQuickAction icon={Printer} label="Print shelf/bin label" onClick={() => open('shelf-label', item)} />}
        {canPrepStock && <InventoryQuickAction icon={Scissors} label="Prep / portion stock" unavailable={stockPrepUnavailable(item, workspace?.lots)} onClick={() => open('stock-prep', item)} />}
        {isFabric(item) && item.fabricTracking === 'length' && (
          <InventoryQuickAction icon={ArrowRightLeft} label="Transfer usable remnant" onClick={() => open('fabric-remnant', item)} />
        )}
        <ItemDeleteButton table="ingredients" item={item} />
      </InventoryQuickActions>
    )
  }
  const [categoryFilter, setCategoryFilter] = useState('all')
  const categoryScope: CategoryScope =
    typeFilter === 'packaging' || filter === 'Packaging'
      ? 'packaging'
      : typeFilter === 'material' || filter === 'Craft materials'
        ? 'handmade-materials'
        : 'food-ingredients'
  useEffect(() => setCategoryFilter('all'), [categoryScope])
  const [view, setView] = useState<'cards' | 'table'>(
    savedView === 'table' ? 'table' : 'cards',
  )
  useEffect(() => {
    if (savedView) setView(savedView)
  }, [savedView])
  const [sort, setSort] = useState<PantrySort>(validPantrySort(savedSort))
  useEffect(() => {
    if (savedSort) setSort(validPantrySort(savedSort))
  }, [savedSort?.key, savedSort?.direction])
  function chooseSort(next: PantrySort) {
    setSort(next)
    onSort?.(next)
  }
  const columns = [
    ['name', 'Item'],
    ['category', 'Category'],
    ['quantity', 'On hand'],
    ['currentCost', 'Current unit cost'],
    ['value', 'Inventory value'],
    ['status', 'Status'],
    ['threshold', 'Reorder point'],
    ['vendor', 'Preferred vendor'],
  ] as const
  const today = new Date().toISOString().slice(0, 10),
    next = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  const reviewReasons = new Map(
    ingredients.map((item) => [
      item.id,
      inventoryReviewReasons(item, workspace),
    ]),
  )
  const needsReview = ingredients.filter(
    (item) => reviewReasons.get(item.id)!.length > 0,
  )
  function openReview(item: Item, reason: InventoryReviewReason) {
    if (isFabric(item) && reason !== 'import') open('ingredient-edit', item)
    else open('ingredient-detail', { ...item, reviewSetup: reason })
  }
  const low = ingredients.filter(
      (i) => i.trackInventory !== false && i.quantity <= i.threshold,
    ),
    expiring = ingredients.filter(
      (i) =>
        supportsExpiry(i) &&
        i.expires &&
        i.expires >= today &&
        i.expires <= next,
    )
  let exactBarcodeItems = new Set<string>()
  if (search.trim()) {
    try {
      exactBarcodeItems = new Set(
        barcodeMatches(ingredients, search).map((m) => m.item.id),
      )
    } catch {
      /* Ordinary search remains available for any text. */
    }
  }
  const filtered = ingredients
    .filter(
      (i) =>
        [
          i.name,
          i.brand,
          i.category,
          i.vendor,
          i.barcode,
          i.sku,
          i.color,
          i.pattern,
          i.collection,
          i.pieceId,
          i.storageLocation,
          ...(i.purchaseOffers || []).map((o: any) => o.barcode),
        ].some((v) =>
          String(v || '')
            .toLowerCase()
            .includes(search.toLowerCase()),
        ) || exactBarcodeItems.has(i.id),
    )
    .filter((i) =>
      filter === 'Low stock'
        ? low.includes(i)
        : filter === 'Needs review'
          ? needsReview.includes(i)
          : filter === 'Expiring soon'
            ? expiring.includes(i)
            : filter === 'Expired'
              ? supportsExpiry(i) && i.expires && i.expires < today
              : filter === 'Craft materials'
                ? i.usedAs === 'material'
                : filter === 'Ingredients'
                  ? i.usedAs === 'ingredient'
                  : filter === 'Packaging'
                    ? i.usedAs === 'packaging'
                    : filter === 'Supplies'
                      ? i.usedAs === 'supply'
                      : true,
    )
  const rows = sortIngredients(
    filtered.filter(
      (i) =>
        !workspace ||
        categoryFilter === 'all' ||
        (categoryFilter === 'uncategorized'
          ? !assignedCategoryId(i, workspace, categoryScope)
          : assignedCategoryId(i, workspace, categoryScope) === categoryFilter),
    ),
    sort,
  )
  function selectionCheckbox(i: Item) {
    if (!labelSelection?.active) return null
    return (
      <label className="inventory-item-selection">
        <input
          type="checkbox"
          checked={labelSelection.selected.includes(i.id)}
          onChange={(e) => labelSelection.onChange(i.id, e.target.checked)}
        />
        <span className="sr-only">Select {i.name} for shelf/bin labels</span>
      </label>
    )
  }
  const deficits = workspace ? productionDeficits(workspace) : []
  return (
    <div className="pantry-v2">
      {!!deficits.length && <details className="calculation-box">
        <summary>Negative stock to reconcile · {deficits.length}</summary>
        <p>Review these balances and record actual receipts or verified inventory corrections.</p>
        <ul>{deficits.map(({ item, run, date }) => <li key={item.id}>
          <p><strong>{item.name}</strong>: {inventoryQuantity(item.quantity)} {item.unit}{run ? ` · ${run.name}` : ''}{date ? ` · ${date}` : ''}</p>
          {canReconcile && <div className="production-shortage-actions"><button type="button" className="btn production-resolve-button" onClick={() => open('receive', { ...item, quantity: -item.quantity, price: '', reason: run ? `Added for run ${run.name}` : 'Reconcile negative stock' })}>Add receipt</button><button type="button" className="btn secondary production-resolve-button" onClick={() => open('adjust', item)}>Adjust stock</button></div>}
        </li>)}</ul>
      </details>}
      <WorkspaceTabs label="Pantry views"
        value={filter === typeFilter ? 'All items' : filter}
        onChange={(value) => setFilter(value === 'All items' && typeFilter ? typeFilter : value)}
        tabs={(typeFilter === undefined
            ? tabs
            : ['All items', 'Low stock', 'Needs review', 'Expiring soon']
          ).map((value) => ({ value, label: value, count: value === 'Needs review' ? needsReview.length : value === 'Low stock' && low.length ? low.length : undefined }))}>
      <div className="toolbar catalog-toolbar">
        <CatalogViewToggle
          label="Pantry display"
          view={view}
          onView={(next) => {
            setView(next)
            onView?.(next)
          }}
        />
        <CatalogSearch label="Search pantry"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search your pantry…"
        />
        <div className="inventory-order-controls">
          {workspace && onCategorySettings && (
            <SectionCategoryTools
              workspace={workspace}
              scope={categoryScope}
              canManage={canManageCategories}
              onSettings={onCategorySettings}
              compact
              value={categoryFilter}
              onFilter={setCategoryFilter}
            />
          )}
          <label className="pantry-sort">
            <select
              aria-label="Sort by"
              value={sort.key}
              onChange={(e) =>
                chooseSort({
                  ...sort,
                  key: e.target.value as PantrySort['key'],
                })
              }
            >
              {columns.map(([key, label]) => (
                <option key={key} value={key}>
                  {key === 'name' ? 'Name' : label}
                </option>
              ))}
            </select>
          </label>
          <button
            className="btn secondary"
            aria-label="Reverse sort direction"
            onClick={() =>
              chooseSort({
                ...sort,
                direction: sort.direction === 'asc' ? 'desc' : 'asc',
              })
            }
          >
            {sort.direction === 'asc' ? '↑ Ascending' : '↓ Descending'}
          </button>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="btn secondary">
              <SlidersHorizontal size={17} />
              Filter
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="workspace-menu">
            {[...tabs, 'Expired'].map((t) => (
              <DropdownMenuItem key={t} onSelect={() => setFilter(t)}>
                {t}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        {actions}
        <span className="muted item-count">{rows.length} items</span>
      </div>
      {labelSelection?.active && (
        <div
          className="inventory-label-selection"
          role="group"
          aria-label="Shelf/bin label selection"
        >
          <span role="status">
            {labelSelection.selected.length} selected for labels
          </span>
          <button
            className="btn secondary"
            disabled={!rows.length}
            onClick={() => labelSelection.onSelectAll(rows.map((i) => i.id))}
          >
            Select all filtered items
          </button>
          <button
            className="btn secondary"
            disabled={!labelSelection.selected.length}
            onClick={labelSelection.onClear}
          >
            Clear selection
          </button>
          <button
            className="btn secondary"
            disabled={!labelSelection.selected.length}
            onClick={labelSelection.onPrint}
          >
            Print selected labels
          </button>
          <button className="btn secondary" onClick={labelSelection.onDone}>
            Done
          </button>
        </div>
      )}
      <p className="muted table-note">
        Quantity, cost and reorder sorts group weight, volume, length and count;
        compatible units normalize to g, ml or each. Missing values appear last.
      </p>
      {view === 'cards' ? (
        <div className="pantry-card-grid" aria-label="Pantry cards">
          {rows.map((i) => {
            const { unit, warning } = pantryDisplayUnit(i)
            const converted = (n: number) =>
              inventoryQuantity(convertStockBalance(n, i.unit, unit, i.conversions))
            const cost =
              convert(1, unit, i.unit, i.conversions) *
              (i.currentCost ?? i.cost)
            const status = stockStatus(i)
            return (
              <InventoryRecordCard key={i.id} name={i.name} onOpen={() => open('ingredient-detail', i)}>
                <div className="pantry-card-top">
                  {selectionCheckbox(i)}
                  <span className={`status ${stockTone(status)}`}>
                    {status}
                  </span>
                  <InventoryCategory category={i.category} />
                </div>
                <div className="pantry-card-photo-button">
                  <PantryPhoto
                    item={i}
                    assets={assets}
                    presentation="ingredient-card"
                  />
                </div>
                <div className="pantry-card-main">
                  <InventoryRecordName card name={i.name} onOpen={() => open('ingredient-detail', i)} />
                  {(i.brand || i.vendor) && <p className="muted inventory-record-source" title={i.brand || i.vendor}>{i.brand || i.vendor}</p>}
                  <InventoryReviewBadges
                    reasons={reviewReasons.get(i.id)!}
                    onSetup={(reason) => openReview(i, reason)}
                  />
                  {warning && <p className="warning-text">{warning}</p>}
                  <dl>
                    <dt>On hand</dt>
                    <dd>
                      {converted(i.quantity)} {unit}{Number(i.quantity) < 0 && <strong className="warning-text"> · Negative stock</strong>}
                    </dd>
                    <dt>Cost per {unit}</dt>
                    <dd>
                      {i.needsCostSetup
                        ? 'Needs cost details'
                        : '$' + precise(cost)}
                    </dd>
                    <dt>Inventory value</dt>
                    <dd>{money(i.quantity * i.cost)}</dd>
                    <dt>Reorder at</dt>
                    <dd>
                      {i.threshold == null
                        ? 'Not set'
                        : `${converted(i.threshold)} ${unit}`}
                    </dd>
                  </dl>
                  {isFabric(i) && (
                    <div className="fabric-card-details">
                      <p>
                        <strong>Width:</strong> {i.fabricWidth} {i.widthUnit}
                      </p>
                      <p>
                        {[i.color, i.pattern, i.collection]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                      <p>
                        {i.fabricTracking === 'precut'
                          ? 'Counted precuts / bundles'
                          : i.pieceMode === 'separate'
                            ? `Separate piece: ${i.pieceId}`
                            : 'Total length · continuity unknown'}
                      </p>
                      {i.storageLocation && (
                        <p>Location: {i.storageLocation}</p>
                      )}
                    </div>
                  )}
                  {i.brand && i.vendor && (
                    <p className="muted">Preferred vendor: {i.vendor}</p>
                  )}
                </div>
                <footer>{quickActions(i)}</footer>
              </InventoryRecordCard>
            )
          })}
          {!rows.length && (
            <div className="calm-empty">
              <h3>
                {filter === 'Needs review' && !needsReview.length
                  ? 'No items need review.'
                  : 'No items match this view.'}
              </h3>
              {filter !== 'Needs review' || needsReview.length > 0 ? (
                <>
                  <p>Try another filter, or add a pantry item.</p>
                  <button
                    className="btn secondary"
                    onClick={() =>
                      open(
                        filter === 'Packaging'
                          ? 'packaging'
                          : filter === 'Craft materials'
                            ? 'trade-material'
                            : 'ingredient',
                      )
                    }
                  >
                    Add Item
                  </button>
                </>
              ) : null}
            </div>
          )}
        </div>
      ) : (
        <section className="panel pantry-table">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Photo</th>
                  {columns.map(([key, label]) => (
                    <th
                      key={key}
                      aria-sort={
                        sort.key === key
                          ? sort.direction === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : 'none'
                      }
                    >
                      <button
                        className="sort-heading"
                        onClick={() =>
                          chooseSort({
                            key,
                            direction:
                              sort.key === key && sort.direction === 'asc'
                                ? 'desc'
                                : 'asc',
                          })
                        }
                      >
                        {label}{' '}
                        <span aria-hidden="true">
                          {sort.key === key
                            ? sort.direction === 'asc'
                              ? '↑'
                              : '↓'
                            : '↕'}
                        </span>
                      </button>
                    </th>
                  ))}
                  <th>
                    <span className="sr-only">Item actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((i) => {
                  const { unit, warning } = pantryDisplayUnit(i)
                  const quantity = convertStockBalance(
                      i.quantity,
                      i.unit,
                      unit,
                      i.conversions,
                    ),
                    threshold =
                      i.threshold == null
                        ? null
                        : convert(i.threshold, i.unit, unit, i.conversions),
                    cost =
                      convert(1, unit, i.unit, i.conversions) *
                      (i.currentCost ?? i.cost)
                  const status = stockStatus(i),
                    tone = stockTone(status)
                  return (
                    <tr className="inventory-record-row" key={i.id} onClick={(event) => openInventoryRecord(event, () => open('ingredient-detail', i))}>
                      <td>
                        <PantryPhoto item={i} assets={assets} className="table-thumbnail" />
                      </td>
                      <td data-label="Item">
                        <div className="inventory-item-heading">
                          {selectionCheckbox(i)}
                          <InventoryRecordName name={i.name} onOpen={() => open('ingredient-detail', i)} />
                        </div>
                        {warning && <p className="warning-text">{warning}</p>}
                        <InventoryReviewBadges
                          reasons={reviewReasons.get(i.id)!}
                          onSetup={(reason) => openReview(i, reason)}
                        />
                      </td>
                      <td data-label="Category"><InventoryCategory category={i.category} />{!i.category && '—'}</td>
                      <td data-label="On hand">
                        <strong>{inventoryQuantity(quantity)}</strong>{' '}
                        <span className="muted">{unit}</span>
                      </td>
                      <td data-label="Unit cost">
                        {i.needsCostSetup
                          ? 'Needs cost details'
                          : '$' + precise(cost)}{' '}
                        <small>/ {unit}</small>
                      </td>
                      <td data-label="Inventory value">
                        {money(i.quantity * i.cost)}
                      </td>
                      <td data-label="Status">
                        <span className={`status ${tone}`}>
                          {tone === 'amber' || tone === 'pink' ? (
                            <TriangleAlert size={13} />
                          ) : null}
                          {status}
                        </span>
                      </td>
                      <td data-label="Reorder point">
                        {threshold == null
                          ? 'Not set'
                          : `${inventoryQuantity(threshold)} ${unit}`}
                      </td>
                      <td data-label="Preferred vendor">{i.vendor || '—'}</td>
                      <td data-label="Actions">{quickActions(i)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {!rows.length && (
            <div className="calm-empty">
              <Package size={30} />
              <h3>
                {filter === 'Needs review' && !needsReview.length
                  ? 'No items need review.'
                  : 'No items match this view.'}
              </h3>
              {filter !== 'Needs review' || needsReview.length > 0 ? (
                <>
                  <p>Try another filter, or add a pantry item.</p>
                  <button
                    className="btn secondary"
                    onClick={() =>
                      open(
                        filter === 'Packaging'
                          ? 'packaging'
                          : filter === 'Craft materials'
                            ? 'trade-material'
                            : 'ingredient',
                      )
                    }
                  >
                    Add Item <ArrowRight size={16} />
                  </button>
                </>
              ) : null}
            </div>
          )}
        </section>
      )}
      </WorkspaceTabs>
    </div>
  )
}

export function PantrySummary({ ingredients }: { ingredients: Item[] }) {
  const today = new Date().toISOString().slice(0, 10)
  const next = new Date(new Date(today).getTime() + 7 * 86400000)
    .toISOString()
    .slice(0, 10)
  const low = ingredients.filter(
    (i) => i.trackInventory !== false && i.quantity <= i.threshold,
  )
  const expiring = ingredients.filter(
    (i) =>
      supportsExpiry(i) && i.expires && i.expires >= today && i.expires <= next,
  )
  return (
    <SummaryCards
      cards={[
        {
          label: 'Pantry value',
          value: money(
            ingredients.reduce((s, i) => s + i.quantity * i.cost, 0),
          ),
          icon: <Package size={21} />,
        },
        {
          label: 'Low stock',
          value: `${low.length} items`,
          icon: <TriangleAlert size={21} />,
        },
        {
          label: 'Expiring soon',
          value: `${expiring.length} items`,
          icon: <Clock3 size={21} />,
        },
      ]}
    />
  )
}
