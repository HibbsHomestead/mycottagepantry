import { inventoryQuantity } from '@/lib/inventory-quantity'
import {
  ArrowRight,
  Package,
  TriangleAlert,
  CookingPot,
  Boxes,
  ArrowDownLeft,
  CalendarDays,
  ChartNoAxesCombined,
  CircleCheck,
  CircleAlert,
  CircleDollarSign,
  ShieldAlert,
} from 'lucide-react'
import { convert, money, unitLabel, type Workspace, type Item } from '@/lib/domain'
import { dashboardData, knownNumber } from '@/lib/dashboard'
import { activeProduction, productionOrderInvoices } from '@/lib/production-destinations'
import { ovenToday, ovenTimezone } from '@/lib/oven-dates'
import { resolveLabelData } from '@/lib/label-studio'
import { useEffect, useState, type ReactNode } from 'react'
import { PantryPhoto } from './pantry-photo'
import { MonthlyFinanceCard } from './monthly-finance-card'
import './workspace-dashboard.css'
type Props = {
  workspace: Workspace
  financialReady?: boolean
  canWrite?: boolean
  today?: string
  firstName?: string
  businessName?: string
  onNewEvent?: () => void
  go: (page: string, sub?: string) => void
  open: (kind: string, item?: Item) => void
}
const quantity = (value: number) => inventoryQuantity(value, new Intl.NumberFormat().resolvedOptions().locale)
export function dashboardSetupIssues(workspace: Workspace) {
  return [
    ...workspace.ingredients.filter((item) => !item.archived && item.needsCostSetup).map((item) => ({ key: `cost:${item.id}`, type: 'cost' as const, item, kind: 'ingredient-detail', name: item.name, detail: 'Inventory cost needs setup' })),
    ...workspace.recipes.filter((recipe) => !recipe.archived && (recipe.lines || []).some((line: Item) => {
      const item = workspace.ingredients.find((ingredient) => ingredient.id === line.ingredientId)
      if (!item || !line.unit || !item.unit || !knownNumber(Number(line.quantity)) || line.unit === item.unit) return false
      try { convert(Number(line.quantity), line.unit, item.unit, item.conversions); return false } catch { return true }
    })).map((item) => ({ key: `conversion:${item.id}`, type: 'conversion' as const, item, kind: 'recipe-detail', name: item.name, detail: 'Review recipe unit conversions' })),
    ...workspace.products.filter((item) => !item.archived && ['food', 'kit'].includes(item.workflow) && ['changed', 'unconfirmed'].includes(resolveLabelData(workspace, { kind: 'product', id: item.id }).allergenReview?.status || '')).map((item) => ({ key: `allergen:${item.id}`, type: 'allergen' as const, item, kind: 'product-detail', name: item.name, detail: 'Allergen review needs confirmation' })),
  ]
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`
const attentionGroups = [
  ['allergen', 'product needs allergen review', 'products need allergen review'],
  ['cost', 'ingredient needs cost setup', 'ingredients need cost setup'],
  ['conversion', 'recipe needs unit conversion review', 'recipes need unit conversion review'],
] as const
const validDay = (day: unknown): day is string => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)
const shortDay = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })

export function nextPlannedRun(workspace: Workspace, today: string) {
  return workspace.batches
    .filter((batch) => activeProduction(batch) && !['completed', 'done'].includes(String(batch.status)) && validDay(batch.date) && batch.date >= today)
    .sort((first, second) => first.date.localeCompare(second.date))[0]
}

function DashboardQueue({ title, range, rows, empty, action, onAction, emptyAction, className = '', showCount = false }: {
  title: string
  range: string
  rows: { key: string; name: string; detail: ReactNode; badge?: ReactNode; thumbnail?: ReactNode }[]
  empty: string
  action: string
  onAction: () => void
  emptyAction?: { label: string; run: () => void }
  className?: string
  showCount?: boolean
}) {
  const link = rows.length || !emptyAction ? { label: action, run: onAction } : emptyAction
  const linkButton = <button type="button" className="text-button dashboard-queue-link" onClick={link.run}>{link.label} <ArrowRight size={16} aria-hidden="true" /></button>
  const shown = Math.min(rows.length, 4)
  return <section className={`panel dashboard-queue ${className}`.trim()} aria-label={title}>
    <div className="dashboard-queue-heading"><h2>{title}</h2>{showCount && rows.length ? <p className="dashboard-queue-count">Showing {shown} of {rows.length}</p> : <p>{range}</p>}</div>
    {rows.length ? <>
      <ul>{rows.slice(0, 4).map((row) => <li key={row.key}>{row.thumbnail}<div><strong>{row.name}</strong><span>{row.detail}</span></div>{row.badge}</li>)}</ul>
      {linkButton}
    </> : <div className="dashboard-queue-empty"><p>{empty}</p>{linkButton}</div>}
  </section>
}

function DashboardWelcome({ firstName, businessName, today, timeZone, summary, children }: {
  firstName?: string
  businessName?: string
  today: string
  timeZone: string
  summary: string
  children: ReactNode
}) {
  const [now, setNow] = useState<Date>()
  useEffect(() => {
    setNow(new Date())
    const timer = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const day = now ? ovenToday({ timezone: timeZone }, now) : today
  const date = new Date(`${day}T12:00:00Z`)
  const hour = now && Number(new Intl.DateTimeFormat('en', {
    timeZone, hour: 'numeric', hourCycle: 'h23',
  }).format(now))
  const greeting = hour === undefined ? 'Welcome back' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'

  return (
    <header className="panel page-heading dashboard-photo-banner">
      <img src="/assets/dashboard/bread.webp" alt="" width={1120} height={455} decoding="async" />
      <div className="dashboard-photo-caption">
        <h1 aria-label="Dashboard">{greeting}{firstName && `, ${firstName}`}</h1>
        <p className="dashboard-photo-business">
          {businessName && `${businessName} · `}
          <time dateTime={day}>{date.toLocaleDateString(undefined, {
            weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC',
          })}</time>
        </p>
        <p className="dashboard-welcome-summary">{summary}</p>
      </div>
      {children}
    </header>
  )
}

export function WorkspaceDashboard({
  workspace: w,
  go,
  open,
  financialReady = true,
  canWrite = false,
  today = ovenToday(w.settings[0]),
  onNewEvent,
  firstName,
  businessName = w.settings[0]?.name,
}: Props) {
  const d = dashboardData(w),
    max = Math.max(1, ...d.trend.map(([, value]) => value)),
    materialCount = w.ingredients.filter((i) => i.usedAs === 'material').length,
    finishedCount = w.products.filter((p) =>
      ['handmade', 'resale'].includes(p.workflow),
    ).length
  const lastDay = new Date(`${today}T12:00:00Z`)
  lastDay.setUTCDate(lastDay.getUTCDate() + 6)
  const through = lastDay.toISOString().slice(0, 10)
  const inWindow = (day: unknown): day is string => typeof day === 'string' && day >= today && day <= through
  const upcoming = [
    ...(w.events || []).filter((event) => !['canceled', 'cancelled'].includes(String(event.status).toLowerCase()) && event.startDate <= through && (event.endDate || event.startDate) >= today)
      .map((event) => ({ key: `event:${event.id}`, name: event.name, date: event.startDate, detail: `${event.startDate} · ${event.type || 'Event'}` })),
    ...(financialReady ? productionOrderInvoices(w) : []).filter((order) => inWindow(order.dueDate) && order.status === 'posted' && Number(order.amount) > Number(order.paid || 0))
      .map((order) => ({ key: `order:${order.id}`, name: order.name, date: order.dueDate, detail: `${order.dueDate} · Order due` })),
  ].sort((first, second) => first.date.localeCompare(second.date))
  const production = w.batches.filter((batch) => activeProduction(batch) && !['completed', 'done'].includes(String(batch.status)) && inWindow(batch.date)).sort((first, second) => first.date.localeCompare(second.date))
  const recent = financialReady ? w.sales.filter((sale) => sale.date?.startsWith(today.slice(0, 7)) && sale.date <= today).sort((first, second) => second.date.localeCompare(first.date)) : []
  const attention = dashboardSetupIssues(w)
  const attentionCounts = attentionGroups.map(([type, one, many]) => ({ type, count: attention.filter((issue) => issue.type === type).length, one, many }))
    .filter((group) => group.count).map((group) => ({ type: group.type, count: group.count, label: plural(group.count, group.one, group.many) }))
  const allergenCount = attention.filter((issue) => issue.type === 'allergen').length
  const lowRows = [...d.low, ...d.packagingLow]
  const nextRun = nextPlannedRun(w, today)
  const weekOpen = !upcoming.some((row) => row.key.startsWith('event:'))
    && !production.length
    && !(financialReady && w.sales.some((sale) => inWindow(sale.date)))
  const salesTotal = recent.reduce((sum, sale) => sum + (knownNumber(sale.amount) ? sale.amount : 0), 0)
  const todayStats = [
    { label: 'Low stock', value: String(lowRows.length), note: 'At or below reorder point', tone: 'warn', icon: TriangleAlert, run: () => go('Pantry', 'Low stock') },
    { label: 'Next production run', value: nextRun ? nextRun.name || 'Production run' : 'None', note: nextRun ? shortDay(nextRun.date) : 'Nothing planned yet', tone: 'brand', icon: CalendarDays, run: () => go('Production') },
    { label: 'Sales this month', value: financialReady ? money(salesTotal) : '—', note: financialReady ? plural(recent.length, 'sale recorded', 'sales recorded') : 'Loading private records…', tone: 'ok', icon: CircleDollarSign, run: () => go('Sales') },
    { label: 'Allergen review', value: String(allergenCount), note: 'Products need review', tone: 'warn', icon: ShieldAlert, run: () => open('allergen-review') },
  ] as const
  const stockMessage = lowRows.length
    ? plural(lowRows.length, 'item is low on stock', 'items are low on stock')
    : ''
  const productionMessage = nextRun ? '' : 'nothing is planned for production yet'
  const attentionMessage = attentionCounts.length
    ? plural(attention.length, 'setup issue needs attention', 'setup issues need attention')
    : ''
  const summaryParts = [stockMessage, productionMessage, attentionMessage].filter(Boolean)
  const summaryText = new Intl.ListFormat(undefined, { style: 'long' }).format(summaryParts)
  const summary = summaryText
    ? `${summaryText.charAt(0).toUpperCase()}${summaryText.slice(1)}.`
    : 'Everything looks good today.'
  return (
    <div className="dashboard-preview">
      <DashboardWelcome
        firstName={firstName}
        businessName={businessName}
        today={today}
        timeZone={ovenTimezone(w.settings[0])}
        summary={summary}
      >
        <section className="dashboard-today" aria-labelledby="dashboard-today-title">
          <h2 id="dashboard-today-title" className="sr-only">Today</h2>
          <div className="dashboard-today-stats">
            {todayStats.map(({ label, value, note, tone, icon: Icon, run }) => <button type="button" key={label} className={`dashboard-today-stat tone-${tone}`} onClick={run}>
              <span className="dashboard-today-icon" aria-hidden="true"><Icon size={18} /></span>
              <span className="dashboard-today-copy"><small>{label}</small><strong>{value}</strong><span>{note}</span></span>
            </button>)}
          </div>
        </section>
      </DashboardWelcome>
      <div className={`dashboard-queues${weekOpen ? ' dashboard-has-open-week' : ''}`}>
        <section className="panel dashboard-queue dashboard-make-next" aria-labelledby="dashboard-make-next-title">
          <div className="dashboard-card-intro">
            <span className="dashboard-icon" aria-hidden="true"><CookingPot size={22} /></span>
            <div className="dashboard-queue-heading">
              <h2 id="dashboard-make-next-title">Make next</h2>
              {nextRun
                ? <p className="dashboard-make-next-run"><strong>{nextRun.name || 'Production run'}</strong><small>{shortDay(nextRun.date)} · {String(nextRun.status || 'planned').replaceAll('_', ' ')}</small></p>
                : <p>No upcoming run is planned.</p>}
            </div>
          </div>
          {nextRun
            ? <button type="button" className="text-button dashboard-queue-link" onClick={() => go('Production')}>Open run <ArrowRight size={16} aria-hidden="true" /></button>
            : canWrite
              ? <button type="button" className="btn primary" onClick={() => open('batch')}>Plan a run</button>
              : <button type="button" className="text-button dashboard-queue-link" onClick={() => go('Production')}>Open production <ArrowRight size={16} aria-hidden="true" /></button>}
        </section>
        <DashboardQueue title="Low stock" range="Current stock · saved reorder points" rows={lowRows.map((item) => ({ key: item.id, name: item.name, thumbnail: <PantryPhoto item={item} assets={w.graphic_assets} className="table-thumbnail" />, badge: <span className="status amber">Low</span>, detail: `${quantity(item.quantity)} ${unitLabel(item.unit)} on hand · reorder at ${quantity(item.threshold)}` }))} empty={d.unconfigured || d.packagingUnconfigured ? 'No low stock identified. Some items still need reorder points.' : 'No tracked items are at or below their reorder point.'} action="Review stock" className="dashboard-low-stock" showCount onAction={() => go('Pantry', 'Low stock')} />
        {weekOpen && <section className="panel dashboard-queue dashboard-week-open" aria-labelledby="dashboard-week-open-title">
          <div className="dashboard-card-intro"><span className="dashboard-icon" aria-hidden="true"><CalendarDays size={22} /></span><div className="dashboard-queue-heading"><h2 id="dashboard-week-open-title">This week is open</h2><p>No events, production or sales scheduled in the next 7 days.</p></div></div>
          <div className="dashboard-week-actions">
            {canWrite && onNewEvent ? <button type="button" className="btn primary" onClick={onNewEvent}>Add an event</button> : <button type="button" className="btn secondary" onClick={() => go('Events')}><CalendarDays size={17} aria-hidden="true" /> View events</button>}
            {canWrite && financialReady ? <button type="button" className="btn secondary" onClick={() => open('sale')}>Record a sale</button> : <button type="button" className="btn secondary" onClick={() => go('Sales')}><ChartNoAxesCombined size={17} aria-hidden="true" /> View sales</button>}
          </div>
          {!financialReady && <p className="dashboard-caption">Recorded sales are not available yet.</p>}
        </section>}
        <section className="panel dashboard-queue dashboard-attention" aria-labelledby="dashboard-attention-title">
          <div className="dashboard-card-intro"><span className="dashboard-icon" aria-hidden="true"><CircleAlert size={22} /></span><div className="dashboard-queue-heading"><h2 id="dashboard-attention-title">Needs attention</h2>
          {attentionCounts.length ? <ul>{attentionCounts.map(({ type, label }) => <li key={type} className="dashboard-attention-group"><span className="status amber"><TriangleAlert size={12} aria-hidden="true" /></span><strong>{label}</strong></li>)}</ul>
            : <p className="dashboard-ok-line"><span className="status green"><CircleCheck size={12} aria-hidden="true" /> OK</span> No setup issues found in the records checked here.</p>}
          </div></div>
          <button type="button" className="text-button dashboard-queue-link" onClick={() => open('notifications')}>Review all <ArrowRight size={16} aria-hidden="true" /></button>
        </section>

        <section className="panel dashboard-overview-card" aria-labelledby="dashboard-inventory-title">
          <h2 id="dashboard-inventory-title">Inventory</h2>
          <a className="btn secondary" href="#Inventory/Counts">Set up opening inventory / resume physical count</a>
          <section
            className="dashboard-metrics"
            aria-label="Inventory and production overview"
            aria-busy={!financialReady}
          >
            {[
              {
                label: 'Ingredient inventory value',
                value: d.inventoryValue === null ? '—' : money(d.inventoryValue),
                note:
                  d.inventoryValue === null
                    ? 'Unavailable · quantity or cost needs review'
                    : `${d.ingredients.length} tracked ingredients`,
                definition:
                  'Sum of on-hand quantity × saved unit cost for tracked ingredients. Packaging and supplies are separate.',
                icon: Package,
                action: () => go('Pantry', 'Ingredients'),
              },
              {
                label: 'Low-stock ingredients',
                value: String(d.low.length),
                note: d.unconfigured
                  ? `${d.unconfigured} items need a quantity or reorder point`
                  : 'At or below the saved reorder point',
                definition:
                  'Count of tracked ingredients with known quantity and threshold, where quantity ≤ threshold. Unconfigured items are excluded and identified.',
                icon: TriangleAlert,
                action: () => go('Pantry', 'Low stock'),
              },
              {
                label: 'Packaging to reorder',
                value: String(d.packagingLow.length),
                note: d.packagingUnconfigured
                  ? `${d.packagingUnconfigured} items need a reorder point`
                  : 'Packaging at or below its reorder point',
                definition:
                  'Count of tracked packaging records at or below their saved threshold. Incoming orders are not deducted.',
                icon: Boxes,
                action: () => go('Pantry', 'Packaging'),
              },
              {
                label: 'Upcoming production',
                value: String(d.upcoming.length),
                note: d.undatedBatches
                  ? `${d.undatedBatches} open runs need a valid date`
                  : 'Today and the next six calendar days',
                definition:
                  'Scheduled and in-progress runs in the next seven calendar days. Completed and cancelled runs are excluded.',
                icon: CookingPot,
                action: () => go('Production'),
              },
            ].map(({ label, value, note, definition, icon: Icon, action }) => (
              <article className="dashboard-metric" key={label}>
                <button onClick={action}>
                  <span>
                    <Icon size={19} />
                    {label}
                  </span>
                  <strong>{financialReady ? value : '—'}</strong>
                  <small>
                    {financialReady ? note : 'Loading private records…'}
                  </small>
                  <ArrowRight className="metric-arrow" size={17} />
                </button>
                <details>
                  <summary>How it’s counted</summary>
                  <p>{definition}</p>
                </details>
              </article>
            ))}
          </section>
          {(materialCount > 0 || finishedCount > 0) && (
            <section
              className="dashboard-stock-strip"
              aria-labelledby="dashboard-stock-title"
            >
              <div className="dashboard-stock-copy">
                <h3 id="dashboard-stock-title">Materials & finished stock</h3>
                <p>
                  Input stock and sellable goods have separate balances in one
                  inventory.
                </p>
              </div>
              <div className="dashboard-stock-links">
                <button
                  className="btn secondary"
                  onClick={() => go('Inventory', 'Craft Materials')}
                >
                  <Boxes size={17} />
                  {materialCount} craft materials
                </button>
                <button
                  className="btn secondary"
                  onClick={() => go('Inventory', 'Finished Goods')}
                >
                  <Package size={17} />
                  {finishedCount} finished-stock products
                </button>
              </div>
            </section>
          )}
          <section className="dashboard-overview-section">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">ON YOUR SHELVES</span>
                <h3>Restock watch</h3>
              </div>
              <button
                className="text-button"
                onClick={() => go('Pantry', 'Low stock')}
              >
                View stock <ArrowRight size={16} />
              </button>
            </div>
            {[...d.low, ...d.packagingLow].slice(0, 5).map((i) => (
              <button
                className="dashboard-record"
                key={i.id}
                onClick={() => open('ingredient-detail', i)}
              >
                <PantryPhoto item={i} assets={w.graphic_assets} className="table-thumbnail" />
                <span>
                  <strong>{i.name}</strong>
                  <small>
                    {quantity(i.quantity)} {unitLabel(i.unit)} on hand · reorder
                    point {quantity(i.threshold)}
                  </small>
                </span>
                <span className="status amber">
                  {i.quantity === 0 ? 'Out of stock' : 'Low stock'}
                </span>
              </button>
            ))}
            {!d.low.length && !d.packagingLow.length && (
              <p className="dashboard-empty">
                {d.unconfigured || d.packagingUnconfigured
                  ? 'No low stock identified. Complete the missing reorder points to check every item.'
                  : 'No tracked items are at or below their reorder point.'}
              </p>
            )}
          </section>
          <section className="dashboard-overview-section">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">THE NEXT SEVEN DAYS</span>
                <h3>On the bake list</h3>
              </div>
              <button className="text-button" onClick={() => go('Production')}>
                Planner <ArrowRight size={16} />
              </button>
            </div>
            {d.upcoming.slice(0, 4).map((b) => (
              <button
                className="dashboard-record"
                key={b.id}
                onClick={() => go('Production', 'Batch planner')}
              >
                <span className="dashboard-icon">
                  <CookingPot size={20} />
                </span>
                <span>
                  <strong>{b.name}</strong>
                  <small>
                    {b.date} · {String(b.status).replaceAll('_', ' ')}
                  </small>
                </span>
                <ArrowRight size={16} />
              </button>
            ))}
            {!d.upcoming.length && (
              <p className="dashboard-empty">
                No production scheduled in this window. Open the planner to review
                or plan a batch.
              </p>
            )}
          </section>
          <section className="dashboard-overview-section">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">RECORDED STOCK MOVEMENTS</span>
                <h3>Recent inventory activity</h3>
              </div>
              <button
                className="text-button"
                onClick={() => go('Pantry', 'Inventory ledger')}
              >
                Ledger <ArrowRight size={16} />
              </button>
            </div>
            {d.activity.map((l) => (
              <div className="dashboard-record" key={l.id}>
                <span className="dashboard-icon">
                  <ArrowDownLeft size={20} />
                </span>
                <span>
                  <strong>{l.name}</strong>
                  <small>
                    {l.date} · {String(l.type || 'movement').replaceAll('_', ' ')}
                  </small>
                </span>
                <b>
                  {knownNumber(l.quantity)
                    ? `${l.quantity > 0 ? '+' : ''}${quantity(l.quantity)} ${unitLabel(l.unit || '')}`
                    : 'Quantity unavailable'}
                </b>
              </div>
            ))}
            {!d.activity.length && (
              <p className="dashboard-empty">
                No inventory movements recorded yet. Stock receipts and production
                usage appear here after confirmation.
              </p>
            )}
            {!!d.activity.length && (
              <p className="dashboard-caption">
                Newest recorded dates first. Same-day movements may share a date.
              </p>
            )}
          </section>
          <section className="dashboard-overview-section">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">CURRENT INVENTORY</span>
                <h3>What’s in the pantry</h3>
              </div>
              <Package size={20} />
            </div>
            <p className="dashboard-caption">
              Tracked item records by saved category. Each record counts once;
              quantities in different units are kept separate.
            </p>
            {d.categories.map(([name, count]) => (
              <div className="dashboard-category" key={name}>
                <span>{name}</span>
                <span className="dashboard-category-bar" aria-hidden="true">
                  <i
                    style={{
                      width: `${(count / Math.max(1, ...d.categories.map(([, n]) => n))) * 100}%`,
                    }}
                  />
                </span>
                <b>{count}</b>
              </div>
            ))}
            {!d.categories.length && (
              <p className="dashboard-empty">
                Add tracked pantry items to see your category breakdown.
              </p>
            )}
          </section>
        </section>
        <section className="panel dashboard-overview-card" aria-labelledby="dashboard-finance-title">
          <h2 id="dashboard-finance-title">Finance</h2>
          <MonthlyFinanceCard
            month={new Date()}
            revenue={d.revenue}
            cogs={d.cogs}
            costs={d.costs}
            ready={financialReady}
            incomplete={d.incomplete}
            onFinances={() => go('Finances')}
          />
          <section className="dashboard-overview-section">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">MONTH TO DATE</span>
                <h3>Recorded sales</h3>
              </div>
              <button
                className="text-button"
                onClick={() => go('Finances', 'Sales')}
              >
                Sales <ArrowRight size={16} />
              </button>
            </div>
            <p className="dashboard-caption">
              Recorded revenue excluding collected tax, grouped by sale date. Only
              dates with recorded sales are shown.
            </p>
            {d.invalidSales ? (
              <p className="dashboard-empty">
                Sales amounts are incomplete. Review the sales records.
              </p>
            ) : d.trend.length ? (
              <div
                className="dashboard-sales"
                aria-label="Sales by recorded date"
              >
                {d.trend.map(([date, value]) => (
                  <div key={date}>
                    <span>{date.slice(5)}</span>
                    <span className="dashboard-category-bar" aria-hidden="true">
                      <i
                        style={{ width: `${(Math.max(0, value) / max) * 100}%` }}
                      />
                    </span>
                    <b>{money(value)}</b>
                  </div>
                ))}
              </div>
            ) : (
              <p className="dashboard-empty">
                No sales recorded this month. A trend appears when dated sales are
                available.
              </p>
            )}
          </section>
          <div className="dashboard-footer-actions">
            <span>Keep your costs and purchase orders in view.</span>
            <button
              className="text-button"
              onClick={() => go('Products & Pricing')}
            >
              Review product pricing <ArrowRight size={16} />
            </button>
            <button
              className="text-button"
              onClick={() => go('Pantry', 'Purchase orders')}
            >
              Purchase orders <ArrowRight size={16} />
            </button>
          </div>
        </section>
      </div>
      {(!weekOpen || upcoming.length > 0 || recent.length > 0) && <div className="dashboard-schedule">
        {(!weekOpen || upcoming.length > 0) && <DashboardQueue title="Upcoming events and orders" range="Next 7 days" rows={upcoming} empty="No events or orders are due in this window." action="View events" onAction={() => go('Events')} emptyAction={canWrite && onNewEvent ? { label: 'Add an event', run: onNewEvent } : undefined} />}
        {!weekOpen && <DashboardQueue title="Upcoming production" range="Next 7 days" rows={production.map((batch) => ({ key: batch.id, name: batch.name, detail: batch.date }))} empty="No production scheduled in this window." action="Open production" onAction={() => go('Production')} emptyAction={canWrite ? { label: 'Plan a run', run: () => open('batch') } : undefined} />}
        {(!weekOpen || recent.length > 0) && <DashboardQueue title="Recent sales" range="Month to date" rows={recent.map((sale) => ({ key: sale.id, name: sale.name || sale.channel || 'Sale', detail: `${sale.date}${knownNumber(sale.amount) ? ` · ${money(sale.amount)}` : ''}` }))} empty={financialReady ? 'No sales recorded this month.' : 'Recorded sales are not available yet.'} action="View sales" onAction={() => go('Sales')} emptyAction={canWrite && financialReady ? { label: 'Record a sale', run: () => open('sale') } : undefined} />}
      </div>}
    </div>
  )
}
