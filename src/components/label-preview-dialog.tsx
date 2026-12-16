import { LabelSourceAllergenReview, type ReviewMutation } from './label-ingredient-review'
import { labelPrintingAllowed, useLabelPrintingAllowed } from '@/lib/label-print-access'
import { checkLabelSet, labelOutputIssues, printWarning } from '@/lib/label-check'
import {
  labelSide,
  labelSides,
  labelSetPlan,
  validateLabelRunContent,
  type LabelSide,
} from '@/lib/label-sets'
import { LabelSetControls } from './label-set-controls'
import { withLibraryArtwork } from '@/lib/artwork-library'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { inlineLabelSvg, loadLabelFitMetrics } from '@/lib/label-client-export'
import {
  Minus,
  Pencil,
  Plus,
  Printer,
  StickyNote,
  TriangleAlert,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from './ui/dialog'
import { LabelCanvas } from './label-studio'
import { RollArtworkPreview } from './label-print-media'
import {
  LabelPrintOptions,
  labelOutputBlocker,
  outputFailureStatus,
  printerSelection,
  recordLabelPrintTiming,
  runLabelOutput,
} from './label-print-workflow'
import { workspaceFonts, type LabelFont } from '@/lib/label-font-catalog'
import {
  resolveLabelData,
  type LabelData,
  type LabelDocument,
  type LabelSource,
} from '@/lib/label-studio'
import { defaultSheet, type SheetLayout } from '@/lib/label-print-layout'
import { mergeLabelWorkspace } from '@/lib/label-persistence'
import { labelsForProduct } from '@/lib/saved-labels'
import { assignedLabel, missingLabelFields } from '@/lib/label-preview'
import type { Item, Workspace } from '@/lib/domain'
import './label-preview.css'
import { applyPrintValues } from '@/lib/label-print-values'
import { LabelPrintTimeFields, blankPrintTime, printTimeError, printTimeJobs, type PrintTimeState } from './label-print-time-fields'

const inches = (pt: number) => (pt / 72).toFixed(2)
const millimetres = (pt: number) => Math.round((pt / 72) * 25.4)
const PX_PER_PT = 96 / 72

/**
 * Read-only preview of the label design assigned to a product, populated with
 * that product's data. Opening, zooming and closing never save anything.
 */
export function LabelPreviewDialog({
  open,
  onOpenChange,
  product,
  workspace: w,
  ready,
  role,
  onWorkspace,
  onEditLabel,
  onCreateLabel,
  labelId,
  onReviewAllergens,
  initialCopies,
  header,
}: {
  /** Prefilled label count, e.g. the quantity made in a production run. */
  initialCopies?: number
  /** Extra content above the preview, e.g. a production label queue. */
  header?: ReactNode
  open: boolean
  onOpenChange: (open: boolean) => void
  product: Item
  labelId?: string
  workspace: Workspace
  ready: boolean
  role: string
  onWorkspace: (workspace: Workspace) => void
  onEditLabel: (labelId: string) => void
  onCreateLabel: () => void
  onReviewAllergens?: ReviewMutation
}) {
  const labelPrinting = useLabelPrintingAllowed()
  const initialAssignment = assignedLabel(w, product, labelId)
  const initialDocument =
    initialAssignment.status === 'ok' ? initialAssignment.design : null
  const [parts, setParts] = useState<'both' | LabelSide>(
    initialDocument?.printSettings?.parts || 'both',
  )
  const [order, setOrder] = useState<'grouped' | 'paired'>(
    initialDocument?.printSettings?.order || 'grouped',
  )
  const [runIndex, setRunIndex] = useState(0)
  // Unchecked by default; reset whenever a different label is selected.
  const [reviewedFor, setReviewedFor] = useState('')
  const [backUrl, setBackUrl] = useState('')
  const [selectedId, setSelectedId] = useState(labelId || '')
  const [zoom, setZoom] = useState(1)
  const [fit, setFit] = useState(1)
  const [copies, setCopies] = useState(
    initialCopies || initialDocument?.printSettings?.copies || 1,
  )
  const [printTime, setPrintTime] = useState<PrintTimeState>(blankPrintTime)
  const [layout, setLayout] = useState<SheetLayout>(
    initialDocument?.printSettings?.layout || defaultSheet,
  )
  const [printingMethod, setPrintingMethod] = useState(
    initialDocument?.printSettings?.printingMethod || 'browser',
  )
  const [busy, setBusy] = useState(false)
  const printBusy = useRef(false)
  const [printCancel, setPrintCancel] = useState<AbortController>()
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [fontMetricsVersion, setFontMetricsVersion] = useState(0)
  const [rendered, setRendered] = useState({ key: '', url: '', error: '' })
  const stage = useRef<HTMLDivElement>(null)
  const latest = useRef(w)
  useEffect(() => {
    latest.current = w
  }, [w])
  const canEdit = ready && ['Owner', 'Manager'].includes(role)
  const assignment = assignedLabel(w, product, selectedId || undefined)
  const savedDesign = assignment.status === 'ok' ? assignment.design : null
  // A structurally broken saved design is reported as a rendering error.
  const design = useMemo(() => {
    if (!savedDesign) return { doc: null, error: '' }
    const size = (v: unknown) => Number.isFinite(v) && Number(v) > 0
    if (
      !size(savedDesign.width) ||
      !size(savedDesign.height) ||
      !Array.isArray(savedDesign.elements)
    )
      return {
        doc: null,
        error: 'The saved design has no valid size or element list.',
      }
    return { doc: savedDesign, error: '' }
  }, [savedDesign])
  const doc: LabelDocument | null = design.doc
  const customFonts = useMemo(
    () => workspaceFonts(w.font_assets),
    [w.font_assets],
  )
  const brandId =
    doc?.workflowVersion === 1 ? doc.brandId || '' : w.brand_kits?.[0]?.id || ''
  const brand = (w.brand_kits || []).find((b) => b.id === brandId)
  const source: LabelSource = useMemo(
    () =>
      doc?.workflowVersion === 1 && doc.source
        ? doc.source
        : { kind: 'product', id: product.id },
    [product.id, doc],
  )
  const baseData = useMemo(
    () => resolveLabelData(w, source, brand, doc?.ingredientMerge, undefined, doc?.id),
    [w, source, brand, doc],
  )
  const printJobs = printTimeJobs(doc, printTime, copies)
  const printTimeIssue = printTimeError(doc, printTime)
  const data = useMemo(
    () => applyPrintValues(baseData, printJobs[0].printValues),
    [baseData, JSON.stringify(printJobs[0].printValues)],
  )
  const assets = useMemo(
    () => withLibraryArtwork(w.graphic_assets),
    [w.graphic_assets],
  )
  const validation = useMemo(() => {
    try {
      const checks = doc ? checkLabelSet(doc, data, assets, customFonts) : []
      return {
        checks,
        issues: checks.map(
          (i) => `${i.group}${i.side ? ` · ${i.side === 'front' ? 'Front' : 'Back'}` : ''}: ${i.message}`,
        ),
        missing: doc
          ? labelSides(doc).flatMap((side) =>
              missingLabelFields(labelSide(doc, side), data).map((field) =>
                doc.format === 'front-back' ? `${side}: ${field}` : field,
              ),
            )
          : [],
        error: '',
      }
    } catch (failure) {
      return {
        issues: [],
        checks: [],
        missing: [],
        error:
          (failure as Error).message || 'The saved label design is incomplete.',
      }
    }
  }, [doc, data, assets, customFonts, fontMetricsVersion])
  const { issues, missing } = validation
  const renderKey = JSON.stringify([
    doc,
    data,
    assets,
    customFonts,
    fontMetricsVersion,
  ])
  const rendering =
    rendered.key !== renderKey || (!rendered.url && !rendered.error)
  const renderError =
    validation.error || (rendered.key === renderKey ? rendered.error : '')
  let setBlock = ''
  let runDocument = doc
  let runCopies = copies
  let firstRunSide = 'front'
  let outputIssues = issues
  if (doc) {
    try {
      if (doc.format === 'front-back') {
        const plan = labelSetPlan(doc, copies, parts, order)
        const run = plan.runs[runIndex]
        if (!run) throw new Error('Choose a print run.')
        runDocument = run.document
        runCopies = run.sequence.length
        firstRunSide = run.sequence[0]
        outputIssues = labelOutputIssues(doc, data, run.sequence, validation.checks)
        validateLabelRunContent(doc, data, run.sequence)
      } else {
        outputIssues = labelOutputIssues(doc, data, ['front'], validation.checks)
        validateLabelRunContent(doc, data, ['front'])
      }
    } catch (error) {
      setBlock = (error as Error).message
    }
  }
  const { printerProfiles, selectedPrinter } = printerSelection(w, printingMethod, runDocument)
  const printBlocked =
    setBlock ||
    (renderError
      ? renderError
      : rendering
        ? 'Waiting for label fonts, images and rendering.'
        : !canEdit
          ? ready
            ? 'Only an Owner or Manager can print labels.'
            : 'Printing is available after your oven connects.'
          : doc
            ? labelOutputBlocker({
                type: 'print',
                doc: runDocument!,
                copies: runCopies,
                layout,
                selectedPrinter,
                printingMethod,
              })
            : null)

  useEffect(() => {
    const [document, snapshot, images, fonts] = JSON.parse(renderKey) as [
      LabelDocument | null,
      LabelData,
      Item[],
      LabelFont[],
    ]
    if (!open || !document || validation.error) return
    let cancelled = false
    let url = ''
    let back = ''
    const timeout = setTimeout(() => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
      setRendered({
        key: renderKey,
        url: '',
        error:
          'Label fonts or images did not finish loading. Close and reopen the preview to try again.',
      })
    }, 25000)
    async function prepare() {
      try {
        if (await loadLabelFitMetrics(document!, snapshot, fonts)) {
          if (!cancelled) setFontMetricsVersion((n) => n + 1)
          return
        }
        const markup = renderToStaticMarkup(
          <LabelCanvas
            document={labelSide(document!, 'front')}
            data={snapshot}
            assets={images}
          />,
        )
        const svg = new DOMParser().parseFromString(markup, 'image/svg+xml')
          .documentElement as unknown as SVGSVGElement
        const prepared = await inlineLabelSvg(svg, document!, images, fonts)
        url = URL.createObjectURL(
          new Blob([new XMLSerializer().serializeToString(prepared)], {
            type: 'image/svg+xml',
          }),
        )
        const image = new Image()
        image.src = url
        await image.decode()
        if (document!.format === 'front-back') {
          const backDocument = labelSide(document!, 'back')
          const backMarkup = renderToStaticMarkup(
            <LabelCanvas
              document={backDocument}
              data={snapshot}
              assets={images}
            />,
          )
          const backSvg = new DOMParser().parseFromString(
            backMarkup,
            'image/svg+xml',
          ).documentElement as unknown as SVGSVGElement
          const preparedBack = await inlineLabelSvg(
            backSvg,
            backDocument,
            images,
            fonts,
          )
          back = URL.createObjectURL(
            new Blob([new XMLSerializer().serializeToString(preparedBack)], {
              type: 'image/svg+xml',
            }),
          )
          const backImage = new Image()
          backImage.src = back
          await backImage.decode()
        }
        if (!cancelled) {
          setBackUrl(back)
          setRendered({ key: renderKey, url, error: '' })
        }
      } catch (failure) {
        if (!cancelled)
          setRendered({
            key: renderKey,
            url: '',
            error:
              (failure as Error).message || 'The label could not be rendered.',
          })
      } finally {
        clearTimeout(timeout)
        if (cancelled && url) URL.revokeObjectURL(url)
      }
    }
    void prepare()
    return () => {
      cancelled = true
      clearTimeout(timeout)
      if (url) URL.revokeObjectURL(url)
      if (back) URL.revokeObjectURL(back)
    }
    // The key includes the full design, populated data, image assets and fonts.
    // Print-job bookkeeping changes do not reload the preview.
  }, [open, renderKey, validation.error])

  function changeOpen(next: boolean) {
    if (busy) return
    if (!next) {
      setZoom(1)
      setStatus('')
      setError('')
    }
    onOpenChange(next)
  }

  useEffect(() => {
    const element = stage.current
    if (!element || !doc) return
    const measure = () => {
      const width = element.clientWidth - 48,
        height = element.clientHeight - 48
      if (width <= 0 || height <= 0) return
      setFit(
        Math.min(
          width / (doc.width * PX_PER_PT),
          height / (doc.height * PX_PER_PT),
          3,
        ),
      )
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [doc, open])

  async function request(action: string, payload: Record<string, unknown>, signal?: AbortSignal) {
    const scope = latest.current.settings[0]?.labelEditorScope
    const response = await fetch('/api/workspace', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action,
        data: {
          ...payload,
          expectedScope: scope,
        },
      }),
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(25000)]) : AbortSignal.timeout(25000),
    })
    const result = await response.json()
    if (!response.ok)
      throw new Error(result.error || 'The request failed. Try again.')
    if (!result.workspace)
      throw new Error('The server response is incomplete. Try again.')
    if (scope !== latest.current.settings[0]?.labelEditorScope)
      throw new Error('The oven changed. Reopen the label preview before printing.')
    if (result.preparedLabel && action === 'labelPrint') return result.workspace as Workspace
    const merged = mergeLabelWorkspace(latest.current, result.workspace)
    latest.current = merged
    onWorkspace(merged)
    return merged
  }

  async function print() {
    if (!labelPrintingAllowed() || !doc || printBusy.current || reviewedFor !== doc.id) return
    const scope = latest.current.settings[0]?.labelEditorScope
    printBusy.current = true
    const controller = selectedPrinter?.method !== 'qz' ? new AbortController() : undefined
    setPrintCancel(controller)
    setBusy(true)
    setError('')
    try {
      for (const [index, job] of printJobs.entries()) {
      const jobData = applyPrintValues(baseData, job.printValues)
      if (printJobs.length > 1) setStatus(`Label group ${index + 1} of ${printJobs.length}`)
      await runLabelOutput({
        type: 'print',
        doc,
        source,
        brandId,
        copies: job.copies,
        printValues: job.printValues,
        layout,
        selectedPrinter,
        printingMethod,
        customFonts,
        parts,
        order,
        runIndex,
        preview: {
          sides:
            doc.format === 'front-back'
              ? Object.fromEntries(
                  labelSides(doc).map((side) => [
                    side,
                    renderToStaticMarkup(
                      <LabelCanvas
                        document={labelSide(doc, side)}
                        data={jobData}
                        assets={assets}
                      />,
                    ),
                  ]),
                )
              : undefined,
          markup: renderToStaticMarkup(
            <LabelCanvas document={doc} data={jobData} assets={assets} />,
          ),
        },
        request,
        render: (document, snapshot, jobAssets) =>
          renderToStaticMarkup(
            <LabelCanvas
              document={document}
              data={snapshot}
              assets={jobAssets}
            />,
          ),
        signal: controller?.signal,
        timing: recordLabelPrintTiming,
        setStatus: (stage) => {
          if (stage.startsWith('Opening')) setPrintCancel(undefined)
          setStatus(stage)
        },
        onWorkspace,
        onBrowserJob: (job) => {
          const current = latest.current
          if (scope !== current.settings[0]?.labelEditorScope || current.label_print_jobs?.some((entry) => entry.id === job.id)) return
          const next = { ...current, label_print_jobs: [...(current.label_print_jobs || []), job] }
          latest.current = next
          onWorkspace(next)
        },
      })
      }
    } catch (e) {
      if (controller?.signal.aborted) setStatus('Print preparation canceled. Your label is unchanged.')
      else {
        setError((e as Error).message)
        setStatus(outputFailureStatus('print'))
      }
    } finally {
      setPrintCancel(undefined)
      printBusy.current = false
      setBusy(false)
    }
  }

  const scale = fit * zoom
  const designs = labelsForProduct(w, product)
  const labelCanvas = doc && (
    <div
      className="label-preview-paper"
      style={{
        width: doc.width * PX_PER_PT * scale,
        height: doc.height * PX_PER_PT * scale,
        borderRadius: doc.round ? '50%' : undefined,
      }}
    >
      <img src={rendered.url} alt={`Populated label for ${product.name}`} />
    </div>
  )

  let body: ReactNode
  if (!ready && !w.label_templates?.length) {
    body = (
      <div className="label-preview-state" role="status">
        <StickyNote size={22} />
        <h3>Loading label designs…</h3>
        <p>The preview appears once your oven’s saved labels have loaded.</p>
      </div>
    )
  } else if (assignment.status === 'none') {
    body = (
      <div className="label-preview-state">
        <StickyNote size={22} />
        <h3>No labels linked yet</h3>
        <p>
          Create a label and choose {product.name}, or duplicate an existing
          label.
        </p>
      </div>
    )
  } else if (assignment.status === 'missing') {
    body = (
      <div className="label-preview-state" role="alert">
        <TriangleAlert size={22} />
        <h3>Assigned label design is unavailable</h3>
        <p>
          The design assigned to {product.name} was deleted or is no longer in
          this oven. No other design was substituted.
        </p>
      </div>
    )
  } else if (design.error || !doc) {
    body = (
      <div className="label-preview-state" role="alert">
        <TriangleAlert size={22} />
        <h3>This label could not be rendered</h3>
        <p>{design.error || 'The saved design is incomplete.'}</p>
        <p>The saved design is unchanged. Use Edit Label to correct it.</p>
      </div>
    )
  } else {
    body = (
      <div className="label-preview-layout is-print">
        <div className="label-preview-canvas-column">
          <div className="label-preview-toolbar">
            <span className="eyebrow">
              {doc.name} · {inches(doc.width)} × {inches(doc.height)} in (
              {millimetres(doc.width)} × {millimetres(doc.height)} mm)
            </span>
            <div className="label-preview-zoom" role="group" aria-label="Zoom">
              <button
                className="icon-button"
                aria-label="Zoom out"
                onClick={() => setZoom((z) => Math.max(0.25, z / 1.25))}
              >
                <Minus size={16} />
              </button>
              <button
                className="text-button"
                onClick={() => setZoom(1)}
                aria-label="Fit label to preview"
              >
                Fit · {Math.round(scale * 100)}%
              </button>
              <button
                className="icon-button"
                aria-label="Zoom in"
                onClick={() => setZoom((z) => Math.min(8, z * 1.25))}
              >
                <Plus size={16} />
              </button>
            </div>
          </div>
          <div
            className="label-preview-stage"
            ref={stage}
            aria-label={`Label preview for ${product.name}`}
          >
            {renderError ? (
              <div className="label-preview-state" role="alert">
                <h3>This label could not be rendered</h3>
                <p>{renderError}</p>
                <p>Use Edit Label to correct the saved design.</p>
              </div>
            ) : rendering ? (
              <p role="status">Loading label fonts and images…</p>
            ) : doc.format === 'front-back' ? (
              <div className="label-set-preview">
                {labelSides(doc).map((side) => {
                  const d = labelSide(doc, side)
                  return (
                    <figure key={side}>
                      <figcaption>
                        {side === 'front' ? 'Front' : 'Back'} ·{' '}
                        {inches(d.width)} × {inches(d.height)} in
                      </figcaption>
                      <img
                        style={{
                          width: '100%',
                          aspectRatio: `${d.width}/${d.height}`,
                        }}
                        src={side === 'front' ? rendered.url : backUrl}
                        alt={`${side} label for ${product.name}`}
                      />
                    </figure>
                  )
                })}
              </div>
            ) : (
              labelCanvas
            )}
          </div>
          <p className="table-note">
            This is the design view. Zoom changes only this view, not the
            printed size.
          </p>
        </div>
        <div className="label-preview-side">
          {missing.length > 0 && (
            <div className="label-preview-missing" role="alert">
              <strong>Missing field values</strong>
              <p>
                These fields are empty for {product.name}, so this is not a
                finished label:
              </p>
              <ul>
                {missing.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </div>
          )}
          {!issues.length && <p>No issues found by these checks.</p>}
          {issues.length > 0 && (
            <details className="label-preview-issues">
              <summary>
                Label check · {issues.length} items need attention
              </summary>
              {['Source data', 'Label content', 'Layout'].map((group) => {
                const items = issues.filter(
                  (issue) =>
                    issue.startsWith(group + ':') ||
                    issue.startsWith(group + ' ·'),
                )
                return items.length ? (
                  <section key={group}>
                    <h4>{group}</h4>
                    <ul>
                      {items.map((issue) => (
                        <li key={issue}>
                          <TriangleAlert size={14} />
                          <span>{issue}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null
              })}
            </details>
          )}
          {labelPrinting && doc && (
            <section className="label-preview-print" aria-label="Print setup">
              <h3>Print setup</h3>
              {runDocument &&
                selectedPrinter &&
                layout.mode !== 'sheet' &&
                !setBlock &&
                !rendering &&
                !renderError && (
                <RollArtworkPreview
                  design={runDocument}
                  profile={selectedPrinter}
                >
                  <image
                    width={runDocument.width}
                    height={runDocument.height}
                    href={firstRunSide === 'back' ? backUrl : rendered.url}
                  />
                </RollArtworkPreview>
              )}
              <LabelSetControls
                document={doc}
                products={copies}
                parts={parts}
                setParts={(v) => {
                  setParts(v)
                  setRunIndex(0)
                }}
                order={order}
                setOrder={setOrder}
                runIndex={runIndex}
                setRunIndex={setRunIndex}
              />
              <LabelPrintTimeFields doc={doc} value={printTime} onChange={setPrintTime} defaultWeight={baseData.values['product.netQuantity'] || ''} today={baseData.values['print.today'] || ''} />
              {!!outputIssues.filter(printWarning).length && <details><summary>Print warnings</summary><ul>{outputIssues.filter(printWarning).map((warning, index) => <li key={`${index}:${warning}`}>{warning}</li>)}</ul></details>}
              <LabelPrintOptions
                doc={runDocument || doc}
                printerProfiles={printerProfiles}
                selectedPrinter={selectedPrinter}
                printingMethod={printingMethod}
                setPrintingMethod={setPrintingMethod}
                connected={false}
                copies={copies}
                setCopies={setCopies}
                layout={layout}
                setLayout={setLayout}
              />
              <p className="studio-small-note">
                Match your printer paper size and use actual size / 100%
                scaling. Set driver copies to 1: the document already contains
                the requested labels.
              </p>
            </section>
          )}
          {labelPrinting && printBlocked && (
            <p className="warning-text" role="status">
              Printing blocked: {printBlocked}
            </p>
          )}
          <LabelSourceAllergenReview workspace={w} source={source} data={data} mutate={labelPrinting && canEdit ? onReviewAllergens : undefined} showHint={false} />
        </div>
      </div>
    )
  }

  const designReady = !!doc && !design.error
  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent className="app-dialog wide-dialog label-preview-dialog">
        <header>
          <div className="eyebrow">LABEL PREVIEW · READ-ONLY</div>
          <DialogTitle>Preview Label · {product.name}</DialogTitle>
          <DialogDescription>
            Shows the selected label with its saved product data. Previewing and
            printing never change the product or design.
          </DialogDescription>
        </header>
        {header}
        {designs.length > 1 && (
          <label className="field">
            <span>Linked label</span>
            <select
              aria-label="Linked label"
              value={assignment.status === 'ok' ? assignment.design.id : ''}
              onChange={(event) => {
                setSelectedId(event.target.value)
                const selected = designs.find(
                  (d) => d.id === event.target.value,
                )
                setCopies(selected?.printSettings?.copies || 1)
                setLayout(selected?.printSettings?.layout || defaultSheet)
                setParts(selected?.printSettings?.parts || 'both')
                setOrder(selected?.printSettings?.order || 'grouped')
                setPrintingMethod(
                  selected?.printSettings?.printingMethod || 'browser',
                )
                setRunIndex(0)
                setStatus('')
                setError('')
              }}
            >
              {designs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {body}
        {(status || error) && (
          <p className={error ? 'error-text' : 'table-note'} role="status">
            {error || status}
          </p>
        )}
        {labelPrinting && assignment.status === 'ok' && doc && (
          <label className="studio-print-reviewed">
            <input type="checkbox" checked={reviewedFor === doc.id} onChange={(event) => setReviewedFor(event.target.checked ? doc.id : '')} />
            I reviewed this label and I'm responsible for its accuracy
          </label>
        )}
        <footer className="button-row label-preview-actions">
          {labelPrinting && printCancel && <button type="button" className="btn secondary" onClick={() => printCancel.abort()}>Cancel preparation</button>}
          <button
            className="btn secondary"
            disabled={busy}
            onClick={() => changeOpen(false)}
          >
            Close
          </button>
          {labelPrinting && <button
            className="btn secondary"
            disabled={busy || !canEdit}
            onClick={onCreateLabel}
          >
            Create label
          </button>}
          {labelPrinting && assignment.status === 'ok' && (
            <>
              <button
                className="btn secondary"
                disabled={busy || !canEdit}
                onClick={() => onEditLabel(assignment.design.id)}
              >
                <Pencil size={16} /> Edit Label
              </button>
              <button
                className="btn"
                disabled={!designReady || busy || !!printBlocked || !!printTimeIssue || !doc || reviewedFor !== doc.id}
                onClick={() => void print()}
              >
                <Printer size={16} /> {busy ? 'Preparing…' : 'Print Label'}
              </button>
            </>
          )}
        </footer>
      </DialogContent>
    </Dialog>
  )
}
