import { useId, useRef, useState } from 'react'
import { convert, money, type Item, type Workspace } from '@/lib/domain'
import { inventoryQuantity } from '@/lib/inventory-quantity'
import { compareOffer, type IngredientPurchaseOffer } from '@/lib/ingredients'
import { ovenToday } from '@/lib/oven-dates'
import type { ProductionShortage } from '@/lib/production-shortages'
import './production-shortage-panel.css'

type Props = {
  run: Item
  state: Workspace
  shortages: ProductionShortage[]
  canShop: boolean
  canReceive: boolean
  receipt: (data: Item) => Promise<unknown>
  openLinkedRun?: (run: Item) => void
  editPlan?: (shortage: ProductionShortage, target: 'coverage' | 'link' | 'quantity') => void
  proceed?: () => void
  reviewPreparation?: () => void
}

export function ProductionShortagePanel({ run, state, shortages, canShop, canReceive, receipt, openLinkedRun, editPlan, proceed, reviewPreparation }: Props) {
  const heading = useId()
  const [active, setActive] = useState<string>()
  const [draft, setDraft] = useState<Item>({ id: '', name: '' })
  const [preview, setPreview] = useState(false)
  const [substituting, setSubstituting] = useState(false)
  const [offerId, setOfferId] = useState('')
  const [labelVerified, setLabelVerified] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const amount = Number(draft.quantity)
  const price = Number(draft.price)
  const valid = amount >= 0.000001 && Number.isFinite(amount) && draft.price !== '' && price >= 0 && Number.isFinite(price) && !!draft.reason?.trim() && (!substituting || (!!offerId && labelVerified))
  const canBuy = shortages.some((entry) => entry.kind !== 'linked' && !entry.prepared)
  const warningCount = shortages.filter((entry) => entry.warning).length
  const start = (entry: ProductionShortage, alternate = false) => {
    const item = state.ingredients.find((record) => record.id === entry.itemId)
    setActive(entry.id)
    setPreview(false)
    setSubstituting(alternate)
    setOfferId('')
    setLabelVerified(false)
    setError('')
    setDraft({ id: entry.itemId, name: entry.name, operationId: crypto.randomUUID(), quantity: Math.max(0.000001, Math.ceil((entry.missing - 1e-10) * 1e6) / 1e6), price: '', unit: entry.unit, receivedDate: ovenToday(state.settings[0]), expectedInventoryRevision: item?.inventoryRevision, reason: `Added for run ${run.name}`, vendor: item?.purchaseOffers?.find((offer: Item) => offer.preferred)?.vendor || state.vendors.find((vendor) => vendor.id === item?.vendorId)?.name || item?.vendor || '' })
  }
  async function perform(action: () => Promise<unknown>, success: string, close = false) {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await action()
      setMessage(success)
      if (close) { setActive(undefined); setPreview(false) }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save. Try again.')
    } finally {
      pending.current = false
      setBusy(false)
    }
  }
  function shop(items?: string[]) {
    void perform(async () => {
      const response = await fetch('/api/workspace?groceryList=1', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'runShortages', runId: run.id, items }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not update the shopping list.')
    }, 'Updated this run’s Grocery & Prep list.')
  }
  return <section className="production-shortages" aria-labelledby={heading}>
    <header><h4 id={heading} tabIndex={-1}>{shortages.length ? `${shortages.length} ${shortages.length === 1 ? 'shortage' : 'shortages'}` : 'No current stock shortages'}</h4>
      {!!shortages.length && <p>{shortages.length - warningCount} blocking · {warningCount} {warningCount === 1 ? 'warning' : 'warnings'}</p>}
      {canBuy && canShop && <button type="button" className="btn secondary" disabled={busy} onClick={() => shop()}>Add all to shopping list</button>}
    </header>
    {message && <p role="status">{message}</p>}
    {error && <p role="alert">{error}</p>}
    {shortages.map((entry) => {
      const item = entry.kind === 'material' ? state.ingredients.find((record) => record.id === entry.itemId) : undefined
      const offers = item ? ((item.purchaseOffers || []) as IngredientPurchaseOffer[]).flatMap((offer) => {
        if (!offer.vendor || (offer.offerExpiresAt && offer.offerExpiresAt < ovenToday(state.settings[0]))) return []
        try {
          const comparison = compareOffer(item, offer)
          const quantity = convert(offer.purchaseQuantity, offer.purchaseUnit, entry.unit, item.conversions)
          if (!(quantity > 0) || !Number.isFinite(comparison.baseCost) || (offer.currency || 'USD') !== (item.currency || 'USD')) return []
          const declarationChanged = JSON.stringify([...(offer.allergens || [])].sort()) !== JSON.stringify([...(item.allergens || [])].sort()) || (offer.subingredients || '') !== (item.subingredients || '')
          const declarationsKnown = ['packaging', 'material', 'supply'].includes(item.usedAs) || (!!item.reviewed && !!(offer.subingredients || offer.barcode && offer.barcode === item.barcode))
          return [{ offer, comparison, quantity, eligible: declarationsKnown && !declarationChanged }]
        } catch { return [] }
      }) : []
      const chosen = offers.find(({ offer }) => offer.id === offerId)
      return <article className="production-shortage-row" key={entry.id}>
      <h5>{entry.name} · {inventoryQuantity(entry.missing)} {entry.unit} short</h5>
      <p>{inventoryQuantity(entry.needed)} needed · {inventoryQuantity(entry.onHand)} {entry.unit} {entry.kind === 'linked' ? 'posted' : 'on hand'}</p>
      <p>{entry.kind === 'linked' ? 'Finish the linked run and post its output before packing.' : entry.kind === 'finished' ? 'Packing needs finished stock. Change coverage or reduce the plan.' : entry.prepared ? 'Use an eligible prepared lot or make more prepared stock. Unprepared stock cannot replace it.' : entry.warning ? 'Receive stock now or record output and reconcile the deficit afterward.' : 'Receive stock or lower the planned quantity before finalizing.'}</p>
      <div className="production-shortage-actions">
        {entry.kind === 'material' && !entry.prepared && canReceive && <button type="button" className="btn" disabled={busy} onClick={() => start(entry)}>Add stock</button>}
        {entry.prepared && reviewPreparation && <button type="button" className="btn" onClick={reviewPreparation}>Choose prepared stock</button>}
        {!entry.prepared && !!offers.length && canReceive && <button type="button" className="btn secondary" disabled={busy} onClick={() => start(entry, true)}>Substitute</button>}
        {entry.kind === 'linked' && entry.linkedRun && openLinkedRun && <button type="button" className="btn" disabled={busy} onClick={() => openLinkedRun(entry.linkedRun!)}>Open linked run</button>}
        {entry.kind === 'finished' && editPlan && <button type="button" className="btn" disabled={busy} onClick={() => editPlan(entry, 'coverage')}>Change coverage</button>}
        {entry.kind === 'finished' && editPlan && <button type="button" className="btn secondary" disabled={busy} onClick={() => editPlan(entry, 'link')}>Link to open run</button>}
        {entry.kind !== 'linked' && !entry.prepared && canShop && <button type="button" className={`btn${entry.kind === 'material' ? (canReceive ? ' secondary' : '') : (editPlan ? ' secondary' : '')}`} disabled={busy} onClick={() => shop([entry.id])}>Add to shopping list</button>}
        {editPlan && <button type="button" className="btn secondary" disabled={busy} onClick={() => editPlan(entry, 'quantity')}>Reduce quantity</button>}
        {entry.warning && proceed && <button type="button" className="btn secondary" disabled={busy} onClick={proceed}>Proceed anyway</button>}
      </div>
      {active === entry.id && <form className="production-shortage-receipt" aria-label={`Receive ${entry.name}`} onSubmit={(event) => {
        event.preventDefault()
        if (!valid || (substituting && !chosen?.eligible)) return
        if (!preview) { setPreview(true); return }
        void perform(() => receipt({ ...draft, quantity: amount, price }), 'Receipt posted. Stock and shortages rechecked.', true)
      }}>
        {substituting && <div className="production-shortage-fields">
          <label>Alternative package for the same item<select value={offerId} disabled={busy || preview} onChange={(event) => {
            const selected = offers.find(({ offer }) => offer.id === event.target.value)
            setOfferId(selected?.offer.id || '')
            setLabelVerified(false)
            if (!selected?.eligible) return
            setDraft({ ...draft, vendor: selected.offer.vendor, quantity: Math.ceil(entry.missing / selected.quantity) * selected.quantity, price: '', reason: `Added for run ${run.name} · alternate package ${selected.offer.vendor}` })
          }}><option value="">Choose saved package</option>{offers.map(({ offer, eligible }) => <option key={offer.id} value={offer.id} disabled={!eligible}>{offer.vendor} · {offer.purchaseQuantity} {offer.purchaseUnit}{eligible ? '' : ' · label review required'}</option>)}</select></label>
          {chosen && <p>Saved package price: {money(chosen.offer.packagePrice)} · {money(chosen.comparison.baseCost)} per {item?.unit}. Saved allergen declarations match. Verify the purchased label before confirming.</p>}
          {chosen?.eligible && <label className="production-offer-verification"><input type="checkbox" checked={labelVerified} disabled={busy || preview} onChange={(event) => setLabelVerified(event.target.checked)} />The package label matches this stock item</label>}
          {offers.filter(({ eligible }) => !eligible).map(({ offer }) => <p key={offer.id}>{offer.vendor}: package allergens {offer.allergens?.join(', ') || 'not recorded'}; current item {item?.allergens?.join(', ') || 'none recorded'}. Review the label separately before using this package.</p>)}
        </div>}
        <div className="production-shortage-fields">
          <label>Quantity received ({entry.unit})<input autoFocus name="quantity" type="number" min="0.000001" step="any" required disabled={busy || preview} value={draft.quantity} onChange={(event) => setDraft({ ...draft, quantity: event.target.value })} /></label>
          <label>Total price paid<input name="price" type="number" min="0" step="any" required disabled={busy || preview} value={draft.price} onChange={(event) => setDraft({ ...draft, price: event.target.value })} /></label>
          <label>Vendor<input name="vendor" disabled={busy || preview} value={draft.vendor} onChange={(event) => setDraft({ ...draft, vendor: event.target.value })} /></label>
          <label>Receipt note<input name="reason" required disabled={busy || preview} value={draft.reason} onChange={(event) => setDraft({ ...draft, reason: event.target.value })} /></label>
        </div>
        {preview && <p role="status"><strong>Stock movement:</strong> +{inventoryQuantity(amount)} {entry.unit} of {entry.name} · {money(price)}. Stock goes from {inventoryQuantity(entry.onHand)} to {inventoryQuantity(entry.onHand + amount)} {entry.unit}.</p>}
        <div className="production-shortage-actions"><button type="submit" className="btn" disabled={busy || !valid}>{preview ? 'Confirm and receive stock' : 'Preview receipt'}</button>
          <button type="button" className="btn secondary" disabled={busy} onClick={() => preview ? setPreview(false) : setActive(undefined)}>{preview ? 'Edit receipt' : 'Cancel'}</button></div>
      </form>}
    </article>})}
  </section>
}
