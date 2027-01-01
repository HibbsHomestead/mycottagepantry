import { PrepStockSourceSelect } from './stock-prep'
import { FormErrorNotice } from './form-error-notice'
import { useRef, useState, useEffect, type ComponentProps } from 'react'
import { type Item, isMixedPack, money, units } from '../lib/domain'
import { ovenToday } from '../lib/oven-dates'
import { workflowOf } from '../lib/product-workflows'
import { productionDefinition } from '../lib/production'
import { basketChecklist, basketChecklistIssues, checklistStages } from '../lib/production-checklist'
import { basketAllocationIssues, basketOutputState, basketOwnedWork, defaultBasketCoverage, inRunBasket } from '../lib/basket-production'
import { BasketProductionWork } from './basket-production-work'
import { ProductionBasketChecklist } from './production-basket-checklist'
import { basketAssignments, eligibleBasketRuns, productionOrderInvoices } from '../lib/production-destinations'
import {
  combinedProductionRequirements,
  productionOutputIssue,
  productionReviewIssues,
  productionRunLines,
} from '../lib/production-run'
import { LegacyProductionRun } from './legacy-production-run'
import { blockingProductionRequirements, productionShortages, type ProductionShortage } from '../lib/production-shortages'
import { ProductionShortagePanel } from './production-shortage-panel'
import './production-run.css'

type Props = ComponentProps<typeof LegacyProductionRun> & {
  onDirtyChange?: (dirty: boolean) => void
  initialReview?: boolean
  initialShortages?: boolean
  receiveShortage?: (data: Item) => Promise<unknown>
  heldDraft?: Item
  holdDraft?: (draft?: Item) => void
  initialEventId?: string
  initialPlanType?: 'preorders' | 'market'
  openLinkedRun?: (run: Item) => void
  returnToBasket?: () => void
  openAssortment?: (productId?: string) => void
}
const blank = (productId = ''): Item => ({
  id: crypto.randomUUID(),
  name: '',
  productId,
  quantity: 1,
  output: '',
  waste: 0,
  laborMinutes: '',
  wasteReason: '',
  definition: undefined,
  mapping: { quantity: '', unit: '', verified: false },
  usage: {},
  materialWaste: {},
  note: '',
})
export function ProductionRun(props: Props) {
  const [copy, setCopy] = useState<Item>()
  if (copy) return <RunEditor {...props} run={copy} />
  if (
    props.run?.productionVersion === 1 &&
    ['completed', 'canceled'].includes(props.run.status)
  )
    return (
      <>
        <LegacyProductionRun {...props} />
        {props.run.status === 'completed' && props.openAssortment && <button type="button" className="btn secondary" onClick={() => props.openAssortment?.(props.run?.productId)}>Assortment labels for this run</button>}
        {['Owner', 'Manager'].includes(props.role || 'Owner') && (
          <button
            type="button"
            className="btn secondary"
            onClick={() =>
              setCopy({
                id: crypto.randomUUID(),
                name: props.run!.name + ' — copy',
                status: 'draft',
                productionVersion: 2,
                revision: 0,
                date: ovenToday(props.state.settings[0]),
                lines: productionRunLines(props.run).map((l) => ({
                  ...blank(l.productId),
                  quantity: l.quantity,
                  mapping: l.mapping,
                  note: l.note,
                })),
              })
            }
          >
            Duplicate as new draft
          </button>
        )}
      </>
    )
  return <RunEditor {...props} />
}
function RunEditor({
  state,
  run,
  productId,
  legacyRunId,
  mutate,
  edit,
  busy,
  onDirtyChange,
  initialReview,
  initialShortages,
  receiveShortage,
  heldDraft,
  holdDraft,
  initialEventId,
  initialPlanType,
  openLinkedRun,
  returnToBasket,
  openAssortment,
  role = 'Owner',
}: Props) {
  const [id, setId] = useState(run?.id || crypto.randomUUID())
  const initial = heldDraft || run
  const [revision, setRevision] = useState(Number(initial?.revision || 0))
  const [status, setStatus] = useState(run?.status || 'draft')
  const [name, setName] = useState(initial?.name || 'Production run')
  const [date, setDate] = useState(initial?.date || state.events?.find(event => event.id === initialEventId)?.startDate || ovenToday(state.settings[0]))
  const [dueDate, setDueDate] = useState(initial?.dueDate || '')
  const [planType, setPlanType] = useState(initial?.planType || initialPlanType || (initialEventId ? 'market' : 'preorders'))
  const [eventId, setEventId] = useState(initial?.eventId || initialEventId || '')
  const [orderId, setOrderId] = useState(initial?.orderId || '')
  const [note, setNote] = useState(initial?.note || '')
  const [lines, setLines] = useState<Item[]>(() =>
    initial ? structuredClone(productionRunLines(initial)) : [blank(productId)],
  )
  const [review, setReview] = useState(!!initialReview && !heldDraft)
  const [showShortages, setShowShortages] = useState(!!initialShortages)
  const [shortageNext, setShortageNext] = useState('')
  const shortageRef = useRef<HTMLDivElement>(null)
  const stockPreviewRef = useRef<HTMLElement>(null)
  const [savedPlan, setSavedPlan] = useState(!!run && !legacyRunId && Number(run.revision) > 0)
  const [dirty, setDirty] = useState(!!heldDraft)
  const [error, setError] = useState('')
  const [reversalReason, setReversalReason] = useState('')
  const [basketPreview, setBasketPreview] = useState<{ token: string; movements: Item[] }>()
  const [overrideOpen, setOverrideOpen] = useState(false)
  const [overrideReason, setOverrideReason] = useState('')
  const [fulfilledOutside, setFulfilledOutside] = useState(false)
  useEffect(() => {
    onDirtyChange?.(dirty)
  }, [dirty, onDirtyChange])
  useEffect(() => {
    if (run?.id === id && !['completed', 'canceled'].includes(status)) holdDraft?.(dirty ? { id, name, revision, date, dueDate, eventId, orderId, planType, note, lines } : undefined)
  }, [run?.id, holdDraft, dirty, id, name, revision, date, dueDate, eventId, orderId, planType, note, lines, status])
  const saving = useRef(false)
  const terminal = ['completed', 'canceled'].includes(status)
  const started = status === 'scheduled'
  const editorRef = useRef<HTMLDivElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const canEdit = ['Owner', 'Manager'].includes(role) && !terminal
  const canRecordActuals =
    ['Owner', 'Manager', 'Production Staff'].includes(role) && !terminal
  const canFinalize =
    ['Owner', 'Manager', 'Production Staff'].includes(role) && !terminal
  const change = (lineId: string, patch: Partial<Item>) => {
    setLines((previous) =>
      previous.map((l) => (l.id === lineId ? { ...l, ...patch } : l)),
    )
    setDirty(true)
    setReview(false)
    setBasketPreview(undefined)
  }
  let calculation: ReturnType<typeof combinedProductionRequirements> | undefined
  let setupError = ''
  const prepared = lines.reduce<Item[]>((previous, l) => {
    const product = state.products.find((p) => p.id === l.productId)
    try {
      const preparedLine = {
        ...l,
        definition:
          (product?.workflow !== 'kit' || terminal ? l.definition : undefined) ||
          (product && productionDefinition(product, state, l.mapping || {})),
      }
      previous.push(!terminal && !l.basketPlan && (!savedPlan || inRunBasket(l)) ? defaultBasketCoverage(preparedLine, state, id, previous) : preparedLine)
    } catch (e) {
      setupError ||= (e as Error).message
      previous.push(l)
    }
    return previous
  }, [])
  const coverageState = { ...state, batches: [...state.batches.filter((entry) => entry.id !== id), { ...state.batches.find((entry) => entry.id === id), id, name, status, lines: prepared }] }
  const managed = prepared.some(inRunBasket)
  const ownedWork = terminal ? [] : basketOwnedWork(prepared, coverageState, id)
  let pull: ReturnType<typeof combinedProductionRequirements> | undefined
  try {
    if (!terminal) {
      const available = basketOutputState(prepared, coverageState, id)
      calculation = combinedProductionRequirements(prepared, available)
      if (managed) pull = combinedProductionRequirements([...prepared, ...ownedWork.map((entry) => entry.line)], available)
    }
  } catch (e) {
    setupError ||= (e as Error).message
  }
  const outputMissing = lines.some((line) => !!productionOutputIssue(line))
  const reviewIssues = productionReviewIssues(prepared.map((line, index) => ({
    ...line, name: line.name || state.products.find((product) => product.id === line.productId)?.name || `Product ${index + 1}`,
  })), outputMissing || !calculation ? undefined : blockingProductionRequirements(calculation, prepared, state))
  const startIssues = [...new Set([
    setupError,
    ...(!lines.length ? ['Add at least one product.'] : []),
    ...prepared.flatMap((line, index) => !line.definition
      ? [`Product ${index + 1}: select a product and verify its recipe output or materials setup.`]
      : calculation?.products[index]?.error ? [calculation.products[index].error] : []),
  ].filter(Boolean))]
  const checklistIssues = terminal ? [] : basketChecklistIssues(prepared, state, checklistStages)
  const allocationIssues = terminal ? [] : basketAllocationIssues(prepared, coverageState, id)
  const componentIssues = managed ? ownedWork.flatMap(({ line }) => {
    const check = combinedProductionRequirements([line], state)
    return check.costKnown ? [] : [`${line.name}: verify component material costs.`]
  }) : []
  const blockers = [...new Set([...startIssues, ...reviewIssues, ...checklistIssues, ...allocationIssues, ...componentIssues])]
  const shortages = productionShortages({ id, name, status, lines: prepared }, coverageState)
  const basket = prepared.length > 0 && prepared.every((line) => line.definition?.product?.workflow === 'kit')
  const mixed = basket && isMixedPack(prepared[0].definition?.product)
  const assemblyName = mixed ? 'mixed pack' : 'basket'
  const reviewPending = basketChecklistIssues(prepared, state, ['reviewed'])
  const reviewing = started && review && !managed
  const making = basket && allocationIssues.length > 0
  const currentStep = status === 'completed' || reviewing ? 4 : started ? 3 : savedPlan && !dirty ? 2 : 1
  const workStep = making && !managed && started && !reviewing ? 2 : currentStep
  function focusOutput() {
    setReview(false)
    requestAnimationFrame(() => {
      const field = editorRef.current?.querySelector<HTMLInputElement>('[data-output-input][aria-invalid="true"], [data-output-input]')
      const invalid = editorRef.current?.querySelector<HTMLInputElement>('[data-output-input][aria-invalid="true"]')
      ;(invalid || field)?.focus()
    })
  }
  function showShortageList() {
    setShowShortages(true)
    requestAnimationFrame(() => shortageRef.current?.querySelector<HTMLElement>('h4')?.focus())
  }
  function focusPlan(entry: ProductionShortage, target: 'coverage' | 'link' | 'quantity') {
    setReview(false)
    requestAnimationFrame(() => {
      const fields = Array.from(editorRef.current?.querySelectorAll<HTMLFieldSetElement>('[data-production-line]') || [])
      const line = fields.find((field) => field.dataset.productionLine === entry.lineId) || fields[0]
      const coverage = Array.from(line?.querySelectorAll<HTMLDetailsElement>('[data-coverage-item]') || []).find((field) => field.dataset.coverageItem === entry.itemId)
      const choice = target === 'link' ? 'linked' : 'inRun'
      const field = target === 'quantity' ? line?.querySelector<HTMLElement>('[data-planned-quantity]') : (coverage?.querySelector<HTMLElement>(`[data-coverage-choice="${choice}"]:not(:disabled)`) || coverage?.querySelector<HTMLElement>('input:not(:disabled), button:not(:disabled)'))
      if (!field) return
      for (let ancestor = field.parentElement; ancestor && ancestor !== editorRef.current; ancestor = ancestor.parentElement) {
        if (ancestor instanceof HTMLDetailsElement) ancestor.open = true
      }
      field.focus()
    })
  }
  function focusMaterials() {
    setReview(false)
    requestAnimationFrame(() => {
      const details = editorRef.current?.querySelector<HTMLDetailsElement>('[data-material-fields]')
      if (!details) return
      details.open = true
      details.querySelector<HTMLElement>('select, input, summary')?.focus()
    })
  }
  function hasActuals(l: Item) {
    return (
      (l.output !== '' && l.output != null) ||
      Number(l.waste) > 0 ||
      Object.keys(l.usage || {}).length > 0 ||
      Object.values(l.prepSources || {}).some(Boolean) ||
      Object.keys(l.materialWaste || {}).length > 0 ||
      (l.laborMinutes !== '' && l.laborMinutes != null)
    )
  }
  async function act(action: string, nextStatus = status, planContents = false, postingOverride = false) {
    if (saving.current) return
    saving.current = true
    setError('')
    try {
      const result = await mutate(action, 'batches', {
        id,
        name: name === 'Production run' && lines.length ? lines.map((line) => state.products.find((product) => product.id === line.productId)?.name).filter(Boolean).join(', ') || name : name,
        date,
        dueDate,
        planType,
        eventId,
        orderId,
        note,
        lines: planContents ? prepared : lines,
        ...(planContents ? { planContents: true } : {}),
        reason: action === 'productionBasketClose' ? overrideReason : reversalReason,
        ...(postingOverride ? { overrideReason } : {}),
        fulfilledOutside,
        previewToken: action === 'productionComplete' ? basketPreview?.token : undefined,
        status: nextStatus,
        expectedRevision: revision,
        legacyRunId:
          run && id !== run.id ? undefined : run?.legacyRunId || legacyRunId,
      })
      if (action === 'productionBasketPreview') {
        const preview = (result as { basketPreview?: typeof basketPreview } | undefined)?.basketPreview
        if (!preview) throw new Error('Stock preview could not be loaded.')
        setBasketPreview(preview)
        requestAnimationFrame(() => stockPreviewRef.current?.querySelector<HTMLElement>('h3')?.focus())
        return
      }
      const confirmed = (result as { workspace?: { batches?: Item[] } } | undefined)?.workspace?.batches?.find((entry) => entry.id === id)
      setRevision(confirmed?.revision ?? revision + 1)
      if (confirmed) setLines(productionRunLines(confirmed))
      if (confirmed?.name) setName(confirmed.name)
      setSavedPlan(true)
      setDirty(false)
      setReview(false)
      setBasketPreview(undefined)
      setOverrideOpen(false)
      setStatus(
        action === 'productionComplete' || action === 'productionBasketClose'
          ? 'completed'
          : action === 'productionCancel'
            ? 'canceled'
            : nextStatus,
      )
      if (action === 'productionComplete' || (!started && nextStatus === 'scheduled'))
        requestAnimationFrame(() => headingRef.current?.focus())
    } catch (e) {
      setError((e as Error).message)
    } finally {
      saving.current = false
    }
  }
  function duplicate() {
    setId(crypto.randomUUID())
    setRevision(0)
    setStatus('draft')
    setEventId('')
    setOrderId('')
    setDueDate('')
    setSavedPlan(false)
    setName(name + ' — copy')
    setLines(
      lines.map((l) => ({
        ...blank(l.productId),
        name: l.name,
        quantity: l.quantity,
        mapping: l.mapping,
        note: l.note,
      })),
    )
    setDirty(true)
    setReview(false)
  }
  const finalRun =
    state.batches.find((b) => b.id === id) || (run?.id === id ? run : undefined)
  return (
    <div className="production-run multi-production-run" ref={editorRef}>
      {returnToBasket && <button type="button" disabled={busy || dirty} className="btn secondary" onClick={returnToBasket}>Back to basket</button>}
      {!terminal && !!shortages.length && !showShortages && <button type="button" className="btn production-resolve-button" onClick={showShortageList}>Resolve shortages · {shortages.length}</button>}
      {!terminal && savedPlan && !dirty && !!checklistIssues.length && <button type="button" className="btn secondary production-resolve-button" onClick={() => {
        const checklist = editorRef.current?.querySelector<HTMLDetailsElement>('[data-run-checklist]')
        if (checklist) { checklist.open = true; checklist.querySelector<HTMLElement>('summary')?.focus() }
      }}>Review basket checklist</button>}
      {!terminal && showShortages && <div ref={shortageRef}><ProductionShortagePanel run={{ id, name }} state={state} shortages={shortages}
        canShop={savedPlan && !dirty && canRecordActuals} canReceive={canRecordActuals && !!receiveShortage}
        receipt={async (data) => { await receiveShortage?.(data); setBasketPreview(undefined) }}
        openLinkedRun={dirty ? undefined : openLinkedRun} editPlan={canEdit ? focusPlan : undefined}
        reviewPreparation={started && canRecordActuals ? focusMaterials : undefined}
        proceed={canFinalize && managed ? () => {
          setShortageNext('')
          if (!started) { setShortageNext('Save and start this run, then record its actual output.'); return }
          if (outputMissing) { focusOutput(); return }
          if (dirty) { setShortageNext('Save actuals as draft before previewing stock movements.'); return }
          if (blockers.length) { setShortageNext('Finish the blocking requirements before posting.'); return }
          void act('productionBasketPreview')
        } : undefined} />{shortageNext && <p role="status">{shortageNext}</p>}</div>}
      {status !== 'canceled' && <ol className="production-steps" aria-label="Production steps">
        {(basket && !managed ? ['Plan', 'Make contents', 'Pack baskets', 'Review & finalize'] : ['Plan', 'Start', 'Record output', 'Review & finalize']).map((step, index) => <li key={step} aria-current={workStep === index + 1 && status !== 'completed' ? 'step' : undefined}>
          <strong>{index + 1} — {step}</strong>
          <small>{status === 'completed' || workStep > index + 1 ? 'Complete' : workStep === index + 1 ? 'Current step' : 'Upcoming'}</small>
        </li>)}
      </ol>}
      <h3 tabIndex={-1} ref={headingRef}>{status === 'completed' ? 'Recorded result' : status === 'canceled' ? 'Cancelled run' : reviewing ? 'Review & finalize' : started ? basket && !managed ? making ? 'Make contents' : 'Pack baskets' : 'Record output' : currentStep === 2 ? 'Start the saved plan' : 'Plan production'}</h3>
      {dirty && holdDraft && finalRun && <div className="calculation-box">
        <p>Closing keeps these unsaved changes available on this page. Save the run to keep them after a reload.</p>
        <button type="button" className="btn secondary" disabled={busy} onClick={() => {
          setPlanType(finalRun.planType || 'preorders'); setName(finalRun.name); setDate(finalRun.date); setDueDate(finalRun.dueDate || ''); setEventId(finalRun.eventId || ''); setOrderId(finalRun.orderId || ''); setNote(finalRun.note || ''); setRevision(Number(finalRun.revision || 0)); setLines(productionRunLines(finalRun)); setDirty(false); setError(''); setReview(false)
        }}>Discard unsaved changes</button>
      </div>}
      {!terminal && !reviewing && <p>{started ? managed ? 'Saving actuals as a draft does not post stock. Recording and confirming output posts stock, packs the baskets, and finalizes this run.' : 'Enter actual good and rejected output for every product. Saving output does not post stock.' : 'Save the plan first. Starting the run does not finalize it, reserve materials or move stock.'}</p>}
      <p>
        <strong>
          {status === 'completed'
            ? 'Finalized'
            : status === 'scheduled'
              ? (!dirty && !blockers.length ? 'Ready to finalize' : 'In progress')
              : status === 'canceled'
                ? 'Cancelled'
                : 'Draft'}
        </strong>{' '}
        · {lines.length} product {lines.length === 1 ? 'line' : 'lines'}
      </p>
      {run?.id && status !== 'canceled' && openAssortment && <button type="button" className="btn secondary" onClick={() => openAssortment(lines.length === 1 ? lines[0].productId : undefined)}>Assortment labels for this run</button>}
      <details open={!started && !terminal} hidden={reviewing}>
      <summary>Run name, date & notes</summary>
      <div className="form-grid">
        <label>
          Run name / reference
          <input
            value={name}
            disabled={!canEdit}
            onChange={(e) => {
              setName(e.target.value)
              setDirty(true)
              setReview(false)
            }}
          />
        </label>
        <label>
          Production date
          <input
            type="date"
            value={date}
            disabled={!canEdit}
            onChange={(e) => {
              setDate(e.target.value)
              setDirty(true)
              setReview(false)
            }}
          />
        </label>
        <label>Due date (optional)
          <input type="date" value={dueDate} disabled={!canEdit} onChange={(event) => { setDueDate(event.target.value); setDirty(true) }} />
        </label>
        <label>Plan type
          <select value={planType} disabled={!canEdit} onChange={(event) => { setPlanType(event.target.value); setDirty(true) }}>
            <option value="preorders">Pre-orders</option><option value="market">Market / popup</option>
          </select>
        </label>
        <label>Market or event (optional)
          <select value={eventId} disabled={!canEdit} onChange={(event) => { setEventId(event.target.value); setDirty(true) }}>
            <option value="">No market or event</option>
            {(state.events || []).map((event) => <option key={event.id} value={event.id}>{event.name} · {event.startDate}</option>)}
          </select>
        </label>
        <label>Customer order invoice (optional)
          <select value={orderId} disabled={!canEdit} onChange={(event) => { setOrderId(event.target.value); setDirty(true) }}>
            <option value="">No customer order</option>
            {productionOrderInvoices(state).filter((order) => !order.reversedBy || order.id === orderId).map((order) => <option key={order.id} value={order.id}>{order.name}</option>)}
          </select>
        </label>
      </div>
      <details>
        <summary>Run notes</summary>
        <label>
          Run notes
          <textarea
            value={note}
            disabled={!canEdit}
            onChange={(e) => {
              setNote(e.target.value)
              setDirty(true)
              setReview(false)
            }}
          />
        </label>
      </details>
      </details>
      {!started && (legacyRunId || run?.legacyRunId) && (
        <p>
          Starting this replacement cancels the original recipe plan. Saving a
          draft leaves the original unchanged. No stock moves until
          finalization.
        </p>
      )}
      {!reviewing && lines.map((l, index) => {
        const product = state.products.find((p) => p.id === l.productId)
        const definition = prepared[index].definition
        const result = calculation?.products[index]
        const recipe =
          definition?.recipe ||
          state.recipes.find((r) => r.id === product?.recipeId)
        const needsMapping =
          product && workflowOf(product) !== 'kit' && !product.bom && !product.unpackagedOutput
        const snapshot = l.costSnapshot
        return (
          <fieldset key={l.id} className="production-product-line" data-production-line={l.id}>
            <legend>
              {product?.name || l.name || `Product ${index + 1}`}
            </legend>
            <details open={!started && !terminal}>
              <summary>{mixed ? 'Mixed pack plan' : basket ? 'Basket plan' : 'Product plan'} · {l.quantity} {basket ? `${assemblyName}s` : definition?.bom || product?.unpackagedOutput ? 'finished units' : 'selling packages'}</summary>
            <div className="form-grid">
              <label>
                Product
                <select
                  value={l.productId}
                  disabled={!canEdit || !!l.basketParentId}
                  onChange={(e) => {
                    if (
                      hasActuals(l) &&
                      !window.confirm(
                        'Changing this product clears its entered actual output, labor and material usage. Continue?',
                      )
                    )
                      return
                    change(l.id, { ...blank(e.target.value), id: l.id, basketMode: managed ? 'in-run' : undefined, basketPlan: undefined })
                  }}
                >
                  <option value="">Choose product</option>
                  {state.products
                    .filter(
                      (p) =>
                        !p.archived &&
                        ['food', 'handmade', 'kit'].includes(workflowOf(p)) &&
                        (lines.length === 1 || p.id === l.productId || (managed ? workflowOf(p) === 'kit' && !isMixedPack(p) : workflowOf(p) !== 'kit')),
                    )
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · {isMixedPack(p) ? 'Mixed pack' : workflowOf(p) === 'kit' ? 'Basket' : p.unpackagedOutput ? 'Unpackaged output' : workflowOf(p)}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                {basket ? `Planned ${assemblyName}s` : 'Planned selling packages / finished units'}
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={l.quantity}
                  data-planned-quantity
                  disabled={!canEdit}
                  onChange={(e) => change(l.id, { quantity: e.target.value })}
                />
              </label>
            </div>
            {recipe && (
              <p>
                Recipe: {recipe.name} · {recipe.yield} {recipe.yieldUnit} per
                batch.{' '}
                {result?.multiplier != null &&
                  `${result.multiplier.toFixed(4)} batches planned.`}
              </p>
            )}
            {product && workflowOf(product) !== 'kit' && (() => {
              const destinations = eligibleBasketRuns(state, product.id, id)
              const assignments = basketAssignments(l)
              if (!destinations.length && !assignments.length) return null
              return <details>
                <summary>Assign output to basket runs ({assignments.length})</summary>
                <p>Planning only. Assigned packages are part of this batch, not additional output or reserved stock.</p>
                {assignments.map((assignment, index) => <div key={index} className="form-grid">
                  <label>Basket run
                    <select disabled={!canEdit} value={assignment.runId} onChange={(event) => change(l.id, { basketAssignments: assignments.map((entry, position) => position === index ? { ...entry, runId: event.target.value } : entry) })}>
                      {!destinations.some((run) => run.id === assignment.runId) && <option value={assignment.runId}>{state.batches.find((run) => run.id === assignment.runId)?.name || 'Unavailable basket'}</option>}
                      {destinations.map((run) => <option key={run.id} value={run.id}>{run.name}</option>)}
                    </select>
                  </label>
                  <label>Packages assigned
                    <input type="number" min="1" step="1" disabled={!canEdit} value={assignment.quantity} onChange={(event) => change(l.id, { basketAssignments: assignments.map((entry, position) => position === index ? { ...entry, quantity: Number(event.target.value) } : entry) })} />
                  </label>
                  {canEdit && <button type="button" className="btn secondary" onClick={() => change(l.id, { basketAssignments: assignments.filter((_, position) => position !== index) })}>Remove assignment</button>}
                </div>)}
                {canEdit && destinations.some((run) => !assignments.some((entry) => entry.runId === run.id)) && <button type="button" className="btn secondary" onClick={() => change(l.id, { basketAssignments: [...assignments, { runId: destinations.find((run) => !assignments.some((entry) => entry.runId === run.id))!.id, quantity: 1 }] })}>Add basket assignment</button>}
              </details>
            })()}
            {definition?.bom && (
              <p>
                BOM: {definition.bom.name || product?.name} ·{' '}
                {result?.multiplier?.toFixed(4)} BOM runs
              </p>
            )}
            {needsMapping && !terminal && (
              <details open={!definition}>
                <summary>Verified recipe output per selling package</summary>
                <div className="form-grid">
                  <label>
                    Recipe output per selling package
                    <input
                      type="number"
                      min="0.000001"
                      step="any"
                      disabled={!canEdit}
                      value={l.mapping?.quantity || ''}
                      onChange={(e) =>
                        change(l.id, {
                          definition: undefined,
                          mapping: {
                            ...l.mapping,
                            quantity: e.target.value,
                            verified: false,
                          },
                        })
                      }
                    />
                  </label>
                  <label>
                    Output unit
                    <select
                      value={l.mapping?.unit || ''}
                      disabled={!canEdit}
                      onChange={(e) =>
                        change(l.id, {
                          definition: undefined,
                          mapping: {
                            ...l.mapping,
                            unit: e.target.value,
                            conversions: [],
                            verified: false,
                          },
                        })
                      }
                    >
                      <option value="">Choose yield unit</option>
                      {[...new Set([recipe?.yieldUnit, ...Object.keys(units)])]
                        .filter(Boolean)
                        .map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                    </select>
                  </label>
                </div>
                {l.mapping?.unit &&
                  recipe?.yieldUnit &&
                  l.mapping.unit !== recipe.yieldUnit && (
                    <div className="form-grid">
                      <label>
                        Measured {l.mapping.unit}
                        <input
                          type="number"
                          min="0.000001"
                          step="any"
                          disabled={!canEdit}
                          value={l.mapping.conversions?.[0]?.amountFrom || ''}
                          onChange={(e) =>
                            change(l.id, {
                              definition: undefined,
                              mapping: {
                                ...l.mapping,
                                verified: false,
                                conversions: [
                                  {
                                    ...l.mapping.conversions?.[0],
                                    from: l.mapping.unit,
                                    to: recipe.yieldUnit,
                                    amountFrom: e.target.value,
                                    verified: true,
                                  },
                                ],
                              },
                            })
                          }
                        />
                      </label>
                      <label>
                        Equivalent {recipe.yieldUnit}
                        <input
                          type="number"
                          min="0.000001"
                          step="any"
                          disabled={!canEdit}
                          value={l.mapping.conversions?.[0]?.amountTo || ''}
                          onChange={(e) =>
                            change(l.id, {
                              definition: undefined,
                              mapping: {
                                ...l.mapping,
                                verified: false,
                                conversions: [
                                  {
                                    ...l.mapping.conversions?.[0],
                                    from: l.mapping.unit,
                                    to: recipe.yieldUnit,
                                    amountTo: e.target.value,
                                    verified: true,
                                  },
                                ],
                              },
                            })
                          }
                        />
                      </label>
                    </div>
                  )}
                <label>
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={l.mapping?.verified === true}
                    onChange={(e) =>
                      change(l.id, {
                        definition: undefined,
                        mapping: { ...l.mapping, verified: e.target.checked },
                      })
                    }
                  />
                  I verified this output quantity and unit for one selling
                  package.
                </label>
              </details>
            )}
            </details>
            {product?.workflow === 'kit' && <>
              {canEdit && !mixed && !inRunBasket(prepared[index]) && <button type="button" className="btn secondary" onClick={() => {
                setLines(prepared.reduce<Item[]>((previous, entry) => [...previous, inRunBasket(entry) ? entry : defaultBasketCoverage(entry, state, id, previous)], []))
                setDirty(true)
              }}>Use in-run component coverage</button>}
              <BasketProductionWork line={prepared[index]} state={coverageState} parentId={id} open={dirty ? undefined : openLinkedRun} resolveShortages={shortages.length ? showShortageList : undefined} disabled={busy} change={canEdit && !terminal && basket ? (basketPlan) => change(l.id, { basketPlan, basketMode: prepared[index].basketMode, basketProductionDefinitions: undefined }) : undefined} />
              {!savedPlan && <div><strong>Outer packaging and supplies</strong><ul>{basketChecklist(prepared[index], state, 'reviewed').filter((entry) => entry.supply).map((entry) => <li key={entry.key}>{entry.name}: {entry.required} {entry.unit} required</li>)}</ul></div>}
              {finalRun && !dirty && (!managed || !started || terminal || reviewPending.length > 0) && <ProductionBasketChecklist run={finalRun} line={l} state={state} busy={busy} resolveShortages={shortages.length ? showShortageList : undefined} stage={terminal ? 'packed' : started && !managed ? making ? 'picked' : 'packed' : 'reviewed'} save={canRecordActuals ? async (data) => {
                const result = await mutate('productionChecklist', 'batches', { ...data, id, name }) as { workspace?: { batches?: Item[] } }
                const updated = result?.workspace?.batches?.find((entry) => entry.id === id)
                if (updated) { setLines(productionRunLines(updated)); setRevision(updated.revision) }
                return result
              } : undefined} />}
            </>}
            {(started || terminal) && <section className="production-actual-fields" aria-label={`${product?.name || l.name || 'Product'} output`}>
              <div className="form-grid">
                <div><label>
                  {basket ? `Actual completed ${assemblyName}s` : `Actual good output (${definition?.bom || product?.unpackagedOutput ? 'finished units' : 'selling packages'})`}
                  <input
                    data-output-input
                    aria-invalid={!terminal && !!productionOutputIssue(l)}
                    aria-describedby={!terminal && productionOutputIssue(l) ? `output-${l.id}` : undefined}
                    type="number"
                    min="1"
                    step="1"
                    disabled={!canRecordActuals}
                    value={terminal ? (l.actualYield ?? '') : (l.output ?? '')}
                    onChange={(e) => change(l.id, { output: e.target.value })}
                  />
                </label>
                {!terminal && productionOutputIssue(l) && <small className="warning-text" id={`output-${l.id}`}>{productionOutputIssue(l)}</small>}
                </div>
                <label>
                  Rejected output ({definition?.bom ? 'finished units' : 'selling packages'})
                  <input
                    type="number"
                    min="0"
                    step="1"
                    disabled={!canRecordActuals}
                    value={l.waste || 0}
                    onChange={(e) => change(l.id, { waste: e.target.value })}
                  />
                </label>
                <label>
                  Actual labor (minutes)
                  <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder={String(result?.cost?.laborMinutes || 0)}
                    disabled={!canRecordActuals}
                    value={
                      terminal
                        ? (snapshot?.laborMinutes ?? '')
                        : (l.laborMinutes ?? '')
                    }
                    onChange={(e) =>
                      change(l.id, { laborMinutes: e.target.value })
                    }
                  />
                </label>
                <label>
                  Waste reason
                  <input
                    value={l.wasteReason || ''}
                    disabled={!canRecordActuals}
                    onChange={(e) =>
                      change(l.id, { wasteReason: e.target.value })
                    }
                  />
                </label>
              </div>
              <label>
                Product-specific notes
                <textarea
                  value={l.note || ''}
                  disabled={!canEdit}
                  onChange={(e) => change(l.id, { note: e.target.value })}
                />
              </label>
            </section>}
            {terminal ? (
              <>
                <p>
                  Actual locked cost: {money(l.historicalCost || 0)} · labor{' '}
                  {money(snapshot?.labor || 0)} · overhead{' '}
                  {money(snapshot?.overhead || 0)} · packaging{' '}
                  {money(snapshot?.packagingCost || 0)}
                </p>
                {(Array.isArray(l.usage) ? l.usage : []).map((u: Item) => (
                  <p key={u.id}>
                    {u.name}: {u.quantity} {u.unit} consumed · {money(u.cost)}
                  </p>
                ))}
              </>
            ) : (
              <>
                <details><summary>Cost estimate and calculation</summary><p>
                  Estimated cost:{' '}
                  {result
                    ? result.costKnown
                      ? money(result.estimate)
                      : `Incomplete · known estimated subtotal ${money(result.estimate)}`
                    : 'Complete setup'}
                  {result?.cost &&
                    ` · labor ${money(result.cost.labor)} · overhead ${money(result.cost.overhead)}`}
                  {result?.error && <span role="status">{result.error}</span>}.
                  Actual costs lock at finalization.
                </p></details>
                {result?.requirements && (
                  <details data-material-fields open={started && result.requirements.some((requirement: Item) => requirement.source?.prepared)}>
                    <summary>
                      Product requirements and actual material usage
                    </summary>
                    {result.requirements.map((r: Item) => (
                      <div key={r.id}>
                        <p>
                          {r.name}: {Number(r.quantity).toFixed(3)} {r.unit}{' '}
                          required
                        </p>
                        {r.kind === 'ingredient' && r.tracked && (
                          <PrepStockSourceSelect
                            ingredient={state.ingredients.find((i) => i.id === r.itemId)}
                            lots={state.lots}
                            requirement={r.source.prepared}
                            requiredQuantity={r.quantity}
                            value={l.prepSources?.[r.itemId]}
                            change={(source) => change(l.id, {
                              prepSources: { ...l.prepSources, [r.itemId]: source },
                            })}
                            disabled={!canRecordActuals}
                          />
                        )}
                        {r.kind === 'ingredient' &&
                          r.source.ingredientId &&
                          (definition?.bom ||
                            !definition?.product.packagingLines?.some(
                              (p: Item) => p.ingredientId === r.itemId,
                            )) && (
                            <div className="form-grid">
                              <label>
                                Actual {r.name} use ({r.unit})
                                <input
                                  type="number"
                                  min="0"
                                  step="any"
                                  disabled={!canRecordActuals}
                                  value={l.usage?.[r.itemId] ?? ''}
                                  placeholder={String(
                                    r.quantity -
                                      Number(l.materialWaste?.[r.itemId] || 0),
                                  )}
                                  onChange={(e) =>
                                    change(l.id, {
                                      usage: {
                                        ...l.usage,
                                        [r.itemId]:
                                          e.target.value === ''
                                            ? undefined
                                            : e.target.value,
                                      },
                                    })
                                  }
                                />
                              </label>
                              <label>
                                {r.name} material waste ({r.unit})
                                <input
                                  type="number"
                                  min="0"
                                  step="any"
                                  disabled={!canRecordActuals}
                                  value={l.materialWaste?.[r.itemId] ?? 0}
                                  onChange={(e) =>
                                    change(l.id, {
                                      materialWaste: {
                                        ...l.materialWaste,
                                        [r.itemId]: e.target.value,
                                      },
                                    })
                                  }
                                />
                              </label>
                            </div>
                          )}
                      </div>
                    ))}
                  </details>
                )}
                {canEdit && (
                  <details open={!started}><summary>Product setup actions</summary><div className="button-row">
                    <button
                      type="button"
                      className="btn secondary"
                      disabled={busy}
                      onClick={() => {
                        if (
                          hasActuals(l) &&
                          !window.confirm(
                            'Remove this product and its entered actual output and material usage?',
                          )
                        )
                          return
                        setLines(lines.filter((item) => item.id !== l.id))
                        setDirty(true)
                        setReview(false)
                      }}
                    >
                      Remove product
                    </button>
                    {product && (
                      <button
                        type="button"
                        className="btn secondary"
                        onClick={() => {
                          if (
                            !dirty ||
                            window.confirm(
                              'Discard unsaved run changes and open product setup? Save first to continue editing this run later.',
                            )
                          )
                            edit('product', product)
                        }}
                      >
                        Edit product setup
                      </button>
                    )}
                  </div></details>
                )}
              </>
            )}
          </fieldset>
        )
      })}
      {canEdit && !reviewing && (!basket || managed) && (
        <button
          type="button"
          className={started ? 'text-button' : 'btn secondary'}
          onClick={() => {
            setLines([...lines, blank()])
            setDirty(true)
            setReview(false)
          }}
        >
          {managed ? 'Add basket' : 'Add product'}
        </button>
      )}
      {!terminal && !reviewing && (
        <details open={!started}>
          <summary>{managed ? 'Whole-run ingredient and material pull list' : 'Combined material requirements'}</summary>
          {!!shortages.length && <button type="button" className="btn secondary production-resolve-button" onClick={showShortageList}>Resolve shortages · {shortages.length}</button>}
          <p>
            Preview only: no stock reserved, consumed or received before
            finalization. Current stock is shared with other work.
          </p>
          {setupError && <p role="status">{setupError}</p>}
          {calculation && (
            <>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Material</th>
                      <th>Total required</th>
                      <th>Available</th>
                      <th>Status</th>
                      <th>Cost per matching unit / basis</th>
                      <th>Estimated cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(pull ? pull.requirements.filter((entry) => entry.kind === 'ingredient') : calculation.requirements).map((r) => (
                      <tr key={r.id}>
                        <td>{r.name}</td>
                        <td>
                          {Number(r.quantity).toFixed(3)} {r.unit}
                        </td>
                        <td>
                          {r.tracked
                            ? `${r.available} ${r.unit}`
                            : 'Not tracked'}
                        </td>
                        <td>
                          {r.tracked && r.quantity > r.available + 1e-8
                            ? `${Number((r.quantity - r.available).toFixed(6))} ${r.unit} short${shortages.some((entry) => entry.itemId === r.itemId && entry.warning) ? ' · warning only' : ''}`
                            : 'Available'}
                        </td>
                        <td>
                          {r.costKnown
                            ? `${money(r.unitCost)} / ${r.unit}`
                            : r.costReason}
                          <div>
                            <small>{r.costBasis}</small>
                          </div>
                          {r.costKnown && !r.inventoryCostKnown && (
                            <div>
                              <small>
                                Finalization requires recorded inventory
                                valuation.
                              </small>
                            </div>
                          )}
                          <details>
                            <summary>Cost source</summary>
                            <p>
                              Reference: {r.itemId}
                              {r.recipeId
                                ? ` · Recipe/design: ${r.recipeId}`
                                : ''}
                            </p>
                          </details>
                          {!r.costKnown && (
                            <a href="#Products/All%20Products">
                              Review product and material costs
                            </a>
                          )}
                        </td>
                        <td>{r.costKnown ? money(r.cost) : 'Unavailable'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p>
                {calculation.costKnown
                  ? 'Run estimated cost: '
                  : 'Incomplete · Known estimated subtotal: '}
                {money(calculation.total)}
              </p>
              {managed && ownedWork.flatMap(({ line }) => combinedProductionRequirements([line], state).products.flatMap((entry) => 'basketPrep' in entry && Array.isArray(entry.basketPrep) ? entry.basketPrep.map((prep: Item, index) => <p key={`${line.id}:${prep.id}:${index}`}>Make in run: {Number(prep.quantity.toFixed(6))} {prep.unit} {prep.name} for {line.name}. Its raw inputs are included above.</p>) : []))}
              <p>
                Finished components use recorded inventory valuation when
                available; otherwise the current All Products estimate is
                labeled above. These bases can differ. Basket assembly consumes
                finished packages, without charging their ingredients again.
              </p>
            </>
          )}
          <p>
            Labor and overhead use each line’s existing scaled recipe/BOM policy
            once. There are no additional shared run charges. Enter each
            product’s portion of shared labor in its actual minutes; do not
            repeat the full run time on every line.
          </p>
        </details>
      )}
      {reviewing && (
        <section className="calculation-box" aria-label="Finalization review">
          <h3>Finalization review</h3>
          {lines.map((l) => (
            <p key={l.id}>
              {state.products.find((p) => p.id === l.productId)?.name}:{' '}
              {l.output} {basket ? `completed ${assemblyName}s` : l.definition?.bom || l.definition?.product?.unpackagedOutput ? 'good finished units' : 'good selling packages'} to receive ·{' '}
              {l.waste || 0} rejected · estimated cost{' '}
              {money(
                calculation?.products.find((p) => p.line.id === l.id)
                  ?.estimate || 0,
              )}
            </p>
          ))}
          <h4>{basket ? 'Finished contents and outer supplies to consume' : 'Materials to consume'}</h4>
          <ul>{calculation?.requirements.map((requirement) => <li key={requirement.id}>
            {requirement.name}: {requirement.quantity} {requirement.unit}{requirement.source?.prepared ? ' from prepared stock' : ''} · {requirement.costKnown ? money(requirement.cost) : 'Cost needs review'}
          </li>)}</ul>
          {basket && <p>Additional assembly labor: {money(calculation?.products[0]?.cost?.labor || 0)}. Component valuation already includes its production costs.</p>}
          <p><strong>Estimated at recorded costs: {calculation?.costKnown ? money(calculation.total) : 'Incomplete'}</strong></p>
          <p>
            Finalization rechecks stock, receives good output, consumes the materials once and locks the actual costs and usage.
          </p>
        </section>
      )}
      {terminal && (
        <>
          <p>
            {status === 'completed' && finalRun?.basketOverride?.posted === false
              ? `Finalized without posting stock. Reason: ${finalRun.basketOverride.reason}`
              : status === 'completed'
              ? `Finalized ${finalRun?.completedAt || ''} by ${finalRun?.finalizedBy || 'recorded operator'}. Actual run cost: ${money(finalRun?.historicalCost || 0)}.`
            : basket ? 'Basket cancelled. Any linked component production remains as recorded; no component stock was reversed.' : 'Cancelled. No stock was posted.'}
          </p>
          <p>
            Posted quantities, usage and costs are read-only. Corrections use
            linked adjustments or a whole-run reversal where supported.
          </p>
          {!!finalRun?.componentBatches?.length && <details open>
            <summary>Component batches and ingredient usage</summary>
            {finalRun.componentBatches.map((component: Item) => <details key={component.id}>
              <summary>{component.name} · {component.actualYield} made · {money(component.historicalCost)} · {lines.find((line) => line.id === component.basketLineId)?.name}</summary>
              <p>Batch {component.batchPostingId} · Run {component.runId} · {component.definition?.recipe ? `Recipe ${component.definition.recipe.name} · ${component.definition.recipe.updatedAt || component.definition.recipe.version || 'pinned recipe snapshot'} · yield ${component.definition.recipe.yield} ${component.definition.recipe.yieldUnit}` : 'Pinned material design'}</p>
              {component.basketPrep?.map((prep: Item, index: number) => <p key={`${prep.id}:${index}`}>{Number(prep.quantity.toFixed(6))} {prep.unit} {prep.name} made from its pinned sub-recipe.</p>)}
              <ul>{component.usage?.map((entry: Item) => <li key={entry.id}>{entry.name}: {Number(entry.quantity.toFixed(6))} {entry.unit} · {money(entry.cost)}</li>)}</ul>
            </details>)}
          </details>}
          {lines.flatMap((line) => (line.linkedComponentBatches || []).map((source: Item) => <p key={`${line.id}:${source.runId}:${source.lineId}`}>{line.name}: {source.quantity} packages from {source.name}{openLinkedRun && <button type="button" className="text-button" onClick={() => { const sourceRun = state.batches.find((entry) => entry.id === source.runId); if (sourceRun) openLinkedRun(sourceRun) }}>View component run</button>}</p>))}
          {finalRun?.basketPosting && state.ledger.some((entry) => entry.batchId === id && entry.type === 'basket_reversal') && <p>Stock posting reversed. {state.ledger.find((entry) => entry.batchId === id && entry.type === 'basket_reversal')?.reason}</p>}
          {!!finalRun?.basketPosting?.balances?.some((balance: Item) => balance.table === 'ingredients' && Number(state.ingredients.find((entry) => entry.id === balance.id)?.quantity) < 0) && <details>
            <summary>Negative stock to reconcile</summary>
            <ul>{finalRun.basketPosting.balances.flatMap((balance: Item) => { const item = balance.table === 'ingredients' && state.ingredients.find((entry) => entry.id === balance.id && Number(entry.quantity) < 0); return item ? [<li key={item.id}>{item.name}: {item.quantity} {item.unit} · <a href="#Inventory">Open inventory</a></li>] : [] })}</ul>
          </details>}
          {['Owner', 'Manager'].includes(role) && (
            <button type="button" className="btn secondary" onClick={duplicate}>
              Duplicate as new draft
            </button>
          )}
        </>
      )}
      {status === 'completed' &&
        ['Owner', 'Manager'].includes(role) &&
        (finalRun?.basketPosting ? !state.ledger.some((entry) => entry.batchId === id && entry.type === 'basket_reversal') : lines.every((l) => l.definition?.product?.workflow === 'handmade')) && (
          <section>
            <label>
              Reason for whole-run reversal
              <input
                value={reversalReason}
                onChange={(e) => setReversalReason(e.target.value)}
              />
            </label>
            <p>
              Reversal removes all original output and restores recorded
              materials. Later output movements block reversal. The finalized
              record remains locked.
            </p>
            <button
              type="button"
              className="btn secondary"
              disabled={busy || !reversalReason.trim()}
              onClick={() => act('productionReverse')}
            >
              Reverse production run
            </button>
          </section>
        )}
      {!!finalRun?.auditTrail?.length && (
        <details>
          <summary>Run audit history</summary>
          {finalRun.auditTrail.map((entry: Item, index: number) => (
            <p key={index}>
              {entry.at} · {entry.event} · {entry.actor}
              {entry.revision ? ` · revision ${entry.revision}` : ''}
              {entry.reason ? ` · ${entry.reason}` : ''}
              {entry.prior?.status ? ` · Before: ${entry.prior.status}, revision ${entry.prior.revision}` : ''}
            </p>
          ))}
        </details>
      )}
      {terminal && error && <FormErrorNotice message={error} />}
      {!terminal && basketPreview && <section ref={stockPreviewRef} className="calculation-box production-shortages-preview" aria-label="Stock movement preview">
        <h3 tabIndex={-1}>Confirm stock movements</h3>
        <p>These movements post together and finalize the run. Negative ingredient balances need reconciliation after posting.</p>
        <div className="table-scroll"><table><thead><tr><th>Item</th><th>Movement</th><th>Quantity</th><th>Value</th><th>After run</th></tr></thead><tbody>
          {basketPreview.movements.map((movement) => <tr key={movement.id}>
            <td>{movement.name}</td><td>{movement.type === 'production_receipt' ? 'Finished stock in' : movement.type === 'assembly_consumption' ? 'Finished stock out for packing' : 'Ingredient/material used'}</td>
            <td>{movement.quantity > 0 ? '+' : ''}{Number(movement.quantity.toFixed(6))} {movement.unit}</td><td>{money(movement.amount)}</td><td>{Number(movement.resultingQuantity.toFixed(6))} {movement.unit}{movement.resultingQuantity < 0 && <strong className="warning-text"> · Negative stock</strong>}</td>
          </tr>)}
        </tbody></table></div>
        <div className="actions"><button type="button" className="btn" disabled={busy || dirty} onClick={() => void act('productionComplete', 'completed', false, overrideOpen)}>Confirm and post stock</button><button type="button" className="btn secondary" onClick={() => setBasketPreview(undefined)}>Back without posting</button></div>
      </section>}
      {!terminal && basket && canEdit && savedPlan && <details open={overrideOpen} onToggle={(event) => {
        if (event.currentTarget.open !== overrideOpen) { setOverrideOpen(event.currentTarget.open); setBasketPreview(undefined) }
      }}>
        <summary>Finalize a past or externally fulfilled basket</summary>
        <p>Posting stock after manually adjusting inventory can double count. Choose the no-post option to close the run without moving stock or recording costs.</p>
        <label><input type="checkbox" checked={fulfilledOutside} onChange={(event) => { setFulfilledOutside(event.target.checked); setBasketPreview(undefined) }} /> Fulfilled outside this app</label>
        <label>Override reason<input value={overrideReason} maxLength={2000} onChange={(event) => { setOverrideReason(event.target.value); setBasketPreview(undefined) }} /></label>
        <div className="actions"><button type="button" className="btn secondary" disabled={busy || !overrideReason.trim()} onClick={() => void act('productionBasketClose')}>Finalize without posting stock</button>
          <button type="button" className="btn secondary" disabled={busy || !overrideReason.trim() || dirty || outputMissing} onClick={() => void act('productionBasketPreview', status, false, true)}>Record output and post stock</button></div>
      </details>}
      {!terminal && (
        <div className="production-step-actions">
          {started && blockers.length > 0 && <div className="calculation-box" aria-label="Requirements before finalization">
            <strong>Before you can finalize</strong><ul>{blockers.map((issue) => <li key={issue}>{issue}</li>)}</ul>
            {outputMissing && <button type="button" className="text-button" onClick={focusOutput}>Enter output</button>}
            {!outputMissing && calculation?.requirements.length ? <button type="button" className="text-button" onClick={focusMaterials}>Review material usage or allocation</button> : null}
          </div>}
          {!started && startIssues.length > 0 && <div className="calculation-box"><strong>Before you can start</strong><ul>{startIssues.map((issue) => <li key={issue}>{issue}</li>)}</ul></div>}
          <FormErrorNotice message={error} />
          <div className="button-row">
          {!started && canEdit && (
            <>
              <button
                type="button"
                className={currentStep === 1 ? 'btn' : 'btn secondary'}
                disabled={busy}
                onClick={() => lines.length ? act('productionSave', 'draft', basket) : setError('Add a product before saving the plan.')}
              >
                {basket ? `Save ${assemblyName} & component plan` : 'Save plan'}
              </button>
              {currentStep === 2 && !!reviewPending.length && <p>Review the basket contents checklist before starting.</p>}
              {currentStep === 2 && !startIssues.length && !reviewPending.length && <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={() => act('productionSave', 'scheduled')}
              >
                {basket ? `Start ${assemblyName} plan` : 'Start run'}
              </button>}
            </>
          )}
          {started && !reviewing && canRecordActuals && (dirty || blockers.length > 0) && (
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => {
                if (outputMissing) {
                  setError('Enter actual good output for each product before saving output.')
                  focusOutput()
                } else void act(canEdit ? 'productionSave' : 'productionRecordActuals')
              }}
            >
              {managed ? 'Save actuals as draft' : basket ? `Save actual ${assemblyName}s` : 'Save output'}
            </button>
          )}
          {started && !reviewing && canEdit && basket && <button type="button" className="btn secondary" disabled={busy} onClick={() => void act('productionSave', status, true)}>Save {assemblyName} &amp; component plan</button>}
          {started && managed && canFinalize && !blockers.length && !dirty && !basketPreview && !overrideOpen && <button type="button" className="btn" disabled={busy} onClick={() => void act('productionBasketPreview')}>Record output and post stock</button>}
          {started && !managed && canFinalize && !blockers.length && !dirty && (
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => {
                if (reviewing) void act('productionComplete')
                else {
                  setReview(true)
                  requestAnimationFrame(() => headingRef.current?.focus())
                }
              }}
            >
              {reviewing ? 'Finalize production' : 'Review & finalize'}
            </button>
          )}
          {reviewing && <button type="button" className="btn secondary" disabled={busy} onClick={() => setReview(false)}>{basket ? 'Back to packing' : 'Back to output'}</button>}
          {canEdit && !reviewing && savedPlan && (
            <button
              type="button"
              className="btn secondary"
              disabled={busy}
              onClick={() => {
                if (
                  window.confirm(basket ? 'Cancel this basket? Linked runs stay open or completed as recorded. Posted components stay in stock; nothing is reversed.' : 'Cancel this run? No stock has been posted.')
                )
                  void act('productionCancel')
              }}
            >
              Cancel run
            </button>
          )}
          </div>
        </div>
      )}
      {!terminal && (
        <p>
          {dirty
            ? 'Unsaved changes. Save before closing or reviewing finalization.'
            : 'Saved runs can be reopened from the board.'}
        </p>
      )}
    </div>
  )
}
