import { checkLabelSet, labelOutputIssues, printWarning } from '@/lib/label-check'
import { labelStillMissing } from '@/lib/label-still-missing'
import { applyPrintValues, labelDateFormats, printDateBindings, type LabelDateFormat } from '@/lib/label-print-values'
import { LabelPrintTimeFields, blankPrintTime, printTimeError, printTimeJobs, type PrintTimeState } from './label-print-time-fields'
import { labelPrintingAllowed, useLabelPrintingAllowed } from '@/lib/label-print-access'
import { FormErrorNotice } from './form-error-notice'
import { SectionNavigation } from './section-navigation'
import {
  labelLayout,
  labelSetPlan,
  labelSide,
  labelSides,
  layoutKeys,
  validateLabelRunContent,
  type LabelSide,
} from '@/lib/label-sets'
import {
  LabelSetControls,
  PairedLabelPreview,
  LabelSideNavigation,
} from './label-set-controls'
import { LabelCanvas } from './label-canvas'
import { BusinessLogoCard } from './business-logo'
import { businessLogoAsset } from '@/lib/business-logo'
import { withLibraryArtwork } from '@/lib/artwork-library'
import { LabelPrinterSettings } from './label-printer-settings'
import { RollArtworkPreview } from './label-print-media'
import { LabelAssortmentWorkflow } from './label-assortment-workflow'
import { LabelSourceAllergenReview, type ReviewMutation } from './label-ingredient-review'
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from './ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu'
import {
  LabelPrintOptions,
  PrintProfileField,
  missingPrinterProfile,
  outputFailureStatus,
  printRunDesign,
  printerSelection,
  recordLabelPrintTiming,
  runLabelOutput,
  type LabelOutputType,
} from './label-print-workflow'
import { browserPrint } from '@/lib/label-browser-print'
import { bridgeConnected, directPrint } from '@/lib/qz-bridge'
import { printerSize, type PrinterProfile } from '@/lib/label-printers'
import { calibrationMarkup } from '@/lib/label-calibration'
import { LabelColorPicker } from './label-color-picker'
import {
  LabelTextToolbar,
  LabelGeometryToolbar,
  LabelOpacityControl,
} from './label-property-toolbar'
import { recentColorList, type LabelColor } from '@/lib/label-colors'
import { downloadLabel, loadLabelFontMetrics } from '@/lib/label-client-export'
import { renderToStaticMarkup } from 'react-dom/server'
import { withWorkspaceIdentity } from '@/lib/identity-session'
import { FontUploadPanel } from './label-font-upload'
import {
  fontFaceKey,
  labelFontFailure,
  labelFonts as fontCatalog,
  workspaceFonts,
} from '@/lib/label-font-catalog'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  Plus,
  ArrowRight,
  ArrowLeft,
  Save,
  Printer,
  Download,
  Type,
  ImagePlus,
  Shapes,
  Layers,
  LockKeyhole,
  UnlockKeyhole,
  Eye,
  EyeOff,
  Copy,
  Trash2,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Upload,
  Wheat,
  Palette,
  Search,
  Grid2X2,
  SlidersHorizontal,
  LayoutTemplate,
  Database,
  PanelRight,
  Maximize,
  Minimize,
  X,
  Image,
  ArrowLeftRight,
  History,
} from 'lucide-react'
import {
  labelFilters,
  labelTypes,
  labelSizes,
  newElement,
  blankLabel,
  withLabelBackgrounds,
  assortmentParentFields,
  defaultAssortmentLayout,
  systemLabelTemplates,
  bindings,
  bakeryGraphics,
  resolveLabelData,
  elementVisible,
  labelTextRuns,
  labelTextElementName,
  elementAssetId,
  imageBindings,
  imageBindingNames,
  validateLabelDocument,
  fitIngredientText,
  labelTextLines,
  ingredientOverflowMessage,
  type LabelDocument,
  type LabelElement,
  type LabelSource,
} from '@/lib/label-studio'
import {
  keepsAspect,
  elementAngle,
  setElementAngle,
  normalizeAngle,
  pointerAngle,
  resizeElement,
  snapAngle,
  type ResizeHandle,
} from '@/lib/label-transform'
import { defaultSheet, type SheetLayout } from '@/lib/label-print-layout'
import type { Workspace, Item } from '@/lib/domain'
import './label-studio.css'
import './label-editor-layout.css'
import { useLabelViewport } from './use-label-viewport'
import { FontPicker, fontCss, type FontPreferences } from './label-font-picker'
import { fontPairings, applyFontPairing } from '@/lib/label-font-pairings'
import {
  labelContent,
  confirmLabelSave,
  mergeLabelWorkspace,
} from '@/lib/label-persistence'
import { applySelectionFont, editStaticText } from '@/lib/label-rich-text'
import {
  duplicateSavedLabel,
  labelSource,
  manualLabelFields,
  sourceKey,
  sourceProductId,
  validateSavedLabelContext,
} from '@/lib/saved-labels'
import { DeleteDesignDialog } from './label-library-dialogs'
const sections = [
  'Labels',
  'Assortments',
  'Brand Kit',
  'Graphics Library',
  'Print & Export',
  'Label Settings',
]
function textFontName(element: LabelElement, range?: [number, number]) {
  if (element.binding || !element.textRuns?.length) return element.font
  let offset = 0
  const fonts = new Set(
    element.textRuns
      .filter((run) => {
        const start = offset
        offset += run.text.length
        return !range || (start < range[1] && offset > range[0])
      })
      .map((run) => run.font),
  )
  return fonts.size > 1 ? 'Mixed fonts' : [...fonts][0] || element.font
}
function Control({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <label className="studio-field">
      <span>{label}</span>
      {children}
    </label>
  )
}
export { LabelCanvas } from './label-canvas'
export function LabelStudio({
  workspace: w,
  onWorkspace,
  ready,
  role,
  initialProductId,
  initialLabelId,
  initialCreateRequest,
  onCreateRequestHandled,
  initialSection,
  initialAssortmentRunId,
  onSectionChange,
  onDirtyChange,
  onOpenSource,
  onReviewProductIngredients,
  onReviewAllergens,
}: {
  workspace: Workspace
  onWorkspace: (w: Workspace) => void
  ready: boolean
  role: string
  initialProductId?: string
  /** Saved design to open in the editor (explicit Edit Label from a preview). */
  initialLabelId?: string
  initialCreateRequest?: number
  onCreateRequestHandled?: () => void
  initialSection?: string
  initialAssortmentRunId?: string
  onSectionChange?: (section: string) => void
  onOpenSource?: (kind: string, item?: Item) => void
  onReviewProductIngredients?: (productId: string) => void
  onReviewAllergens?: ReviewMutation
  onDirtyChange?: (dirty: boolean) => void
}) {
  const labelPrinting = useLabelPrintingAllowed()
  const backgroundPress = useRef<{
    x: number
    y: number
    pointerId: number
  } | null>(null)
  const [aspectLocks, setAspectLocks] = useState<Record<string, boolean>>({})
  const [editorSide, setEditorSide] = useState<LabelSide>('front')
  const [printTime, setPrintTime] = useState<PrintTimeState>(blankPrintTime)
  const [expanded, setExpanded] = useState(true)
  const [propertiesOpen, setPropertiesOpen] = useState(false)
  const [dismissedRecovery, dismissRecovery] = useState('')
  const [rulers, setRulers] = useState(false)
  const [toolSearch, setToolSearch] = useState('')
  const [savedTime, setSavedTime] = useState('')
  const [elementMenu, setElementMenu] = useState<{ x: number; y: number } | null>(null)
  const studioId = useId()
  const railRef = useRef<HTMLElement>(null)
  const propertiesTrigger = useRef<HTMLButtonElement>(null)
  const [partsDraft, setParts] = useState<'both' | LabelSide>('both')
  const [orderDraft, setOrder] = useState<'grouped' | 'paired'>('grouped')
  const [runIndex, setRunIndex] = useState(0)
  const [section, setSection] = useState(
      initialSection && sections.includes(initialSection)
        ? initialSection
        : 'Labels',
    ),
    [doc, setDoc] = useState<LabelDocument | null>(null),
    [selected, setSelectedValue] = useState(''),
    [left, setLeft] = useState(''),
    [filter, setFilter] = useState('All styles'),
    [query, setQuery] = useState(''),
    [sourceDraft, setSource] = useState<LabelSource>({
      kind: 'product',
      id: initialProductId || '',
    }),
    [colorEditing, setColorEditing] = useState(false),
    [recentColors, setRecentColors] = useState<LabelColor[]>(
      w.settings[0]?.currentLabelColors || [],
    ),
    [safe, setSafe] = useState(true),
    [grid, setGrid] = useState(false),
    [snap, setSnap] = useState(true),
    [angleSnap, setAngleSnap] = useState(false),
    [rotating, setRotating] = useState(false),
    [bleed, setBleed] = useState(false),
    [status, setStatus] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [saveBusy, setSaveBusy] = useState(false),
    [draftStatus, setDraftStatus] = useState(''),
    [saveFailed, setSaveFailed] = useState(false),
    [textSelection, setTextSelection] = useState<[number, number]>([0, 0]),
    [brandDraftId, setBrandId] = useState(w.brand_kits?.[0]?.id || ''),
    [printingMethodDraft, setPrintingMethod] = useState(''),
    [connected, setConnected] = useState(false),
    [copiesDraft, setCopies] = useState(1),
    [layoutDraft, setLayout] = useState<SheetLayout>(defaultSheet),
    [brandDraft, setBrandDraft] = useState<Item>({
      id: '',
      name: 'Everyday brand',
      colors: ['#742b60', '#f8efdf', '#292630'],
      headingFont: 'Oswald',
      bodyFont: 'DM Sans',
      contact: {},
    }),
    [assetQuery, setAssetQuery] = useState(''),
    [uploadCategory, setUploadCategory] = useState('logo'),
    [imageTarget, setImageTarget] = useState('library'),
    [imageProductId, setImageProductId] = useState(w.products[0]?.id || ''),
    [collection, setCollection] = useState('My graphics'),
    [displayUnit, setDisplayUnit] = useState<'in' | 'mm' | 'px'>('in')
  const source =
    doc?.workflowVersion === 1 && doc.source ? doc.source : sourceDraft
  const parts =
    doc?.workflowVersion === 1
      ? (doc.printSettings?.parts ?? 'both')
      : partsDraft
  const order =
    doc?.workflowVersion === 1
      ? (doc.printSettings?.order ?? 'grouped')
      : orderDraft
  const brandId = doc?.workflowVersion === 1 ? doc.brandId || '' : brandDraftId
  const printingMethod =
    doc?.workflowVersion === 1
      ? doc.printSettings?.printingMethod || 'browser'
      : printingMethodDraft
  const copies =
    doc?.workflowVersion === 1 ? (doc.printSettings?.copies ?? 1) : copiesDraft
  const layout =
    doc?.workflowVersion === 1
      ? (doc.printSettings?.layout ?? defaultSheet)
      : layoutDraft
  const editorDoc = doc
    ? labelSide(doc, editorSide === 'back' && doc.back ? 'back' : 'front')
    : blankLabel()
  const editing = section === 'Editor' && !!doc
  const activeSide = editorSide === 'back' && doc?.back ? 'back' : 'front'
  const [deleteTargets, setDeleteTargets] = useState<LabelDocument[] | null>(
    null,
  )
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [libraryStatus, setLibraryStatus] = useState('')
  const [showStarters, setShowStarters] = useState(false)
  const libraryRecords = ((w.label_templates || []) as LabelDocument[]).filter(
    (t) => !t.deletedAt,
  )
  const filteredRecords = libraryRecords
    .filter(
      (t) =>
        t.name.toLowerCase().includes(query.toLowerCase()) &&
        (filter === 'All styles' || t.tags?.includes(filter)),
    )
    .sort((a, b) =>
      String(b.savedAt || b.updatedAt || '').localeCompare(
        String(a.savedAt || a.updatedAt || ''),
      ),
    )
  const selectableLabels = filteredRecords
  const selectedLabels = libraryRecords.filter((d) =>
    selectedIds.includes(d.id),
  )
  const svgRef = useRef<SVGSVGElement | null>(null),
    outputBusy = useRef(false),
    colorOriginal = useRef<LabelDocument | null>(null),
    history = useRef<LabelDocument[]>([]),
    future = useRef<LabelDocument[]>([]),
    clipboard = useRef<LabelElement | null>(null),
    saving = useRef(false),
    saveInFlight = useRef<Promise<boolean> | null>(null),
    revision = useRef(0),
    lastSaved = useRef(''),
    current = useRef(doc),
    drag = useRef<{
      id: string
      x: number
      y: number
      master?: LabelDocument
      original: LabelDocument
      mode: 'move' | 'resize' | 'rotate'
      handle?: ResizeHandle
      angle: number
      moved: boolean
    } | null>(null)
  const { stageRef, toolbarRef, zoom, fit, setZoom, fitStage } = useLabelViewport(editing, editorDoc.width, editorDoc.height, selected, () => {
    backgroundPress.current = null
    if (!drag.current) return
    setDoc(drag.current.master || drag.current.original)
    drag.current = null
    setRotating(false)
  })
  current.current = doc
  const draftSession = useRef(crypto.randomUUID())
  const draftSequence = useRef(0)
  const sequenceContent = useRef('')
  if (doc && labelContent(doc) !== sequenceContent.current) {
    sequenceContent.current = labelContent(doc)
    draftSequence.current++
  }
  const checkpoint = useRef('')
  const draftInFlight = useRef(false)
  const saveAttempt = useRef<{
    content: string
    operationId: string
    expectedRevision: number
  } | null>(null)
  const recoveryInput = useRef<HTMLInputElement>(null)
  const scope = w.settings[0]?.labelEditorScope
  const initialScope = useRef(scope)
  const latestScope = useRef(scope)
  latestScope.current = scope
  const latestWorkspace = useRef(w)
  latestWorkspace.current = w
  if (!initialScope.current && scope) initialScope.current = scope
  const dirty = !!doc && labelContent(doc) !== lastSaved.current
  useEffect(() => {
    onDirtyChange?.(dirty)
    return () => onDirtyChange?.(false)
  }, [dirty, onDirtyChange])
  const customFonts = useMemo(
    () => workspaceFonts(w.font_assets),
    [w.font_assets],
  )
  const availableFonts = [...fontCatalog, ...customFonts]
  const assets = withLibraryArtwork(w.graphic_assets),
    brand = (w.brand_kits || []).find((b) => b.id === brandId),
    data = applyPrintValues(resolveLabelData(w, source, brand, doc?.ingredientMerge, undefined, doc?.id), printTimeJobs(doc, printTime, 1)[0].printValues),
    defaultBusinessLogo = businessLogoAsset(w),
    checkItems = doc ? checkLabelSet(doc, data, assets, customFonts) : [],
    issues = checkItems.map((i) => i.message),
    element = editorDoc?.elements.find((e) => e.id === selected),
    canEdit = ready && ['Owner', 'Manager'].includes(role),
    sourceProduct = w.products.find((p) => p.id === (source.kind === 'product' ? source.id : source.productId)),
    stillMissing = doc ? labelStillMissing(doc, data, sourceProduct) : []
  const printTimeIssue = printTimeError(doc, printTime)
  // The responsibility confirmation applies to one label and source; it starts unchecked.
  const [reviewedFor, setReviewedFor] = useState('')
  const reviewKey = `${doc?.id || ''}:${source.kind}:${source.id}`,
    labelReviewed = reviewedFor === reviewKey
  const [additionalText, setAdditionalText] = useState<string[]>([])
  function setSelected(id: string) {
    setTextSelection([0, 0])
    setSelectedValue(id)
    setAdditionalText([])
    setElementMenu(null)
  }
  const selectedTextElements = element?.type === 'text'
    ? editorDoc.elements.filter((entry) => entry.type === 'text' && !entry.locked && (
        entry.id === selected || additionalText.includes(entry.id) ||
        (!!element.groupId && entry.groupId === element.groupId)
      ))
    : []
  function selectedTextRects() {
    const selectedText = new Set(selectedTextElements.map((entry) => entry.id))
    return Array.from(svgRef.current?.querySelectorAll('g[data-element]:not([data-editor-only]) > text') || [])
      .filter((node) => selectedText.has(node.parentElement?.getAttribute('data-element') || ''))
      .map((node) => node.getBoundingClientRect())
  }
  function applyFontToText(font: string) {
    const ids = new Set(selectedTextElements.map((entry) => entry.id))
    const elements = editorDoc.elements.map((entry) => ids.has(entry.id) && textFontName(entry) !== font
      ? { ...entry, font, textRuns: entry.textRuns?.map((run) => run.font === font ? run : { ...run, font }) }
      : entry)
    if (elements.some((entry, index) => entry !== editorDoc.elements[index])) change({ elements })
  }
  const [uploadFromPicker, setUploadFromPicker] = useState(false)
  function openFontUpload() {
    setUploadFromPicker(true)
    setSection('Brand Kit')
  }
  useEffect(() => {
    if (!uploadFromPicker || section !== 'Brand Kit') return
    document.querySelector('.font-upload-panel')?.scrollIntoView({ block: 'start' })
    document.querySelector<HTMLElement>('.font-upload-panel input:not(:disabled)')?.focus({ preventScroll: true })
    setUploadFromPicker(false)
  }, [section, uploadFromPicker])
  const [, refreshFontMetrics] = useState(0)
  const [fontRetry, retryFonts] = useState(0)
  const fontUses = doc ? labelSides(doc).flatMap((side) =>
    labelSide(doc, side).elements.flatMap((entry) => {
      if (entry.type !== 'text' || !elementVisible(entry, data)) return []
      const runs = labelTextRuns(entry, data)
      if (!runs.some((run) => run.text.trim())) return []
      return runs.filter((run) => run.text).map((run) => ({
        name: run.font,
        bold: run.bold ?? entry.bold,
        side,
        id: entry.id,
        element: labelTextElementName(entry),
      }))
    }),
  ) : []
  const usedFontSignature = JSON.stringify([doc?.id, fontUses])
  const [fontCheck, setFontCheck] = useState<{
    signature: string
    failures: (typeof fontUses[number] & { reason: string })[]
  }>()
  const [pdfFontCheck, setPdfFontCheck] = useState<typeof fontCheck>()
  const currentFontFailures = [fontCheck, pdfFontCheck].flatMap((check) =>
    check?.signature === usedFontSignature ? check.failures : [],
  )
  const fontFailures = currentFontFailures.filter((failure) =>
    section !== 'Print & Export' || doc?.format !== 'front-back' || parts === 'both' || failure.side === parts,
  )
  const nonEmbeddableFonts = new Set(currentFontFailures
    .filter((failure) => /embedding limit|restricts embedding|supported embeddable|cannot preserve/.test(failure.reason))
    .map((failure) => failure.name),
  )
  useEffect(() => {
    let active = true
    const requests = new Map<string, Promise<boolean>>()
    void Promise.all(fontUses.map(async (use) => {
        const font = availableFonts.find((entry) => entry.name === use.name)
        if (!font) return { ...use, reason: 'This font is not in the oven’s library.' }
        if (font.source === 'bundled') return
        const key = fontFaceKey(font, use.bold)
        if (!requests.has(key)) requests.set(key, loadLabelFontMetrics(font, use.bold))
        try {
          await requests.get(key)
        } catch (error) {
          return { ...use, reason: (error as Error).message }
        }
      }),
    ).then((results) => {
      if (!active) return
      const failures = results.filter((result): result is NonNullable<typeof result> => !!result)
      setFontCheck({ signature: usedFontSignature, failures })
      if (requests.size) refreshFontMetrics((count) => count + 1)
    })
    return () => { active = false }
  }, [usedFontSignature, customFonts, fontRetry])

  function useBundledFallback(failure: typeof fontFailures[number]) {
    if (!doc) return
    const elements = labelSide(doc, failure.side).elements.map((entry) => entry.id === failure.id ? {
      ...entry,
      font: entry.font === failure.name ? 'DM Sans' : entry.font,
      textRuns: entry.textRuns?.map((run) => run.font === failure.name ? { ...run, font: 'DM Sans' } : run),
    } : entry)
    commit(failure.side === 'back' && doc.back ? { ...doc, back: { ...doc.back, elements } } : { ...doc, elements })
  }
  async function request(
    action: string,
    payload: Record<string, any>,
    trace?: string,
    signal?: AbortSignal,
  ) {
    if (!canEdit)
      throw new Error(
        'An Owner or Manager in a connected oven can save labels.',
      )
    if (initialScope.current !== scope)
      throw new Error(
        'Oven changed. Export this label before reopening the correct oven.',
      )
    const response = await withWorkspaceIdentity(() => fetch('/api/workspace', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(initialScope.current ? { 'X-Workspace-Editor-Scope': initialScope.current } : {}),
        ...(trace ? { 'X-Label-Save-Trace': trace } : {}),
      },
      body: JSON.stringify({
        action,
        data: { ...payload, expectedScope: initialScope.current },
      }),
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(25000)]) : AbortSignal.timeout(25000),
    }))
    const result = await response.json()
    if (!response.ok)
      throw new Error(
        result.error || 'The request failed. Keep this editor open and retry.',
      )
    if (initialScope.current === latestScope.current && result.preparedLabel && action === 'labelPrint' && result.workspace?.label_print_jobs?.length)
      return result.workspace as Workspace
    if (!result.workspace?.label_templates)
      throw new Error(
        'The server response is incomplete. Keep this editor open and retry.',
      )
    if (trace) confirmLabelSave(result.workspace, payload.document, trace)
    if (initialScope.current !== latestScope.current)
      throw new Error(
        'The oven changed while saving. Export this label and reopen its original oven to verify the result.',
      )
    // Checkpoints never replace the label list with a possibly older response.
    if (action !== 'labelDraft') {
      const merged = mergeLabelWorkspace(
        latestWorkspace.current,
        result.workspace,
      )
      latestWorkspace.current = merged
      onWorkspace(merged)
    }
    return result.workspace as Workspace
  }
  function saveFontPreferences(preferences: FontPreferences) {
    request('labelFontPreferences', preferences).catch((e) =>
      setError(e.message),
    )
  }
  function commit(next: LabelDocument) {
    if (doc && doc.workflowVersion !== 1) {
      setError('Duplicate this preserved design to edit an independent label.')
      return
    }
    if (doc) {
      history.current = [...history.current.slice(-39), doc]
      future.current = []
    }
    current.current = next
    draftSequence.current++
    setDoc(next)
    setStatus('Unsaved changes')
    setLibraryStatus('')

  }
  function change(patch: Partial<LabelDocument>) {
    if (!doc) return
    if (editorSide === 'back' && doc.back) {
      const designPatch = Object.fromEntries(
        Object.entries(patch).filter(([key]) =>
          layoutKeys.includes(key as (typeof layoutKeys)[number]),
        ),
      )
      const sharedPatch = Object.fromEntries(
        Object.entries(patch).filter(
          ([key]) => !layoutKeys.includes(key as (typeof layoutKeys)[number]),
        ),
      )
      commit({ ...doc, ...sharedPatch, back: { ...doc.back, ...designPatch } })
    } else commit({ ...doc, ...patch })
  }
  function patchElement(patch: Partial<LabelElement>) {
    if (doc && element && !element.locked)
      change({
        elements: editorDoc.elements.map((e) =>
          e.id === selected ? { ...e, ...patch } : e,
        ),
      })
  }
  function add(e: LabelElement) {
    if (!doc) return
    change({ elements: [...editorDoc.elements, e] })
    setSelected(e.id)
  }
  /** Pointer position in label points, accounting for zoom and scrolling. */
  function labelPoint(event: { clientX: number; clientY: number }) {
    const svg = svgRef.current,
      ctm = svg?.getScreenCTM?.()
    if (svg && ctm && typeof DOMPoint !== 'undefined') {
      const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(
        ctm.inverse(),
      )
      return { x: p.x, y: p.y }
    }
    const rect = svg?.getBoundingClientRect(),
      scale =
        rect && rect.width && doc
          ? editorDoc.width / rect.width
          : 72 / 96 / zoom
    return {
      x: (event.clientX - (rect?.left || 0)) * scale,
      y: (event.clientY - (rect?.top || 0)) * scale,
    }
  }
  function undo() {
    const prev = history.current.pop()
    if (prev && doc) {
      future.current.push(doc)
      draftSequence.current++
      setDoc(prev)
    }
  }
  function redo() {
    const next = future.current.pop()
    if (next && doc) {
      history.current.push(doc)
      draftSequence.current++
      setDoc(next)
    }
  }
  function duplicate() {
    if (!element) return
    add({
      ...element,
      id: crypto.randomUUID(),
      x: element.x + 9,
      y: element.y + 9,
      locked: false,
    })
  }
  function deleteElement() {
    if (!element || element.locked) return
    change({ elements: editorDoc.elements.filter((entry) => entry.id !== element.id) })
    setSelected('')
  }
  function toggleElementLock() {
    if (!element) return
    change({ elements: editorDoc.elements.map((entry) => entry.id === element.id ? { ...entry, locked: !entry.locked } : entry) })
  }
  function choose(t: LabelDocument, saved = false, replaceConfirmed = false) {
    if (saving.current) {
      setError('Wait for the current save to finish.')
      return
    }
    if (
      current.current &&
      labelContent(current.current) !== lastSaved.current &&
      !replaceConfirmed &&
      !window.confirm(
        'This label has unsaved changes. Export a recovery file or save before replacing it. Continue?',
      )
    )
      return
    setEditorSide('front')
    setLeft('')
    setPropertiesOpen(false)
    setExpanded(true)
    fitStage()
    dismissRecovery('')
    setDraftStatus('')
    setRunIndex(0)
    const nextSource = labelSource(w, t, initialProductId)
    const next = saved
      ? withLabelBackgrounds(structuredClone(t))
      : duplicateSavedLabel(t, nextSource)
    setSource(nextSource)
    setBrandId(next.brandId || '')
    setParts(next.printSettings?.parts || 'both')
    setOrder(next.printSettings?.order || 'grouped')
    setCopies(next.printSettings?.copies || 1)
    setPrintingMethod(next.printSettings?.printingMethod || 'browser')
    setLayout(structuredClone(next.printSettings?.layout || defaultSheet))
    revision.current = saved ? t.revision : 0
    lastSaved.current = saved && t.revision > 0 ? labelContent(next) : ''
    saveAttempt.current = null
    draftSession.current = crypto.randomUUID()
    draftSequence.current = 0
    checkpoint.current = ''
    current.current = next
    history.current = []
    future.current = []
    setDoc(next)
    setSelected('')
    setTextSelection([0, 0])
    setDisplayUnit(next.displayUnit || 'in')
    setSection('Editor')
    setSavedTime(saved ? t.savedAt || t.updatedAt || '' : '')
    setStatus(
      saved
        ? `Saved${t.savedAt || t.updatedAt ? ' ' + new Date(t.savedAt || t.updatedAt!).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : ''}`
        : canEdit
          ? 'Unsaved changes'
          : 'Preview only',
    )
    setSaveFailed(false)

    setError('')
    return true
  }
  function navigateStudio(next: string) {
    if (saving.current && next !== 'Editor') return
    if (
      section !== next &&
      next !== 'Editor' &&
      next !== 'Print & Export' &&
      dirty &&
      !window.confirm(
        'This design has unsaved changes. Save or export an editable recovery file before leaving the editor. Continue?',
      )
    )
      return
    setSection(next)
    onSectionChange?.(next)
    if (next === 'Labels') {
      setQuery('')
      setFilter('All styles')
    }
  }
  useEffect(() => {
    if (initialSection && sections.includes(initialSection))
      setSection(initialSection)
  }, [initialSection])
  function duplicateLabel(record: LabelDocument) {
    if (choose(record, false)) {
      setStatus(
        'Unsaved independent copy · Save creates a new label; Cancel creates no record.',
      )
    }
  }
  function createLabel(starter?: LabelDocument) {
    const initialSource: LabelSource =
      starter && doc?.workflowVersion === 1 && revision.current === 0
        ? source
        : { kind: 'product', id: initialProductId || '' }
    const fresh = starter
      ? duplicateSavedLabel(starter, initialSource)
      : {
          ...blankLabel(),
          id: crypto.randomUUID(),
          workflowVersion: 1 as const,
          recordKind: 'label' as const,
          renderVersion: 2 as const,
          source: initialSource,
          productId: initialSource.id || undefined,
          manualTextReviewedFor: sourceKey(initialSource),
        }
    fresh.name = starter ? starter.name : 'Untitled label'
    if (
      choose(
        fresh,
        true,
        !!starter &&
          revision.current === 0 &&
          !doc?.elements.length &&
          !doc?.back?.elements.length,
      )
    )
      setShowStarters(false)
  }
  const createdRequest = useRef(0)
  useEffect(() => {
    if (
      initialCreateRequest &&
      createdRequest.current !== initialCreateRequest &&
      !initialLabelId
    ) {
      createdRequest.current = initialCreateRequest
      createLabel()
      onCreateRequestHandled?.()
    }
  }, [initialCreateRequest])
  const openedLabel = useRef('')
  useEffect(() => {
    if (!initialLabelId || openedLabel.current === initialLabelId) return
    const record = libraryRecords.find((t) => t.id === initialLabelId)
    if (!record) return
    openedLabel.current = initialLabelId
    choose(record, record.workflowVersion === 1)
    // Open once per explicit request; later library refreshes keep the editor.
  }, [initialLabelId, libraryRecords.length])
  function cancelEditor() {
    if (saveBusy || saving.current) return
    if (dirty && !window.confirm('Discard unsaved label changes and return to Labels?')) return
    onDirtyChange?.(false)
    current.current = null
    setDoc(null)
    lastSaved.current = ''
    revision.current = 0
    saveAttempt.current = null
    setSelected('')
    setDraftStatus('')
    setError('')
    setStatus('')
    setSection('Labels')
    onSectionChange?.('Labels')
  }
  function openSetup() {
    setLeft('Setup')
    if (window.matchMedia?.('(max-width: 1100px)').matches) setPropertiesOpen(false)
  }
  function toggleProperties() {
    if (propertiesOpen) setPropertiesOpen(false)
    else openProperties()
  }
  function openProperties() {
    if (window.matchMedia?.('(max-width: 1100px)').matches) setLeft('')
    setPropertiesOpen(true)
  }
  function closeTools() {
    railRef.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus()
    setLeft('')
  }
  function closeProperties() {
    const target = element ? toolbarRef.current?.querySelector<HTMLButtonElement>('[aria-controls]') : propertiesTrigger.current
    target?.focus()
    setPropertiesOpen(false)
  }
  function addBack(copy: boolean) {
    if (!doc || doc.back) return
    const front = labelLayout(doc)
    change({ format: 'front-back', renderVersion: 2, back: { ...front, elements: copy ? front.elements.map((entry) => ({ ...entry, id: crypto.randomUUID() })) : [] } })
    setEditorSide('back')
    setSelected('')
  }
  function swapSides() {
    if (!doc?.back) return
    const front = labelLayout(doc)
    commit({ ...doc, ...doc.back, back: front })
    setEditorSide(activeSide === 'front' ? 'back' : 'front')
    setSelected('')
  }
  function changeSource(next: LabelSource) {
    setSource(next)
    if (doc?.workflowVersion === 1)
      change({
        source: next,
        productId: sourceProductId(next) || undefined,
        ingredientMerge: doc.ingredientMerge?.productId === sourceProductId(next) ? doc.ingredientMerge : undefined,
        manualTextReviewedFor: undefined,
      })
  }
  function updatePrint(
    patch: Partial<NonNullable<LabelDocument['printSettings']>>,
  ) {
    if (doc?.workflowVersion === 1)
      change({
        printSettings: {
          copies,
          layout,
          parts,
          order,
          printingMethod,
          ...patch,
        },
      })
  }
  function selectPrintingMethod(printingMethod: string) {
    setPrintingMethod(printingMethod)
    updatePrint({ printingMethod })
  }
  async function deleteDesigns() {
    if (!deleteTargets?.length) return
    if (saveInFlight.current) await saveInFlight.current
    const ids = deleteTargets.map((t) => t.id)
    const workspace = await request('labelDelete', {
      ids,
    })
    if (
      ids.some(
        (id) =>
          !workspace.label_templates.some((t) => t.id === id && t.deletedAt),
      )
    )
      throw new Error(
        'The server did not confirm deletion. Refresh the list and retry.',
      )
    setSelectedIds((old) => old.filter((id) => !ids.includes(id)))
    const closed = !!current.current && ids.includes(current.current.id)
    if (closed) {
      current.current = null
      setDoc(null)
      revision.current = 0
      lastSaved.current = ''
      history.current = []
      future.current = []
      saveAttempt.current = null
      setSelected('')
      setDraftStatus('')
      setStatus('')
      setSection('Labels')
    }
    setLibraryStatus(
      `${ids.length} label${ids.length === 1 ? '' : 's'} deleted.${closed ? ' The deleted design’s editor is closed.' : ''}`,
    )
  }
  async function saveDocument(): Promise<boolean> {
    if (saveInFlight.current) {
      const result = await saveInFlight.current
      if (!result) return false
      if (
        current.current &&
        labelContent(current.current) === lastSaved.current
      )
        return true
      return saveDocument()
    }
    const latest = current.current
    if (!latest) return false
    if (latest.workflowVersion !== 1) {
      setError(
        'This existing design is preserved. Duplicate it to save independent changes.',
      )
      return false
    }
    try {
      validateSavedLabelContext(w, latest)
    } catch (failure) {
      setError((failure as Error).message)
      return false
    }
    const content = labelContent(latest)
    if (content === lastSaved.current) return true
    const attempt =
      saveAttempt.current?.content === content
        ? saveAttempt.current
        : {
            content,
            operationId: crypto.randomUUID(),
            expectedRevision: revision.current,
          }
    saveAttempt.current = attempt
    const sequence = draftSequence.current
    saving.current = true
    setSaveBusy(true)
    setError('')
    setSaveFailed(false)
    setStatus('Saving…')
    const pending = (async () => {
      try {
        const workspace = await request(
            'labelSave',
            {
              document: latest,
              expectedRevision: attempt.expectedRevision,
              operationId: attempt.operationId,
              sessionId: draftSession.current,
              sequence,
            },
            attempt.operationId,
          ),
          saved = confirmLabelSave(workspace, latest, attempt.operationId)
        revision.current = saved.revision
        lastSaved.current = content
        setSavedTime(saved.savedAt)
        const unchanged =
          !!current.current && labelContent(current.current) === content
        if (unchanged) {
          current.current = { ...current.current!, revision: saved.revision }
          setDoc(current.current)
          setStatus('Saved ' + new Date(saved.savedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }))
          setDraftStatus(
            'Recovery checkpoint retained in history; this layout is saved to your oven.',
          )
        } else
          setStatus(
            'Unsaved changes · earlier edits saved at ' +
              new Date(saved.savedAt).toLocaleTimeString(),
          )

        return unchanged
      } catch (e) {
        setError(
          `${(e as Error).name === 'TimeoutError' ? 'Save timed out; the result is uncertain. Retry safely with the same save reference.' : (e as Error).message} Your layout remains open. Retry or export an editable recovery file.`,
        )
        setStatus('Save failed — changes remain unsaved')
        setSaveFailed(true)
        return false
      }
    })()
    saveInFlight.current = pending
    try {
      return await pending
    } finally {
      saving.current = false
      saveInFlight.current = null
      setSaveBusy(false)
    }
  }
  async function preserveDraft() {
    const latest = current.current
    if (
      !latest ||
      latest.workflowVersion !== 1 ||
      revision.current < 1 ||
      deleteTargets ||
      !canEdit ||
      draftInFlight.current ||
      labelContent(latest) === lastSaved.current ||
      labelContent(latest) === checkpoint.current
    )
      return
    draftInFlight.current = true
    const content = labelContent(latest)
    const sessionId = draftSession.current
    try {
      await request('labelDraft', {
        id: crypto.randomUUID(),
        sessionId,
        sequence: draftSequence.current,
        document: latest,
        baseRevision: revision.current,
        source,
        displayUnit,
      })
      if (sessionId !== draftSession.current || !current.current) return
      checkpoint.current = content
      setDraftStatus(
        'Recovery checkpoint preserved · ' +
          new Date().toLocaleTimeString() +
          '. Changes still need a confirmed label save.',
      )
    } catch (e) {
      if (sessionId !== draftSession.current || !current.current) return
      setDraftStatus(
        'Recovery checkpoint failed: ' +
          (e as Error).message +
          ' Export an editable recovery file now; keep this editor open.',
      )
    } finally {
      draftInFlight.current = false
    }
  }
  const preserveLatest = useRef(preserveDraft)
  preserveLatest.current = preserveDraft
  useEffect(() => {
    if (!canEdit) return
    const periodic = setInterval(() => void preserveLatest.current(), 10000)
    return () => clearInterval(periodic)
  }, [canEdit])
  useEffect(() => {
    if (!dirty || !canEdit || colorEditing) return
    const timer = setTimeout(() => void preserveDraft(), 700)
    return () => {
      clearTimeout(timer)
    }
  }, [doc, canEdit, colorEditing])
  function exportRecovery() {
    if (!current.current) return
    downloadLabel(
      new TextEncoder().encode(
        JSON.stringify(
          {
            format: 'cottage-pantry-label-recovery',
            version: 1,
            document: current.current,
            source,
            displayUnit,
            exportedAt: new Date().toISOString(),
          },
          null,
          2,
        ),
      ),
      current.current.name + '.label.json',
      'application/json',
    )
  }
  function recover(
    document: LabelDocument,
    sourceData?: LabelSource,
    unit?: 'in' | 'mm' | 'px',
  ) {
    if (
      !choose(
        { ...document, name: document.name.slice(0, 75) + ' · recovered copy' },
        false,
      )
    )
      return
    if (sourceData) changeSource(sourceData)
    if (unit) setDisplayUnit(unit)

    setStatus(
      'Recovered draft · unsaved copy. Review and Save to confirm persistence.',
    )
  }
  useEffect(() => {
    if (!doc) return
    const before = (e: BeforeUnloadEvent) => {
      if (
        current.current &&
        labelContent(current.current) !== lastSaved.current
      ) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', before)
    const leave = (event: MouseEvent) => {
      const anchor = (event.target as HTMLElement)?.closest?.<HTMLAnchorElement>('a[href]')
      if (
        anchor &&
        anchor.target !== '_blank' &&
        current.current &&
        labelContent(current.current) !== lastSaved.current &&
        !window.confirm(
          'Your label has unsaved changes. Save or export an editable recovery file before leaving. Leave anyway?',
        )
      ) {
        event.preventDefault()
        event.stopPropagation()
      }
    }
    document.addEventListener('click', leave, true)
    return () => {
      window.removeEventListener('beforeunload', before)
      document.removeEventListener('click', leave, true)
    }
  }, [!!doc])
  useEffect(() => {
    if (!doc || colorEditing || section !== 'Editor') return
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || elementMenu) return
      if (
        (e.target as HTMLElement).closest(
          'input,textarea,select,[contenteditable]',
        )
      )
        return
      if (
        e.key === 'Escape' &&
        !document.querySelector('[role="dialog"], [role="alertdialog"]') &&
        !drag.current
      ) {
        setSelected('')
        return
      }
      const mod = e.ctrlKey || e.metaKey
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        e.shiftKey ? redo() : undo()
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        redo()
      }
      // Arrow keys and Space belong to focused inspector controls and menus.
      // Using them must not nudge or delete the active canvas element.
      if (
        (e.target as HTMLElement).closest(
          'button,summary,[role="menuitem"],[role="radio"],[role="slider"]',
        )
      )
        return
      if (mod && e.key.toLowerCase() === 'c' && element) {
        e.preventDefault()
        clipboard.current = structuredClone(element)
      }
      if (mod && e.key.toLowerCase() === 'v' && clipboard.current) {
        e.preventDefault()
        add({
          ...clipboard.current,
          id: crypto.randomUUID(),
          x: clipboard.current.x + 9,
          y: clipboard.current.y + 9,
          locked: false,
        })
      }
      if (
        (e.key === 'Delete' || e.key === 'Backspace') &&
        element &&
        !element.locked
      ) {
        e.preventDefault()
        change({
          elements: editorDoc.elements.filter((x) => x.id !== element.id),
        })
        setSelected('')
      }
      if (
        element &&
        !element.locked &&
        ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)
      ) {
        e.preventDefault()
        const step = e.shiftKey ? 9 : 1
        patchElement({
          x:
            element.x +
            (e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0),
          y:
            element.y +
            (e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0),
        })
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [doc, selected, section, colorEditing, elementMenu])
  const sourceRows =
    source.kind === 'product'
      ? w.products
      : source.kind === 'batch'
        ? w.batches
        : w.ingredients
  function dimensions(width: number, height: number) {
    if (!doc) return
    const sx = width / editorDoc.width,
      sy = height / editorDoc.height
    change({
      width,
      height,
      round: editorDoc.round && Math.abs(width - height) < 0.01,
      elements: editorDoc.elements.map((e) => ({
        ...e,
        x: e.x * sx,
        y: e.y * sy,
        width: e.width * sx,
        height: e.height * sy,
        fontSize: e.autoFit
          ? e.fontSize
          : Math.max(1, e.fontSize * Math.min(sx, sy)),
      })),
    })
  }
  async function linkArtwork(
    assetId: string,
    target = imageTarget,
  ) {
    if (target === 'library') return
    await request('labelImageAssignment', {
      assetId,
      target,
      productId: imageProductId,
    })
    setStatus(target === 'businessLogo' ? 'Business logo saved. Saved labels keep their artwork.' : 'Artwork linked. Labels using this field update automatically.')
  }
  async function upload(
    file: File,
    target = imageTarget,
  ) {
    if (target === 'businessLogo' && !window.confirm('Use this as the business logo? Saved labels keep their artwork, but drafts with linked logos may change.')) return
    setBusy(true)
    setError('')
    try {
      if (!canEdit) throw new Error('Connect as an Owner or Manager to upload.')
      if (target.startsWith('product') && !imageProductId)
        throw new Error('Choose a product before uploading its artwork.')
      const f = new FormData()
      f.set('file', file)
      f.set('category', target === 'businessLogo' ? 'logo' : uploadCategory)
      f.set('collection', collection)
      f.set('tags', uploadCategory)
      if (target === 'businessLogo') {
        f.set('expectedAssetId', w.settings[0].logoAssetId || '')
        f.set('fit', 'contain')
      }
      const response = await fetch('/api/workspace?upload=1' + (target === 'businessLogo' ? '&businessLogo=1' : ''), {
          method: 'POST',
          body: f,
          headers: w.settings[0].labelEditorScope ? { 'X-Workspace-Editor-Scope': w.settings[0].labelEditorScope } : {},
        }),
        result = await response.json()
      if (!response.ok) throw new Error(result.error)
      onWorkspace(result.workspace)
      if (target === 'businessLogo') {
        setStatus('Business logo saved. Saved labels keep their artwork.')
        return
      }
      setStatus('Graphic uploaded')
      await linkArtwork(result.asset.id, target)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const [printCancel, setPrintCancel] = useState<AbortController>()
  const printPanel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const panel = printPanel.current
    if (!panel) return
    const bounds = panel.getBoundingClientRect()
    const inset = window.innerWidth <= 700 ? 64 : 0
    if (bounds.top < 0 || bounds.bottom > window.innerHeight - inset)
      panel.scrollIntoView?.({ block: 'start', behavior: 'instant' })
  }, [section, doc?.id])
  async function output(type: LabelOutputType) {
    if (!labelPrintingAllowed() || !doc || !source.id || outputBusy.current || colorEditing || !labelReviewed) return
    setPdfFontCheck(undefined)
    const isPdfOutput = type === 'pdf' || (type === 'print' && selectedPrinter?.method === 'qz')
    if (isPdfOutput && (doc.renderVersion === 2 || doc.format === 'front-back')) {
      const failures = fontUses.flatMap((use) => {
        if (doc.format === 'front-back' && parts !== 'both' && use.side !== parts) return []
        const font = availableFonts.find((entry) => entry.name === use.name)
        return font?.browserFormat?.startsWith('woff') ? [{ ...use,
          reason: 'This PDF renderer requires TTF or OTF. Use browser printing, upload a TTF/OTF version, or use a bundled font.',
        }] : []
      })
      if (failures.length) {
        setPdfFontCheck({ signature: usedFontSignature, failures })
        return
      }
    }
    outputBusy.current = true
    const controller = type === 'print' && selectedPrinter?.method !== 'qz' ? new AbortController() : undefined
    setPrintCancel(controller)
    setBusy(true)
    setError('')
    try {
      const jobs = type === 'png' ? printTimeJobs(doc, printTime, 1).slice(0, 1) : printTimeJobs(doc, printTime, copies)
      for (const [index, job] of jobs.entries()) {
      if (jobs.length > 1) setStatus(`Label group ${index + 1} of ${jobs.length}`)
      await runLabelOutput({
        type,
        doc,
        source,
        brandId,
        copies: job.copies,
        printValues: job.printValues,
        layout,
        selectedPrinter,
        printingMethod,
        customFonts,
        request: (action, data, signal) => request(action, data, undefined, signal),
        signal: controller?.signal,
        timing: recordLabelPrintTiming,
        render: (document, data, assets) =>
          renderToStaticMarkup(
            <LabelCanvas document={document} data={data} assets={assets} />,
          ),
        setStatus: (stage) => {
          if (stage.startsWith('Opening')) setPrintCancel(undefined)
          setStatus(stage)
        },
        onWorkspace,
        onBrowserJob: (job) => {
          if (initialScope.current !== latestScope.current) return
          const current = latestWorkspace.current
          if (current.label_print_jobs?.some((entry) => entry.id === job.id)) return
          const next = { ...current, label_print_jobs: [...(current.label_print_jobs || []), job] }
          latestWorkspace.current = next
          onWorkspace(next)
        },
        beforeOutput: async () => doc.workflowVersion !== 1 || (!dirty && revision.current > 0) || saveDocument(),
        parts,
        order,
        runIndex,
      })
      }
    } catch (e) {
      if (controller?.signal.aborted) setStatus('Print preparation canceled. Your label is unchanged.')
      else {
        setError((e as Error).message)
        setStatus(outputFailureStatus(type))
      }
    } finally {
      setPrintCancel(undefined)
      setBusy(false)
      outputBusy.current = false
    }
  }
  async function testPrinter(profile: PrinterProfile) {
    if (!labelPrintingAllowed()) return
    if (outputBusy.current)
      throw new Error('Wait for the current print action to finish.')
    outputBusy.current = true
    try {
      if (profile.method === 'qz') {
        if (!bridgeConnected())
          throw new Error('Connect the bridge or use browser printing.')
        const res = await fetch('/api/workspace?printerTest=1', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ profileId: profile.id }),
          }),
          result = await res.json()
        if (!res.ok) throw new Error(result.error)
        await directPrint(result.jobId)
      } else {
        const test = { ...blankLabel(), ...printerSize(profile) }
        const svg = new DOMParser().parseFromString(
          calibrationMarkup(profile),
          'image/svg+xml',
        ).documentElement as unknown as SVGSVGElement
        await browserPrint(
          svg,
          test,
          [],
          [],
          1,
          { ...defaultSheet, mode: 'roll' },
        )
      }
    } finally {
      outputBusy.current = false
    }
  }
  const number = (
    label: string,
    value: number,
    changeValue: (v: number) => void,
    min = 0,
    max = 1000,
  ) => (
    <Control label={label}>
      <input
        type="number"
        step="any"
        min={min}
        max={max}
        value={value}
        onChange={(e) => changeValue(Number(e.target.value))}
      />
    </Control>
  )
  const documentColors: LabelColor[] = doc
    ? [
        {
          hex: editorDoc.background,
          opacity: editorDoc.backgroundOpacity ?? 1,
        },
        ...editorDoc.elements
          .filter((e) => e.type !== 'image')
          .flatMap((e) => [
            { hex: e.color, opacity: e.colorOpacity ?? 1 },
            { hex: e.fill, opacity: e.fillOpacity ?? 1 },
          ]),
      ].filter(
        (c, index, all) =>
          all.findIndex((v) => v.hex === c.hex && v.opacity === c.opacity) ===
          index,
      )
    : []
  function color(
    label: string,
    value: string,
    opacity: number,
    apply: (d: LabelDocument, c: LabelColor) => LabelDocument,
    allowNone = false,
    textToolbar = false,
    disabled = false,
  ) {
    // Color callbacks edit a layout. Route both live preview and Apply to the
    // selected side, just as change() does for the other layout controls.
    const applyToSide = (document: LabelDocument, color: LabelColor) => {
      if (editorSide === 'back' && document.back) {
        const next = apply({ ...document, ...document.back }, color)
        return {
          ...document,
          back: {
            ...document.back,
            ...Object.fromEntries(layoutKeys.map((key) => [key, next[key]])),
          },
        }
      }
      return apply(document, color)
    }
    return (
      <LabelColorPicker
        label={label}
        value={{ hex: value, opacity }}
        allowNone={allowNone}
        textToolbar={textToolbar}
        disabled={disabled}
        documentColors={documentColors}
        recent={recentColors}
        brand={
          (brand?.colorSwatches?.length ? brand.colorSwatches : null) ||
          brand?.colors?.map((hex: string) => ({ hex, opacity: 1 })) ||
          []
        }
        canSaveBrand={canEdit && !!brand}
        onSaveBrand={async (c, name) => {
          await request('labelBrandColor', { brandId, color: c, name })
        }}
        onBegin={() => {
          colorOriginal.current = current.current
          setColorEditing(true)
        }}
        onPreview={(c) => {
          if (current.current) {
            const next = applyToSide(current.current, c)
            current.current = next
            setDoc(next)
          }
        }}
        onCancel={() => {
          if (colorOriginal.current) {
            current.current = colorOriginal.current
            setDoc(colorOriginal.current)
          }
          colorOriginal.current = null
          setColorEditing(false)
        }}
        onApply={(c) => {
          if (!current.current) return
          const next = applyToSide(current.current, c)
          if (colorOriginal.current) {
            history.current = [
              ...history.current.slice(-39),
              colorOriginal.current,
            ]
            future.current = []
            colorOriginal.current = null
            current.current = next
            setDoc(next)
          } else commit(next)
          setColorEditing(false)
          setRecentColors((prev) => recentColorList(prev, c))
          if (canEdit && revision.current > 0)
            request('labelColorRecent', { color: c }).catch((e) =>
              setError(e.message),
            )
        }}
      />
    )
  }
  function elementColor(
    label: string,
    key: 'color' | 'fill',
    opacityKey: 'colorOpacity' | 'fillOpacity',
    allowNone = false,
    textToolbar = false,
  ) {
    if (!element || (element.locked && !textToolbar)) return null
    const id = element.id
    return color(
      label,
      element[key],
      element[opacityKey] ?? 1,
      (d, c) => ({
        ...d,
        elements: d.elements.map((e) =>
          e.id === id ? { ...e, [key]: c.hex, [opacityKey]: c.opacity } : e,
        ),
      }),
      allowNone,
      textToolbar,
      element.locked || (textToolbar && element.type !== 'text'),
    )
  }
  const runDesign = doc && printRunDesign(doc, parts, order, runIndex)
  let sourcePrintBlock = ''
  let outputIssues = issues
  if (doc && section === 'Print & Export') {
    try {
      const sides = doc.format === 'front-back' ? labelSetPlan(doc, copies, parts, order).runs[runIndex]?.sequence : ['front'] as LabelSide[]
      if (!sides) throw new Error('Choose a print run.')
      outputIssues = labelOutputIssues(doc, data, sides, checkItems)
      validateLabelRunContent(doc, data, sides)
    } catch (cause) {
      sourcePrintBlock = (cause as Error).message
    }
  }
  const { printerProfiles, selectedPrinter } = printerSelection(
    w,
    printingMethod,
    runDesign,
  )
  const mergeProductId = sourceProductId(source)
  const designMerge = doc?.ingredientMerge?.productId === mergeProductId ? doc?.ingredientMerge : undefined
  const sourceControls = (advanced = false) => (
    <div className={advanced ? 'studio-print-source-settings' : 'studio-source'}>
      {(advanced || section !== 'Print & Export') && (
      <Control label="Populate from">
        <select data-label-output-source={section === 'Print & Export' ? '' : undefined}
          value={source.kind}
          onChange={(e) => {
            const kind = e.target.value as LabelSource['kind']
            changeSource({ kind, id: '' })
          }}
        >
          <option value="product">Product & recipe</option>
          <option value="batch">Batch run</option>
          <option value="ingredient">Pantry item</option>
        </select>
      </Control>
      )}
      {!advanced && (
      <Control label={source.kind === 'product' ? 'Product' : 'Choose record'}>
        <select
          value={source.id}
          onChange={(e) => {
            changeSource({ kind: source.kind, id: e.target.value })
          }}
        >
          <option value="">Choose…</option>
          {sourceRows.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
              {source.kind === 'batch' ? ' · ' + r.date : ''}
            </option>
          ))}
        </select>
      </Control>
      )}
      {!advanced && source.kind === 'batch' && (
        <Control label="Packaged product">
          <select
            value={source.productId || ''}
            onChange={(e) =>
              changeSource({ ...source, productId: e.target.value })
            }
          >
            <option value="">Choose product…</option>
            {w.products
              .filter(
                (p) =>
                  p.recipeId ===
                  w.batches.find((b) => b.id === source.id)?.recipeId,
              )
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
        </Control>
      )}
      {!advanced && mergeProductId && !data.nonFood && onReviewProductIngredients && (
        <button className="text-button" type="button" onClick={() => onReviewProductIngredients(mergeProductId)}>Review product ingredients &amp; allergens</button>
      )}
      {(advanced || section !== 'Print & Export') && doc?.workflowVersion === 1 && mergeProductId && data.ingredientMerge && (
        <div>
          <Control label="Merge compound ingredients for this design">
            <select disabled={!canEdit} value={designMerge?.mode || 'product'} onChange={(event) => {
              const mode = event.target.value
              change({ ingredientMerge: mode === 'merged' || mode === 'parenthetical' ? { productId: mergeProductId, mode, standardIds: [] } : undefined })
            }}>
              <option value="product">Use product setting</option>
              <option value="merged">Always</option>
              <option value="parenthetical">Never</option>
            </select>
          </Control>
        </div>
      )}
    </div>
  )
  const printWarnings = outputIssues.filter(printWarning)
  if (doc?.workflowVersion === 1 && manualLabelFields(doc).length && doc.manualTextReviewedFor !== sourceKey(source))
    printWarnings.push('Manually entered text stays unchanged when you select a different product.')
  const openSourceRecord = (id: string) => {
    if (!onOpenSource) return
    if (sourceProduct) return onOpenSource('product-detail', sourceProduct)
    const ingredient = source.kind === 'ingredient' && w.ingredients.find((i) => i.id === source.id)
    if (ingredient && id === 'netWeight') onOpenSource('ingredient-detail', ingredient)
  }
  const canOpenSource = !!onOpenSource && (!!sourceProduct || source.kind === 'ingredient')
  const labelCheck = (
    <div className="studio-check">
      <section className="studio-still-missing" aria-label="Still missing">
        <h3>Still missing</h3>
        {!stillMissing.length ? (
          <p>Net weight, business name and address, cottage-food disclaimer, ingredients and allergens are all in place.</p>
        ) : (
          <ul>
            {stillMissing.map((item) => (
              <li key={item.id}>
                <span>
                  <strong>{item.label}</strong>
                  {item.id === 'allergens'
                    ? ' — not confirmed for this product yet'
                    : item.missing === 'label'
                      ? ' — not on this label'
                      : ' — no saved information'}
                </span>
                {item.missing === 'label' && item.binding && canEdit && (
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => {
                      add({ ...newElement('text', '', item.binding), condition: 'nonempty' })
                      setSection('Editor')
                    }}
                  >
                    Add to label
                  </button>
                )}
                {item.missing === 'source' && (item.id === 'business' || item.id === 'disclaimer') && (
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => window.open('/oven#Settings/Business%20Profile', '_blank', 'noopener,noreferrer')}
                  >
                    Open Business Profile
                  </button>
                )}
                {item.missing === 'source' && (item.id === 'netWeight' || item.id === 'ingredients') && canOpenSource && (
                  <button type="button" className="text-button" onClick={() => openSourceRecord(item.id)}>
                    {sourceProduct ? 'Open product' : 'Open item'}
                  </button>
                )}
                {item.id === 'allergens' && (
                  <Dialog>
                    <DialogTrigger asChild>
                      <button type="button" className="text-button">Review allergens</button>
                    </DialogTrigger>
                    <DialogContent className="app-dialog studio-print-dialog">
                      <DialogTitle>Label allergens</DialogTitle>
                      <DialogDescription>Check every allergen this product contains, then save. Only checked allergens appear in the Contains statement.</DialogDescription>
                      <LabelSourceAllergenReview workspace={w} source={source} data={data} mutate={canEdit ? onReviewAllergens : undefined} showHint={false} />
                    </DialogContent>
                  </Dialog>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      <details>
        <summary>Label warnings ({issues.length})</summary>
        <h3>Label Check</h3>
        <p>
          Checks use current saved source data and both sides of this draft.
          Review local requirements; these checks do not certify legal
          compliance.
        </p>
        {!issues.length && <p>No issues found by these checks.</p>}
        {(['Source data', 'Label content', 'Layout'] as const).map((group) => {
          const items = checkItems.filter((i) => i.group === group)
          return items.length ? (
            <section key={group}>
              <h4>{group}</h4>
              <ul>
                {items.map((i) => (
                  <li key={i.id}>
                    <span>
                      {i.side
                        ? `${i.side === 'front' ? 'Front' : 'Back'}: `
                        : ''}
                      {i.message}
                    </span>
                    {i.elementId && (
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => {
                          setEditorSide(i.side || 'front')
                          setSelected(i.elementId!)
                          setSection('Editor')
                        }}
                      >
                        Select element
                      </button>
                    )}
                    {i.record && onOpenSource && (
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => {
                          const record = i.record!
                          const item = (
                            record.kind === 'ingredient'
                              ? w.ingredients
                              : w.recipes
                          ).find((item) => item.id === record.id)
                          if (item) onOpenSource(`${record.kind}-detail`, item)
                        }}
                      >
                        Open {i.record.kind}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ) : null
        })}
        <p>
          Fields with a data binding update live. Plain text is manual and stays
          as entered. Ingredient order uses recorded recipe weights; processing
          may change final order.
        </p>
      </details>
    </div>
  )
  const sideNavigation =
    doc && section === 'Editor' ? (
      <LabelSideNavigation
        document={doc}
        data={data}
        assets={assets}
        active={activeSide}
        onSelect={(side) => {
          setEditorSide(side)
          setSelected('')
          setTextSelection([0, 0])
        }}
      />
    ) : null
  const recoveryTools = (
    <details className="studio-recovery-panel">
      <summary aria-label={`Recovery (${w.label_recovery_drafts?.length || 0})`}>{editing && <History size={16} />} <span>Recovery ({w.label_recovery_drafts?.length || 0})</span></summary>
      <div className={editing ? 'studio-recovery-content' : undefined}>
      <p>
        Recovering creates a separate editable copy and does not overwrite the
        saved label.
      </p>
      <div className="studio-recovery-bar">
        <button
          className="btn secondary"
          onClick={() => recoveryInput.current?.click()}
        >
          Import editable recovery file
        </button>
        <input
          ref={recoveryInput}
          type="file"
          accept=".json,application/json"
          aria-label="Editable label recovery file"
          hidden
          onChange={async (event) => {
            const file = event.target.files?.[0]
            if (!file) return
            try {
              if (file.size > 1_000_000)
                throw new Error('Recovery files must be at most 1 MB.')
              const value = JSON.parse(await file.text())
              if (
                value.format !== 'cottage-pantry-label-recovery' ||
                value.version !== 1
              )
                throw new Error(
                  'Choose a Cottage Pantry editable recovery file.',
                )
              recover(
                validateLabelDocument(value.document, customFonts),
                value.source,
                value.displayUnit,
              )
            } catch (e) {
              setError((e as Error).message)
            }
            event.target.value = ''
          }}
        />
      </div>
      {editing && doc && <>
        <button type="button" className="btn secondary" onClick={exportRecovery}>Export editable recovery file</button>
                      <details>
                        <summary>Saved versions</summary>
                        {(w.label_versions || [])
                          .filter((v) => v.templateId === doc.id)
                          .slice()
                          .reverse()
                          .map((v) => (
                            <button
                              className="text-button"
                              key={v.id}
                              onClick={() =>
                                commit({
                                  ...v.document,
                                  revision: revision.current,
                                })
                              }
                            >
                              Restore v{v.revision} ·{' '}
                              {new Date(v.savedAt).toLocaleString()}
                            </button>
                          ))}
                      </details>
      </>}
      {(w.label_recovery_drafts || []).map((draft) => (
        <div className="studio-recovery-checkpoint" key={draft.id}>
          <strong>{draft.name}</strong>
          <time dateTime={draft.savedAt}>
            {new Date(draft.savedAt).toLocaleString()}
          </time>
          <button
            className="text-button"
            disabled={saveBusy}
            onClick={() =>
              recover(draft.document, draft.source, draft.displayUnit)
            }
          >
            Recover as editable copy
          </button>
        </div>
      ))}
      </div>
    </details>
  )
  const recoveryMessage = status.startsWith('Recovered') ? status : draftStatus.startsWith('Recovery checkpoint preserved') || draftStatus.startsWith('Recovery checkpoint failed') ? draftStatus : ''
  const fontNotices = (<>
      {(section === 'Editor' || section === 'Print & Export') && fontFailures
        .filter((failure, index) => fontFailures.findIndex((entry) =>
          entry.side === failure.side && entry.id === failure.id && entry.name === failure.name && entry.reason === failure.reason,
        ) === index)
        .map((failure) => (
          <FormErrorNotice key={`${failure.side}-${failure.id}-${failure.name}-${failure.bold}`} reveal={false} message={
            <span>{labelFontFailure(failure.name, `${failure.side === 'back' ? 'Back' : 'Front'}: ${failure.element}`, failure.reason)}</span>
          }>
            <div className="button-row">
              {doc?.workflowVersion === 1 && canEdit && !labelSide(doc, failure.side).elements.find((entry) => entry.id === failure.id)?.locked && (
                <button type="button" className="text-button" onClick={() => useBundledFallback(failure)}>Use DM Sans</button>
              )}
              {!pdfFontCheck?.failures.includes(failure) && (
                <button type="button" className="text-button" onClick={() => retryFonts((count) => count + 1)}>Retry font</button>
              )}
            </div>
          </FormErrorNotice>
        ))}
  </>)
  return (
    <div
      className={`label-studio${editing ? ' studio-editing' : ''}${editing && expanded ? ' studio-expanded' : ''}${section === 'Labels' ? ' studio-label-library' : ''}`}
    >
      <style>{fontCss()}</style>
      <style>
        {fontCss(
          [
            ...(doc
              ? labelSides(doc).flatMap((side) => labelSide(doc, side).elements)
              : []
            ).flatMap((e) => [
              e.font,
              ...(e.textRuns || []).map((r) => r.font),
            ]),
            ...libraryRecords.flatMap((t) =>
              labelSides(t)
                .flatMap((side) => labelSide(t, side).elements)
                .flatMap((e) => [
                  e.font,
                  ...(e.textRuns || []).map((r) => r.font),
                ]),
            ),
            brandDraft.headingFont,
            brandDraft.bodyFont,
            brandDraft.complianceFont,
            brandDraft.secondaryHeadingFont,
            brandDraft.accentFont,
          ].filter(Boolean),
          customFonts,
          fontRetry,
        )}
      </style>
      {!editing && fontNotices}
      {section === 'Labels' && (
        <div className="studio-gallery-heading">
          <h1>Labels</h1>
          <button
            className="btn"
            disabled={saveBusy}
            onClick={() => createLabel()}
          >
            <Plus size={18} /> Create label
          </button>
        </div>
      )}
      <div className="section-workspace">
        {!editing && <SectionNavigation name="Labels" active={section === 'Print & Export' && !labelPrinting ? 'Preview' : section}>
          {sections.map((s) => (
            <button
              key={s}
              className={section === s ? 'active' : ''}
              aria-current={section === s ? 'page' : undefined}
              onClick={() => navigateStudio(s)}
            >
              {s === 'Print & Export' && !labelPrinting ? 'Preview' : s}
            </button>
          ))}
          {doc && (
            <button
              className={section === 'Editor' ? 'active' : ''}
              aria-current={section === 'Editor' ? 'page' : undefined}
              onClick={() => setSection('Editor')}
            >
              Editor <ArrowRight size={15} />
            </button>
          )}
        </SectionNavigation>}
        <div className="section-workspace-content">
          {!editing && libraryStatus && (
            <p className="studio-notice" role="status">
              {libraryStatus}
            </p>
          )}
          {deleteTargets && (
            <DeleteDesignDialog
              documents={deleteTargets}
              kind="label"
              openDocumentId={doc?.id}
              affectedProducts={w.products
                .filter((p) =>
                  deleteTargets.some(
                    (t) => t.id === p.labelDesignId || t.productId === p.id,
                  ),
                )
                .map((p) => p.name)}
              onDelete={deleteDesigns}
              onClose={() => setDeleteTargets(null)}
            />
          )}
          {!editing && section !== 'Labels' && section !== 'Print & Export' && recoveryTools}
          {!editing && doc && section !== 'Print & Export' && (
            <div className="studio-recovery-bar">
              <button className="btn secondary" onClick={exportRecovery}>
                Export editable recovery file
              </button>
            </div>
          )}
          {!editing && draftStatus && section !== 'Print & Export' && (
            <p
              role={
                draftStatus.startsWith('Recovery checkpoint failed')
                  ? 'alert'
                  : 'status'
              }
              className="studio-notice"
            >
              {draftStatus}
            </p>
          )}
          {section !== 'Editor' && section !== 'Print & Export' && (
            <FormErrorNotice message={error} />
          )}
          {!editing && !canEdit && (
            <p className="studio-notice">
              Preview available. Connect as an Owner or Manager to save, upload,
              and export.
            </p>
          )}
          {section === 'Labels' && (
            <>
              <div className="studio-gallery-toolbar">
                <label className="search-field">
                  <Search size={18} />
                  <span className="sr-only">Search labels</span>
                  <input
                    placeholder="Search labels…"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value)
                    }}
                  />
                </label>
                <Control label="Style filter">
                  <select
                    value={filter}
                    onChange={(e) => {
                      setFilter(e.target.value)
                    }}
                  >
                    {labelFilters.map((f) => (
                      <option key={f}>{f}</option>
                    ))}
                  </select>
                </Control>
                {recoveryTools}
              </div>
              {!filteredRecords.length && (
                <p className="calm-empty">
                  No labels to show. Create a label or clear the search.
                </p>
              )}
              <div className="studio-selection-toolbar">
                <label>
                  <input
                    type="checkbox"
                    aria-label="Select All filtered labels"
                    disabled={!canEdit || saveBusy || !selectableLabels.length}
                    checked={
                      selectableLabels.length > 0 &&
                      selectableLabels.every((d) => selectedIds.includes(d.id))
                    }
                    onChange={(event) =>
                      setSelectedIds((ids) =>
                        event.target.checked
                          ? [
                              ...new Set([
                                ...ids,
                                ...selectableLabels.map((d) => d.id),
                              ]),
                            ]
                          : ids.filter(
                              (id) =>
                                !selectableLabels.some((d) => d.id === id),
                            ),
                      )
                    }
                  />{' '}
                  Select All matching labels ({selectableLabels.length})
                </label>
                <span role="status">{selectedLabels.length} selected</span>
              </div>
              {selectedLabels.length > 0 && (
                <div className="studio-bulk-actions">
                  <strong>{selectedLabels.length} selected</strong>
                  <button
                    className="text-button"
                    disabled={saveBusy}
                    onClick={() => setSelectedIds([])}
                  >
                    Clear selection
                  </button>
                  <button
                    className="text-button studio-delete-button"
                    disabled={!canEdit || saveBusy}
                    onClick={() => setDeleteTargets(selectedLabels)}
                  >
                    Delete Selected
                  </button>
                  {!canEdit && (
                    <span>
                      Deletion requires a connected Owner or Manager account.
                    </span>
                  )}
                </div>
              )}
              <div className="studio-label-list">
                {filteredRecords.map((t) => {
                  const linkedSource = labelSource(w, t, initialProductId)
                  const linkedProducts = w.products.filter(
                    (p) => p.labelDesignId === t.id || p.id === t.productId,
                  )
                  const labelData = resolveLabelData(
                    w,
                    linkedSource,
                    w.brand_kits?.find((b) => b.id === t.brandId),
                    t.ingredientMerge,
                    undefined,
                    t.id,
                  )
                  const product = w.products.find(
                    (p) => p.id === sourceProductId(linkedSource),
                  )
                  return (
                    <article className="studio-label-row" key={t.id}>
                      <label className="studio-card-selection">
                        <input
                          type="checkbox"
                          aria-label={'Select ' + t.name}
                          disabled={!canEdit || saveBusy}
                          checked={selectedIds.includes(t.id)}
                          onChange={(event) =>
                            setSelectedIds((ids) =>
                              event.target.checked
                                ? [...new Set([...ids, t.id])]
                                : ids.filter((id) => id !== t.id),
                            )
                          }
                        />
                        <span className="sr-only">Select {t.name}</span>
                      </label>
                      <div className="studio-label-thumbnail">
                        <PairedLabelPreview
                          document={t}
                          data={labelData}
                          assets={assets}
                          maxHeight={190}
                        />
                      </div>
                      <div className="studio-label-description">
                        <h3>{t.name}</h3>
                        <p>
                          {linkedProducts.length
                            ? linkedProducts.map((p) => p.name).join(', ')
                            : product?.name || 'No product linked.'}
                        </p>
                        {linkedProducts.length > 1 && (
                          <small>{linkedProducts.length} linked products</small>
                        )}
                        <p>
                          Width {(t.width / 72).toFixed(2)} in · Height{' '}
                          {(t.height / 72).toFixed(2)} in
                        </p>
                        <p>
                          {t.format === 'front-back'
                            ? 'Front + Back'
                            : 'Front-only'}
                        </p>
                        {t.workflowVersion !== 1 && (
                          <span
                            className="studio-preserved-badge"
                            title="Original artwork stays intact. Edit opens an independent unsaved copy; preview/print uses the original."
                          >
                            {linkedProducts.length > 1
                              ? 'Preserved shared design'
                              : 'Preserved design'}
                          </span>
                        )}
                        {!canEdit && (
                          <small>
                            Deletion requires a connected Owner or Manager
                            account.
                          </small>
                        )}
                      </div>
                      <div className="studio-library-actions">
                        <button
                          className="text-button"
                          aria-label={`${labelPrinting ? 'Preview/Print' : 'View label'} ${t.name}`}
                          onClick={() => {
                            if (choose(t, true)) setSection('Print & Export')
                          }}
                        >
                          {labelPrinting ? 'Preview/Print' : 'View label'}
                        </button>
                        <button
                          className="text-button"
                          aria-label={'Edit ' + t.name}
                          onClick={() =>
                            t.workflowVersion === 1
                              ? choose(t, true)
                              : duplicateLabel(t)
                          }
                        >
                          Edit
                        </button>
                        <button
                          className="text-button"
                          aria-label={'Duplicate ' + t.name}
                          disabled={!canEdit || saveBusy}
                          onClick={() => duplicateLabel(t)}
                        >
                          <Copy size={16} /> Duplicate
                        </button>
                        <button
                          className="text-button studio-delete-button"
                          aria-label={'Delete ' + t.name}
                          disabled={!canEdit || saveBusy}
                          onClick={() => setDeleteTargets([t])}
                        >
                          <Trash2 size={18} /> Delete
                        </button>
                      </div>
                    </article>
                  )
                })}
              </div>
            </>
          )}
          {section === 'Editor' && doc && (
            <>
              <div
                className="studio-editor-toolbar"
                role="group"
                aria-label="Label editor actions"
              >
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Back to labels"
                  title="Back to labels"
                  onClick={() => navigateStudio('Labels')}
                >
                  <ArrowLeft size={19} />
                </button>
                <label className="studio-editor-name">
                  <span className="sr-only">Label name</span>
                  <input
                    value={doc.name}
                    readOnly={doc.workflowVersion !== 1}
                    onChange={(event) => change({ name: event.target.value })}
                  />
                </label>
                <span className="studio-save-state" role="status">
                  {saveBusy
                    ? 'Saving…'
                    : saveFailed
                      ? 'Save failed — changes remain unsaved'
                      : dirty
                        ? 'Unsaved changes'
                        : savedTime
                          ? 'Saved ' +
                            new Date(savedTime).toLocaleTimeString([], {
                              hour: 'numeric',
                              minute: '2-digit',
                            })
                          : 'Saved'}
                </span>
                <button
                  type="button"
                  className="studio-source-chip"
                  onClick={openSetup}
                  aria-label="Change label source"
                >
                  <span>
                    {w.products.find(
                      (product) => product.id === sourceProductId(source),
                    )?.name ||
                      sourceRows.find((row) => row.id === source.id)?.name ||
                      'Choose product'}
                  </span>
                  <span>Change</span>
                </button>
                <button
                  type="button"
                  className="icon-button studio-undo"
                  aria-label="Undo"
                  title="Undo"
                  onClick={undo}
                >
                  <Undo2 size={18} />
                </button>
                <button
                  type="button"
                  className="icon-button studio-redo"
                  aria-label="Redo"
                  title="Redo"
                  onClick={redo}
                >
                  <Redo2 size={18} />
                </button>
                <button
                  type="button"
                  className="text-button studio-top-zoom"
                  onClick={fitStage}
                  title="Fit to screen"
                  aria-label="Fit to screen"
                >
                  {fit ? 'Fit' : Math.round(zoom * 100) + '%'}
                </button>
                <button
                  ref={propertiesTrigger}
                  type="button"
                  className="icon-button studio-properties-toggle"
                  aria-label="Toggle properties"
                  title="Properties"
                  aria-expanded={propertiesOpen}
                  aria-controls={`${studioId}-properties`}
                  onClick={toggleProperties}
                >
                  <PanelRight size={18} />
                </button>
                {recoveryTools}
                <button
                  type="button"
                  className="icon-button studio-expand-toggle"
                  aria-label={
                    expanded
                      ? 'Exit full-screen editor'
                      : 'Expand to full-screen editor'
                  }
                  title={
                    expanded
                      ? 'Exit full-screen editor'
                      : 'Expand to full-screen editor'
                  }
                  onClick={() => setExpanded(!expanded)}
                >
                  {expanded ? <Minimize size={17} /> : <Maximize size={17} />}
                </button>
                <button
                  type="button"
                  className="icon-button studio-design-copy"
                  aria-label="Duplicate design"
                  title="Duplicate design"
                  disabled={saveBusy || !canEdit}
                  onClick={() => duplicateLabel(doc)}
                >
                  <Copy size={17} />
                </button>
                <button
                  type="button"
                  className="btn secondary studio-editor-cancel"
                  disabled={saveBusy}
                  onClick={cancelEditor}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn"
                  aria-label={saveFailed ? 'Retry save' : 'Save'}
                  disabled={
                    busy || saveBusy || !canEdit || doc.workflowVersion !== 1
                  }
                  onClick={() => void saveDocument()}
                >
                  <Save size={16} /> {saveFailed ? 'Retry' : 'Save'}
                </button>
                <button
                  type="button"
                  className="btn secondary studio-preview-trigger"
                  aria-label={labelPrinting ? 'Preview/Print' : 'Preview label'}
                  title={labelPrinting ? 'Preview/Print' : 'Preview label'}
                  onClick={() => setSection('Print & Export')}
                >
                  {labelPrinting && <Printer size={17} />} <span>{labelPrinting ? 'Preview/Print' : 'Preview label'}</span>
                </button>
              </div>
              <div className="studio-editor-notices">
                {fontNotices}
                <FormErrorNotice message={error} reveal={false} />
                {recoveryMessage && recoveryMessage !== dismissedRecovery && (
                  <div className="studio-editor-toast">
                    <p
                      role={
                        recoveryMessage.startsWith('Recovery checkpoint failed')
                          ? 'alert'
                          : 'status'
                      }
                    >
                      {recoveryMessage}
                    </p>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label="Dismiss recovery notification"
                      onClick={() => dismissRecovery(recoveryMessage)}
                    >
                      <X size={16} />
                    </button>
                  </div>
                )}
              </div>
              <div
                className="studio-editor"
                data-tool-open={!!left}
                data-properties-open={propertiesOpen}
              >
                <nav
                  ref={railRef}
                  className="studio-tool-rail"
                  aria-label="Editor tools"
                >
                  {(
                    [
                      ['Design', 'Design', LayoutTemplate],
                      ['Elements', 'Add', Shapes],
                      ['Fields', 'Fields', Type],
                      ['Uploads', 'Uploads', Upload],
                      ['Graphics Library', 'Graphics', Image],
                      ['Brand Kit', 'Brand', Palette],
                      ['Layers', 'Layers', Layers],
                      ['Setup', 'Setup', Database],
                    ] as const
                  ).map(([name, shortName, Icon]) => (
                    <button
                      key={name}
                      type="button"
                      aria-label={name}
                      aria-pressed={left === name}
                      aria-controls={`${studioId}-tools`}
                      onClick={() => {
                        setLeft(left === name ? '' : name)
                        setToolSearch('')
                        if (window.matchMedia?.('(max-width: 1100px)').matches)
                          setPropertiesOpen(false)
                      }}
                    >
                      <Icon size={18} />
                      <span>{name}</span>
                      <span className="studio-tool-short">{shortName}</span>
                    </button>
                  ))}
                </nav>
                <aside
                  id={`${studioId}-tools`}
                  className="studio-left panel"
                  hidden={!left}
                  aria-label={left || 'Label tools'}
                >
                  <div className="studio-drawer-heading">
                    <h2>{left === 'Setup' ? 'Label setup' : left}</h2>
                    <button
                      className="icon-button"
                      type="button"
                      aria-label="Close tool panel"
                      onClick={closeTools}
                    >
                      <X size={18} />
                    </button>
                  </div>
                  {left === 'Setup' && (
                    <div className="studio-inspector-fields">
                      {sourceControls()}
                      {doc.workflowVersion === 1 &&
                        manualLabelFields(doc).length > 0 &&
                        doc.manualTextReviewedFor !== sourceKey(source) && (
                          <section
                            className="studio-manual-review"
                            role="alert"
                          >
                            <h3>Review manually entered text</h3>
                            <p>
                              The selected product changed or this design has no
                              recorded product source. Product-linked fields
                              update automatically. This editable text stays as
                              entered:
                            </p>
                            <ul>
                              {manualLabelFields(doc).map((field) => (
                                <li key={field.id}>
                                  {field.side === 'back' ? 'Back' : 'Front'}:{' '}
                                  {field.text}
                                </li>
                              ))}
                            </ul>
                          </section>
                        )}
                      <div className="studio-set-toolbar">
                        <Control label="Label format">
                          <select
                            value={doc.format || 'single'}
                            onChange={(e) => {
                              if (e.target.value === 'front-back')
                                change({
                                  format: 'front-back',
                                  renderVersion: 2,
                                  back: { ...labelLayout(doc), elements: [] },
                                })
                              else if (
                                !doc.back?.elements.length ||
                                window.confirm(
                                  'Remove the Back layout from this draft? The saved version remains in history.',
                                )
                              ) {
                                change({ format: 'single', back: undefined })
                                setEditorSide('front')
                              }
                            }}
                          >
                            <option value="single">Single label</option>
                            <option value="front-back">
                              Front + Back labels
                            </option>
                          </select>
                        </Control>
                      </div>
                      <h3>Label size &amp; type</h3>
                      <Control label="Label type">
                        <select
                          value={editorDoc.labelType}
                          onChange={(e) =>
                            change({ labelType: e.target.value })
                          }
                        >
                          {labelTypes.map((t) => (
                            <option key={t}>{t}</option>
                          ))}
                        </select>
                      </Control>
                      <Control label="Label size">
                        <select
                          value=""
                          onChange={(e) => {
                            if (e.target.value === '') return
                            const size = labelSizes[Number(e.target.value)]
                            if (size) {
                              dimensions(size.w, size.h)
                              setDoc((prev) =>
                                prev ? { ...prev, round: !!size.round } : prev,
                              )
                            }
                          }}
                        >
                          <option value="">Custom / choose preset</option>
                          {labelSizes.map((s, i) => (
                            <option key={s.name} value={i}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </Control>
                      <Control label="Dimension display">
                        <select
                          value={displayUnit}
                          onChange={(e) => {
                            setDisplayUnit(e.target.value as typeof displayUnit)
                            change({
                              displayUnit: e.target.value as typeof displayUnit,
                            })
                          }}
                        >
                          <option value="in">Inches</option>
                          <option value="mm">Millimeters</option>
                          <option value="px">Pixels (96 DPI screen)</option>
                        </select>
                      </Control>
                      <div className="studio-two">
                        {number(
                          'Width (' + displayUnit + ')',
                          Number(
                            (
                              editorDoc.width /
                              (displayUnit === 'in'
                                ? 72
                                : displayUnit === 'mm'
                                  ? 72 / 25.4
                                  : 0.75)
                            ).toFixed(2),
                          ),
                          (v) =>
                            dimensions(
                              v *
                                (displayUnit === 'in'
                                  ? 72
                                  : displayUnit === 'mm'
                                    ? 72 / 25.4
                                    : 0.75),
                              editorDoc.height,
                            ),
                          0.5,
                        )}
                        {number(
                          'Height (' + displayUnit + ')',
                          Number(
                            (
                              editorDoc.height /
                              (displayUnit === 'in'
                                ? 72
                                : displayUnit === 'mm'
                                  ? 72 / 25.4
                                  : 0.75)
                            ).toFixed(2),
                          ),
                          (v) =>
                            dimensions(
                              editorDoc.width,
                              v *
                                (displayUnit === 'in'
                                  ? 72
                                  : displayUnit === 'mm'
                                    ? 72 / 25.4
                                    : 0.75),
                            ),
                          0.5,
                        )}
                      </div>
                      <button
                        className="btn secondary"
                        onClick={() =>
                          dimensions(editorDoc.height, editorDoc.width)
                        }
                      >
                        Rotate orientation
                      </button>
                      {color(
                        'Label background',
                        editorDoc.background,
                        editorDoc.backgroundOpacity ?? 1,
                        (d, c) => ({
                          ...d,
                          background: c.hex,
                          backgroundOpacity: c.opacity,
                        }),
                        true,
                      )}
                      {!doc.round && doc.format !== 'front-back' && (
                        <details className="studio-recovery-panel studio-check">
                          <summary>
                            Outer label · repeating contents block
                          </summary>
                          <p className="form-hint">
                            Assortments uses this layout in place of the
                            single-product artwork. It prints the pack name,
                            quantities, and one reviewed section per included
                            product. Save the design, then select it under
                            Labels → Assortments for an actual-size preview.
                          </p>
                          {number(
                            'Minimum assortment text (pt)',
                            (doc.assortmentLayout || defaultAssortmentLayout)
                              .minimumFontSize,
                            (minimumFontSize) =>
                              change({
                                assortmentLayout: {
                                  ...(doc.assortmentLayout ||
                                    defaultAssortmentLayout),
                                  minimumFontSize,
                                },
                              }),
                            7,
                            36,
                          )}
                          {(
                            Object.keys(
                              assortmentParentFields,
                            ) as (keyof typeof assortmentParentFields)[]
                          ).map((field) => {
                            const layout =
                              doc.assortmentLayout || defaultAssortmentLayout
                            return (
                              <label
                                key={field}
                                className="studio-assortment-field"
                              >
                                <input
                                  type="checkbox"
                                  checked={layout.parentFields.includes(field)}
                                  onChange={(event) =>
                                    change({
                                      assortmentLayout: {
                                        ...layout,
                                        parentFields: event.target.checked
                                          ? [...layout.parentFields, field]
                                          : layout.parentFields.filter(
                                              (entry) => entry !== field,
                                            ),
                                      },
                                    })
                                  }
                                />
                                {assortmentParentFields[field]}
                              </label>
                            )
                          })}
                        </details>
                      )}
                      {labelCheck}
                    </div>
                  )}
                  {left === 'Design' && (
                    <div className="studio-inspector-fields">
                      {doc.workflowVersion !== 1 && (
                        <p className="studio-notice">
                          This existing design is preserved. Duplicate it to
                          edit an independent label.
                        </p>
                      )}
                      {doc.workflowVersion === 1 && (
                        <>
                          <p className="studio-small-note">
                            {doc.revision === 0
                              ? 'Unsaved draft. Save creates a label; Cancel creates no record.'
                              : 'Starting from a template creates a separate draft; the saved design stays intact.'}
                          </p>
                          <button
                            className="text-button"
                            onClick={() => setShowStarters(!showStarters)}
                          >
                            Choose a starting design (optional)
                          </button>
                          {showStarters && (
                            <div className="studio-starters">
                              {systemLabelTemplates.map((t) => (
                                <button
                                  className="btn secondary"
                                  key={t.id}
                                  onClick={() => createLabel(t)}
                                >
                                  {t.name}
                                </button>
                              ))}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}
                  {left === 'Brand Kit' && (
                    <div className="studio-inspector-fields">
                      <Control label="Brand kit">
                        <select
                          value={brandId}
                          onChange={(e) => {
                            setBrandId(e.target.value)
                            if (doc?.workflowVersion === 1)
                              change({ brandId: e.target.value })
                          }}
                        >
                          <option value="">Business defaults</option>
                          {(w.brand_kits || []).map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name}
                            </option>
                          ))}
                        </select>
                      </Control>
                      {defaultBusinessLogo && (
                        <button
                          className="btn secondary"
                          onClick={() =>
                            add({
                              ...newElement('image'),
                              assetId: defaultBusinessLogo.id,
                              condition: 'nonempty',
                              width: 70,
                              height: 70,
                            })
                          }
                        >
                          Add business logo
                        </button>
                      )}
                      {brand?.primaryLogoAssetId && brand.primaryLogoAssetId !== defaultBusinessLogo?.id && (
                        <button className="btn secondary" onClick={() => add({
                          ...newElement('image'), assetId: brand.primaryLogoAssetId, width: 70, height: 70,
                        })}>Add kit logo override</button>
                      )}
                      {brand && (
                        <button
                          className="btn secondary"
                          onClick={() =>
                            change({
                              background: brand.colors[1] || '#ffffff',
                              elements: applyFontPairing(editorDoc.elements, {
                                name: 'Brand Kit',
                                heading: brand.headingFont || 'Oswald',
                                body: brand.bodyFont || 'DM Sans',
                                compliance: brand.complianceFont || 'DM Sans',
                                accent: brand.accentFont,
                              }).map((e) =>
                                e.locked
                                  ? e
                                  : {
                                      ...e,
                                      color: brand.colors[0] || '#292630',
                                    },
                              ),
                            })
                          }
                        >
                          <Palette size={17} />
                          Apply brand style
                        </button>
                      )}
                      {brand && (
                        <>
                          <p>
                            Heading: {brand.headingFont || 'Oswald'} · Body:{' '}
                            {brand.bodyFont || 'DM Sans'}
                          </p>
                          <div
                            className="studio-editor-swatches"
                            aria-label="Brand colors"
                          >
                            {brand.colors.map((hex: string) => (
                              <span
                                key={hex}
                                style={{ backgroundColor: hex }}
                                title={hex}
                              />
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                  {left === 'Fields' && (
                    <div className="studio-element-list">
                      <Control label="Dynamic field">
                        <select
                          value=""
                          onChange={(e) => {
                            if (e.target.value)
                              add({
                                ...newElement(
                                  imageBindings.includes(e.target.value)
                                    ? 'image'
                                    : 'text',
                                  '',
                                  e.target.value,
                                ),
                                ...(imageBindings.includes(e.target.value)
                                  ? { width: 90, height: 90 }
                                  : {}),
                                condition: 'nonempty',
                              })
                          }}
                        >
                          <option value="">Choose a field…</option>
                          <optgroup label="Text fields">
                            {bindings
                              .filter((b) => !imageBindings.includes(b))
                              .map((b) => (
                                <option key={b} value={b}>
                                  {imageBindingNames[b] || b}
                                </option>
                              ))}
                          </optgroup>
                          <optgroup label="Images & graphics">
                            {imageBindings.map((b) => (
                              <option key={b} value={b}>
                                {imageBindingNames[b]}
                              </option>
                            ))}
                          </optgroup>
                        </select>
                      </Control>
                      <h3>Linked image fields</h3>
                      <p className="studio-small-note">
                        Follow the selected product or business automatically.
                      </p>
                      {imageBindings.map((binding) => (
                        <button
                          key={binding}
                          className="btn secondary"
                          onClick={() =>
                            add({
                              ...newElement('image'),
                              binding,
                              condition: 'nonempty',
                              width: 90,
                              height: 90,
                            })
                          }
                        >
                          <ImagePlus size={17} />
                          <span>{imageBindingNames[binding]}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {left === 'Graphics Library' && (
                    <div className="studio-element-list">
                      <details>
                        <summary>Original bakery illustrations</summary>
                        <div className="studio-graphic-grid">
                          {Object.keys(bakeryGraphics).map((g) => (
                            <button
                              title={g}
                              aria-label={'Add ' + g}
                              key={g}
                              onClick={() =>
                                add({
                                  ...newElement('illustration'),
                                  graphic: g,
                                  width: 60,
                                  height: 60,
                                })
                              }
                            >
                              <svg viewBox="0 0 100 100">
                                <path d={bakeryGraphics[g]} />
                              </svg>
                              <small>{g}</small>
                            </button>
                          ))}
                        </div>
                      </details>
                    </div>
                  )}
                  {left === 'Elements' && (
                    <div className="studio-element-list">
                      <h3>Add to your label</h3>
                      <button onClick={() => add(newElement())}>
                        <Type size={18} />
                        <span>Static text</span>
                      </button>
                      <button
                        onClick={() =>
                          add({
                            ...newElement('shape'),
                            width: 100,
                            height: 50,
                          })
                        }
                      >
                        <Shapes size={18} />
                        <span>Shape</span>
                      </button>
                      <button onClick={() => add(newElement('line'))}>
                        — Line / divider
                      </button>
                      <button
                        onClick={() =>
                          add({
                            ...newElement('border'),
                            width: editorDoc.width - 36,
                            height: editorDoc.height - 36,
                          })
                        }
                      >
                        <Grid2X2 size={18} />
                        <span>Border</span>
                      </button>
                      <div className="studio-small-note">
                        Select an element to edit it. Drag to move; use its
                        corner to resize. Arrow keys move precisely. Ctrl/Cmd+C
                        and V copy and paste.
                      </div>
                    </div>
                  )}
                  {left === 'Uploads' && (
                    <div className="studio-element-list">
                      <Control label="Search uploads">
                        <input
                          type="search"
                          value={toolSearch}
                          onChange={(event) =>
                            setToolSearch(event.target.value)
                          }
                        />
                      </Control>
                      <button
                        type="button"
                        className="btn secondary"
                        onClick={() => navigateStudio('Graphics Library')}
                      >
                        Manage uploads
                      </button>
                      <label className="btn secondary studio-quick-upload">
                        <Upload size={17} /> Upload graphic
                        <input
                          className="sr-only"
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          disabled={!canEdit || busy}
                          onChange={(event) => {
                            const file = event.currentTarget.files?.[0]
                            if (file) void upload(file, 'library')
                            event.currentTarget.value = ''
                          }}
                        />
                      </label>
                      {assets
                        .filter((asset) =>
                          asset.name
                            .toLowerCase()
                            .includes(toolSearch.toLowerCase()),
                        )
                        .map((a) => (
                          <button
                            className="studio-asset-row"
                            key={a.id}
                            onClick={() =>
                              add({
                                ...newElement('image'),
                                assetId: a.id,
                                width: 90,
                                height: (90 * a.heightPx) / a.widthPx,
                              })
                            }
                          >
                            <img src={a.fileUrl} alt="" />
                            <span>{a.name}</span>
                          </button>
                        ))}
                    </div>
                  )}
                  {left === 'Layers' && (
                    <div className="studio-layer-list">
                      {[...editorDoc.elements].reverse().map((e) => (
                        <div
                          key={e.id}
                          className={selected === e.id ? 'selected' : ''}
                        >
                          <button onClick={() => setSelected(e.id)}>
                            {e.binding || e.text || e.type}
                          </button>
                          <button
                            aria-label={
                              (e.hidden ? 'Show ' : 'Hide ') +
                              (e.binding || e.type)
                            }
                            onClick={() =>
                              change({
                                elements: editorDoc.elements.map((x) =>
                                  x.id === e.id
                                    ? { ...x, hidden: !x.hidden }
                                    : x,
                                ),
                              })
                            }
                          >
                            {e.hidden ? (
                              <EyeOff size={16} />
                            ) : (
                              <Eye size={16} />
                            )}
                          </button>
                          <button
                            aria-label={
                              (e.locked ? 'Unlock ' : 'Lock ') +
                              (e.binding || e.type)
                            }
                            onClick={() =>
                              change({
                                elements: editorDoc.elements.map((x) =>
                                  x.id === e.id
                                    ? { ...x, locked: !x.locked }
                                    : x,
                                ),
                              })
                            }
                          >
                            {e.locked ? (
                              <LockKeyhole size={16} />
                            ) : (
                              <UnlockKeyhole size={16} />
                            )}
                          </button>
                        </div>
                      ))}
                      {!editorDoc.elements.length && (
                        <p>Add text, graphics, or shapes to begin.</p>
                      )}
                    </div>
                  )}
                </aside>
                <div className="studio-stage-area">
                  <div className="studio-stage-frame">
                    <div
                      className="studio-scroll-stage"
                      ref={stageRef}
                      role="region"
                      tabIndex={0}
                      aria-label="Label canvas. Hold Space and drag to pan."
                      onPointerDownCapture={(event) => {
                        if (event.pointerType === 'mouse' && event.button === 0)
                          event.currentTarget.focus({ preventScroll: true })
                      }}
                      onContextMenu={(event) => {
                        const id = (event.target as Element)
                          .closest('[data-element]')
                          ?.getAttribute('data-element')
                        if (!id) return
                        event.preventDefault()
                        setSelected(id)
                        setElementMenu({ x: event.clientX, y: event.clientY })
                      }}
                      onKeyDown={(event) => {
                        if (
                          !element ||
                          !(
                            event.key === 'ContextMenu' ||
                            (event.shiftKey && event.key === 'F10')
                          )
                        )
                          return
                        event.preventDefault()
                        const bounds =
                          event.currentTarget.getBoundingClientRect()
                        setElementMenu({
                          x: bounds.left + bounds.width / 2,
                          y: bounds.top + 20,
                        })
                      }}
                      onPointerDown={(event) => {
                        if (
                          event.button !== 0 ||
                          event.target !== event.currentTarget ||
                          drag.current
                        )
                          return
                        const bounds =
                          event.currentTarget.getBoundingClientRect()
                        // Scrollbar gutters are controls, not blank workspace.
                        if (
                          event.clientX - bounds.left >=
                            event.currentTarget.clientWidth ||
                          event.clientY - bounds.top >=
                            event.currentTarget.clientHeight
                        )
                          return
                        backgroundPress.current = {
                          x: event.clientX,
                          y: event.clientY,
                          pointerId: event.pointerId,
                        }
                      }}
                      onPointerMove={(event) => {
                        const press = backgroundPress.current
                        if (
                          press &&
                          Math.hypot(
                            event.clientX - press.x,
                            event.clientY - press.y,
                          ) > 4
                        )
                          backgroundPress.current = null
                      }}
                      onPointerUp={(event) => {
                        const press = backgroundPress.current
                        backgroundPress.current = null
                        if (
                          press &&
                          press.pointerId === event.pointerId &&
                          Math.hypot(
                            event.clientX - press.x,
                            event.clientY - press.y,
                          ) <= 4 &&
                          !drag.current
                        )
                          setSelected('')
                      }}
                      onPointerCancel={() => {
                        backgroundPress.current = null
                      }}
                      onPointerLeave={() => {
                        backgroundPress.current = null
                      }}
                    >
                      <div
                        className={`studio-paper ${bleed ? 'with-bleed' : ''}`}
                        style={{
                          width: ((editorDoc.width * 96) / 72) * zoom,
                          height: ((editorDoc.height * 96) / 72) * zoom,
                        }}
                        onPointerDown={(event) => {
                          const target = event.target as Element,
                            id = target
                              .closest('[data-element]')
                              ?.getAttribute('data-element'),
                            e = editorDoc.elements.find((x) => x.id === id)
                          if (!e) {
                            if (
                              target.closest('.studio-ruler') ||
                              event.button !== 0
                            )
                              return
                            backgroundPress.current = {
                              x: event.clientX,
                              y: event.clientY,
                              pointerId: event.pointerId,
                            }
                            return
                          }
                          backgroundPress.current = null
                          if (
                            event.shiftKey &&
                            element?.type === 'text' &&
                            e.type === 'text'
                          ) {
                            setAdditionalText((ids) =>
                              e.id === selected
                                ? ids
                                : ids.includes(e.id)
                                  ? ids.filter((id) => id !== e.id)
                                  : [...ids, e.id],
                            )
                            event.preventDefault()
                            return
                          }
                          setSelected(e.id)
                          if (e.locked || event.button > 0) return
                          event.preventDefault()
                          event.currentTarget.setPointerCapture?.(
                            event.pointerId,
                          )
                          const handle =
                              target
                                .closest('[data-handle]')
                                ?.getAttribute('data-handle') || '',
                            point = labelPoint(event)
                          drag.current = {
                            id: e.id,
                            x: point.x,
                            y: point.y,
                            original: structuredClone(editorDoc),
                            master: structuredClone(doc),
                            mode:
                              handle === 'rotate'
                                ? 'rotate'
                                : handle
                                  ? 'resize'
                                  : 'move',
                            handle:
                              handle && handle !== 'rotate'
                                ? (handle as ResizeHandle)
                                : undefined,
                            angle: pointerAngle(e, point),
                            moved: false,
                          }
                          if (handle === 'rotate') setRotating(true)
                        }}
                        onPointerMove={(event) => {
                          const move = drag.current
                          if (!move) return
                          const point = labelPoint(event),
                            dx = point.x - move.x,
                            dy = point.y - move.y,
                            original = move.original.elements.find(
                              (e) => e.id === move.id,
                            )!
                          if (!move.moved && Math.hypot(dx, dy) < 0.5) return
                          move.moved = true
                          const round = (v: number) =>
                            snap ? Math.round(v / 3) * 3 : v
                          let patch: Partial<LabelElement> | null = null
                          if (move.mode === 'rotate') {
                            const raw =
                              elementAngle(original) +
                              pointerAngle(original, point) -
                              move.angle
                            patch = setElementAngle(
                              original,
                              angleSnap !== event.shiftKey
                                ? snapAngle(raw)
                                : normalizeAngle(raw),
                            )
                          } else if (move.mode === 'resize' && move.handle)
                            patch = resizeElement(
                              original,
                              move.handle,
                              point,
                              {
                                // Shift temporarily toggles proportional resizing.
                                keepAspect:
                                  (aspectLocks[original.id] ??
                                    keepsAspect(original)) !== event.shiftKey,
                                snap:
                                  snap && !original.rotation
                                    ? (v) => Math.round(v / 3) * 3
                                    : undefined,
                              },
                            )
                          const nextSide = {
                            ...move.original,
                            elements: move.original.elements.map((e) => {
                              if (patch)
                                return e.id === move.id ? { ...e, ...patch } : e
                              if (
                                (e.id === move.id ||
                                  (original.groupId &&
                                    original.groupId === e.groupId)) &&
                                !e.locked
                              )
                                return {
                                  ...e,
                                  x: round(e.x + dx),
                                  y: round(e.y + dy),
                                }
                              return e
                            }),
                          }
                          setDoc(
                            editorSide === 'back' && doc.back
                              ? { ...doc, back: labelLayout(nextSide) }
                              : { ...doc, ...labelLayout(nextSide) },
                          )
                        }}
                        onPointerUp={() => {
                          const move = drag.current
                          if (move) {
                            drag.current = null
                            setRotating(false)
                            // One continuous drag is one undo step; a plain click
                            // that only selects adds nothing to history.
                            if (move.moved) {
                              history.current = [
                                ...history.current.slice(-39),
                                move.master || move.original,
                              ]
                              future.current = []
                              setStatus('Unsaved changes')
                            }
                          }
                        }}
                        onPointerCancel={() => {
                          if (drag.current) {
                            setDoc(drag.current.master || drag.current.original)
                            drag.current = null
                            setRotating(false)
                          }
                        }}
                      >
                        {rulers && (
                          <div className="studio-ruler" aria-hidden="true">
                            {Array.from(
                              { length: Math.ceil(editorDoc.width / 72) },
                              (_, i) => (
                                <span key={i}>{i}″</span>
                              ),
                            )}
                          </div>
                        )}
                        <LabelCanvas
                          document={editorDoc}
                          data={data}
                          assets={assets}
                          svgRef={svgRef}
                          editor
                          selected={selected}
                          additionalSelected={selectedTextElements
                            .filter((entry) => entry.id !== selected)
                            .map((entry) => entry.id)}
                          safe={safe}
                          grid={grid}
                          zoom={zoom}
                          rotating={rotating}
                        />
                      </div>
                    </div>
                    {element && (
                      <div
                        ref={toolbarRef}
                        className="studio-selection-popover"
                        aria-label="Selected element controls"
                      >
                        {element.type === 'text' ? (
                          <LabelTextToolbar
                            key={`text-${element.id}`}
                            element={element}
                            onPatch={patchElement}
                            fontPicker={
                              <FontPicker
                                onUploadRequest={openFontUpload}
                                customFonts={customFonts}
                                compact
                                displayValue={
                                  selectedTextElements.some(
                                    (entry) =>
                                      textFontName(entry) !==
                                      textFontName(element),
                                  )
                                    ? 'Mixed fonts'
                                    : textFontName(element)
                                }
                                value={element.font}
                                disabled={
                                  element.locked || element.type !== 'text'
                                }
                                selectedRects={selectedTextRects}
                                pdfRequiresSfnt={
                                  doc.renderVersion === 2 ||
                                  doc.format === 'front-back'
                                }
                                nonEmbeddableFonts={nonEmbeddableFonts}
                                preferences={
                                  w.settings[0].currentFontPreferences
                                }
                                onPreferences={
                                  canEdit ? saveFontPreferences : undefined
                                }
                                onChange={applyFontToText}
                              />
                            }
                            colorPicker={elementColor(
                              'Text color',
                              'color',
                              'colorOpacity',
                              false,
                              true,
                            )}
                          />
                        ) : (
                          <fieldset
                            className="studio-object-colors"
                            aria-label="Object appearance"
                            disabled={element.locked}
                          >
                            {element.type === 'shape' &&
                              elementColor(
                                'Shape fill',
                                'fill',
                                'fillOpacity',
                                true,
                              )}
                            {element.type !== 'image' &&
                              elementColor(
                                element.type === 'illustration'
                                  ? 'Vector stroke color'
                                  : 'Stroke / border color',
                                'color',
                                'colorOpacity',
                                false,
                              )}
                            <LabelOpacityControl
                              element={element}
                              onPatch={patchElement}
                            />
                          </fieldset>
                        )}
                        <div className="studio-actions">
                          <button
                            className="icon-button"
                            aria-label="Duplicate element"
                            title="Duplicate element"
                            onClick={duplicate}
                          >
                            <Copy size={17} />
                          </button>
                          <button
                            className="icon-button"
                            aria-label="Delete element"
                            title="Delete element"
                            disabled={element.locked}
                            onClick={deleteElement}
                          >
                            <Trash2 size={17} />
                          </button>
                          <button
                            className="icon-button"
                            aria-label={
                              element.locked ? 'Unlock element' : 'Lock element'
                            }
                            title={
                              element.locked ? 'Unlock element' : 'Lock element'
                            }
                            onClick={toggleElementLock}
                          >
                            {element.locked ? (
                              <LockKeyhole size={17} />
                            ) : (
                              <UnlockKeyhole size={17} />
                            )}
                          </button>
                        </div>
                        <button
                          className="icon-button"
                          type="button"
                          aria-label="More element properties"
                          aria-expanded={propertiesOpen}
                          aria-controls={`${studioId}-properties`}
                          onClick={toggleProperties}
                        >
                          <SlidersHorizontal size={17} />
                        </button>
                      </div>
                    )}
                    {element && (
                      <DropdownMenu
                        modal={false}
                        open={!!elementMenu}
                        onOpenChange={(open) => {
                          if (!open) setElementMenu(null)
                        }}
                      >
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            aria-hidden="true"
                            tabIndex={-1}
                            className="studio-element-menu-anchor"
                            style={{
                              left: elementMenu?.x,
                              top: elementMenu?.y,
                            }}
                          />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                          onCloseAutoFocus={(event) => {
                            event.preventDefault()
                            stageRef.current?.focus({ preventScroll: true })
                          }}
                        >
                          <DropdownMenuItem onSelect={duplicate}>
                            Duplicate element
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={toggleElementLock}>
                            {element.locked ? 'Unlock element' : 'Lock element'}
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={openProperties}>
                            Position, align &amp; layer order
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={element.locked}
                            onSelect={deleteElement}
                          >
                            Delete element
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                  <div className="studio-pages-strip">
                    {sideNavigation}
                    {!doc.back ? (
                      <details className="studio-flyout studio-pages-menu">
                        <summary aria-label="Add label side">
                          <Plus size={17} /> <span>Add Back</span>
                        </summary>
                        <div>
                          <button
                            type="button"
                            className="text-button"
                            onClick={() => addBack(false)}
                          >
                            Blank Back
                          </button>
                          <button
                            type="button"
                            className="text-button"
                            onClick={() => addBack(true)}
                          >
                            Duplicate Front as Back
                          </button>
                        </div>
                      </details>
                    ) : (
                      <button
                        type="button"
                        className="icon-button"
                        aria-label="Swap Front and Back"
                        title="Swap Front and Back"
                        onClick={swapSides}
                      >
                        <ArrowLeftRight size={17} />
                      </button>
                    )}
                  </div>
                  <div className="studio-canvas-tools">
                    <span className="studio-dimension">
                      {(editorDoc.width / 72).toFixed(2)} ×{' '}
                      {(editorDoc.height / 72).toFixed(2)} in
                    </span>
                    <button
                      className="icon-button"
                      aria-label="Zoom out"
                      onClick={() => setZoom(zoom / 1.15)}
                    >
                      <ZoomOut size={18} />
                    </button>
                    <span>{Math.round(zoom * 100)}%</span>
                    <button
                      className="icon-button"
                      aria-label="Zoom in"
                      onClick={() => setZoom(zoom * 1.15)}
                    >
                      <ZoomIn size={18} />
                    </button>
                    <button
                      type="button"
                      className="text-button"
                      aria-pressed={fit}
                      onClick={fitStage}
                    >
                      Fit
                    </button>
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => setZoom(1)}
                    >
                      100%
                    </button>
                    <details className="studio-flyout studio-view-menu">
                      <summary>View</summary>
                      <div>
                        <label>
                          <input
                            type="checkbox"
                            checked={safe}
                            onChange={(e) => setSafe(e.target.checked)}
                          />
                          Safe area
                        </label>
                        <label>
                          <input
                            type="checkbox"
                            checked={grid}
                            onChange={(e) => setGrid(e.target.checked)}
                          />
                          Grid
                        </label>
                        <label>
                          <input
                            type="checkbox"
                            checked={snap}
                            onChange={(e) => setSnap(e.target.checked)}
                          />
                          Snap
                        </label>
                        <label title="Snap rotation to 15° steps. Hold Shift while rotating to toggle.">
                          <input
                            type="checkbox"
                            checked={angleSnap}
                            onChange={(e) => setAngleSnap(e.target.checked)}
                          />
                          Snap angles
                        </label>
                        <label>
                          <input
                            type="checkbox"
                            checked={bleed}
                            onChange={(e) => setBleed(e.target.checked)}
                          />
                          Bleed guide
                        </label>
                        <label>
                          <input
                            type="checkbox"
                            checked={rulers}
                            onChange={(event) =>
                              setRulers(event.target.checked)
                            }
                          />{' '}
                          Rulers
                        </label>
                      </div>
                    </details>
                  </div>
                </div>
                <aside
                  id={`${studioId}-properties`}
                  className="studio-inspector panel"
                  aria-label="Element properties"
                  hidden={!propertiesOpen}
                >
                  <div className="studio-drawer-heading">
                    <h2>Properties</h2>
                    <button
                      className="icon-button"
                      type="button"
                      aria-label="Close properties"
                      onClick={closeProperties}
                    >
                      <X size={18} />
                    </button>
                  </div>
                  {element ? (
                    <div className="studio-inspector-fields studio-element-fields">
                      <div className="studio-selection-heading">
                        <p
                          className="studio-small-note"
                          title={element.binding}
                        >
                          {element.binding
                            ? 'Linked text / artwork'
                            : element.type === 'text'
                              ? 'Manually entered text'
                              : element.type}
                          {element.locked ? ' · locked' : ''}
                        </p>
                      </div>
                      <LabelGeometryToolbar
                        element={element}
                        onPatch={patchElement}
                        elements={editorDoc.elements}
                        width={editorDoc.width}
                        height={editorDoc.height}
                        onElements={(elements) => change({ elements })}
                        onSelect={setSelected}
                        aspect={aspectLocks[element.id] ?? keepsAspect(element)}
                        onAspect={(locked) =>
                          setAspectLocks((previous) => ({
                            ...previous,
                            [element.id]: locked,
                          }))
                        }
                      />
                      {element.type === 'text' && (
                        <>
                          <Control label="Data binding">
                            <select
                              value={element.binding || ''}
                              disabled={element.locked}
                              onChange={(e) =>
                                patchElement({
                                  binding: e.target.value || undefined,
                                  textRuns: undefined,
                                })
                              }
                            >
                              <option value="">Static text</option>
                              {bindings
                                .filter((b) => !imageBindings.includes(b))
                                .map((b) => (
                                  <option key={b} value={b}>
                                    {imageBindingNames[b] || b}
                                  </option>
                                ))}
                            </select>
                          </Control>
                          {element.binding && (printDateBindings as readonly string[]).includes(element.binding) && (
                            <Control label="Date format">
                              <select
                                value={element.dateFormat || 'short'}
                                disabled={element.locked}
                                onChange={(e) => patchElement({ dateFormat: e.target.value as LabelDateFormat })}
                              >
                                {Object.entries(labelDateFormats).map(([key, example]) => (
                                  <option key={key} value={key}>{example}</option>
                                ))}
                              </select>
                            </Control>
                          )}
                          {!element.binding && (
                            <Control label="Text">
                              <textarea
                                value={element.text}
                                disabled={element.locked}
                                onChange={(e) =>
                                  patchElement(
                                    editStaticText(element, e.target.value),
                                  )
                                }
                                onSelect={(e) =>
                                  setTextSelection([
                                    e.currentTarget.selectionStart,
                                    e.currentTarget.selectionEnd,
                                  ])
                                }
                              />
                            </Control>
                          )}
                        </>
                      )}
                      {element.type === 'image' && (
                        <>
                          <Control label="Image source">
                            <select
                              value={element.binding || 'static'}
                              onChange={(e) =>
                                patchElement({
                                  binding:
                                    e.target.value === 'static'
                                      ? undefined
                                      : e.target.value,
                                  assetId: undefined,
                                })
                              }
                            >
                              <option value="static">
                                Fixed uploaded graphic
                              </option>
                              {imageBindings.map((b) => (
                                <option key={b} value={b}>
                                  {imageBindingNames[b] || b}
                                </option>
                              ))}
                            </select>
                          </Control>
                          {element.binding ? (
                            <p className="studio-small-note">
                              Linked to{' '}
                              {imageBindingNames[element.binding] ||
                                element.binding}
                              .{' '}
                              {assets.find(
                                (a) => a.id === elementAssetId(element, data),
                              )?.name ||
                                'No artwork linked for the selected source.'}
                            </p>
                          ) : (
                            <>
                              <Control label="Graphic">
                                <select
                                  value={element.assetId}
                                  onChange={(e) =>
                                    patchElement({ assetId: e.target.value })
                                  }
                                >
                                  {assets.map((a) => (
                                    <option key={a.id} value={a.id}>
                                      {a.name}
                                    </option>
                                  ))}
                                </select>
                              </Control>
                            </>
                          )}
                          <Control label="Image fit">
                            <select
                              value={element.fit || 'contain'}
                              onChange={(e) =>
                                patchElement({
                                  fit: e.target.value as 'contain' | 'cover',
                                })
                              }
                            >
                              <option value="contain">
                                Fit whole image (preserve aspect ratio)
                              </option>
                              <option value="cover">Crop to fill frame</option>
                            </select>
                          </Control>
                          {element.binding === 'product.graphic' &&
                            !elementAssetId(element, data) && (
                              <button
                                className="btn secondary"
                                onClick={() => {
                                  setImageTarget('productGraphic')
                                  setImageProductId(
                                    source.kind === 'product'
                                      ? source.id
                                      : source.productId || '',
                                  )
                                  setSection('Graphics Library')
                                }}
                              >
                                Upload / select product label graphic
                              </button>
                            )}
                        </>
                      )}
                      {element.type === 'text' &&
                        (element.binding === 'recipe.ingredients' ||
                          (!element.binding &&
                            /^\s*ingredients\s*:/i.test(element.text)) ||
                          element.autoFit) && (
                          <section aria-label="Ingredient text fitting">
                            <label className="studio-review">
                              <input
                                type="checkbox"
                                checked={!!element.autoFit}
                                disabled={element.locked}
                                onChange={(e) =>
                                  patchElement({
                                    autoFit: e.target.checked,
                                    ...(e.target.checked &&
                                    !element.minimumFontSize
                                      ? {
                                          minimumFontSize: element.fontSize,
                                        }
                                      : {}),
                                  })
                                }
                              />
                              Auto-fit text
                            </label>
                            {element.autoFit && (
                              <>
                                <Control label="Minimum text size for this design (pt)">
                                  <input
                                    type="number"
                                    min={1}
                                    max={element.fontSize}
                                    step={0.1}
                                    value={element.minimumFontSize ?? ''}
                                    disabled={element.locked}
                                    onChange={(e) =>
                                      patchElement({
                                        minimumFontSize: Number(e.target.value),
                                      })
                                    }
                                  />
                                </Control>
                                <p className="form-hint">
                                  Set the minimum for your template’s labeling
                                  requirements. It starts at your selected size;
                                  lower it only after reviewing font character
                                  height at actual print size. This is not a
                                  legal-compliance guarantee.
                                </p>
                                <p className="form-hint">
                                  Keep the ingredient box within the ⅛-inch safe
                                  area. Fitting reserves glyph padding and the
                                  font’s full line height.
                                </p>
                                <p role="status">
                                  Fitted size:{' '}
                                  {fitIngredientText(
                                    element,
                                    data,
                                  ).element.fontSize.toFixed(3)}{' '}
                                  pt
                                  {' · '}Selected size: {element.fontSize} pt
                                </p>
                                {fitIngredientText(element, data).overflow && (
                                  <FormErrorNotice
                                    message={ingredientOverflowMessage}
                                  />
                                )}
                              </>
                            )}
                          </section>
                        )}
                      <details className="studio-advanced">
                        <summary>Advanced</summary>
                        <div className="studio-advanced-fields">
                          {element.type === 'text' && (
                            <>
                              {!element.binding && (
                                <div
                                  className="studio-field"
                                  role="group"
                                  aria-label="Font for selected text"
                                >
                                  <span>Font for selected text</span>
                                  <small>
                                    Select a word or range in Text to change its
                                    font.
                                  </small>
                                  <FontPicker
                                    value={element.font}
                                    displayValue={textFontName(
                                      element,
                                      textSelection,
                                    )}
                                    customFonts={customFonts}
                                    disabled={
                                      element.locked ||
                                      textSelection[1] <= textSelection[0]
                                    }
                                    selectedRects={selectedTextRects}
                                    pdfRequiresSfnt={
                                      doc.renderVersion === 2 ||
                                      doc.format === 'front-back'
                                    }
                                    nonEmbeddableFonts={nonEmbeddableFonts}
                                    onUploadRequest={openFontUpload}
                                    preferences={
                                      w.settings[0].currentFontPreferences
                                    }
                                    onPreferences={
                                      canEdit ? saveFontPreferences : undefined
                                    }
                                    onChange={(font) => {
                                      if (
                                        textFontName(element, textSelection) ===
                                        font
                                      )
                                        return
                                      try {
                                        patchElement({
                                          textRuns: applySelectionFont(
                                            element,
                                            ...textSelection,
                                            font,
                                          ),
                                        })
                                      } catch (e) {
                                        setError((e as Error).message)
                                      }
                                    }}
                                  />
                                </div>
                              )}
                              <Control label="Font pairing">
                                <select
                                  value=""
                                  onChange={(e) => {
                                    const pairing = fontPairings.find(
                                      (p) => p.name === e.target.value,
                                    )
                                    if (pairing)
                                      change({
                                        elements: applyFontPairing(
                                          editorDoc.elements,
                                          pairing,
                                        ),
                                      })
                                  }}
                                >
                                  <option value="">
                                    Apply a pairing · locked elements stay
                                    unchanged
                                  </option>
                                  {fontPairings.map((p) => (
                                    <option key={p.name}>{p.name}</option>
                                  ))}
                                </select>
                              </Control>
                              {!element.autoFit &&
                                element.binding !== 'recipe.ingredients' && (
                                  <button
                                    className="text-button"
                                    disabled={element.locked}
                                    onClick={() => {
                                      let size = element.fontSize
                                      while (
                                        size > 7 &&
                                        labelTextLines(
                                          { ...element, fontSize: size },
                                          data,
                                        ).length *
                                          size *
                                          element.lineHeight >
                                          element.height
                                      )
                                        size = Math.max(7, size - 0.5)
                                      patchElement({ fontSize: size })
                                    }}
                                  >
                                    Fit text to box (minimum 7 pt)
                                  </button>
                                )}
                              {elementColor(
                                'Text background',
                                'fill',
                                'fillOpacity',
                                true,
                              )}
                            </>
                          )}
                          <Control label="Group ID (same ID moves together)">
                            <input
                              disabled={element.locked}
                              value={element.groupId || ''}
                              onChange={(e) =>
                                patchElement({
                                  groupId: e.target.value || undefined,
                                })
                              }
                            />
                          </Control>
                          <Control label="Show element">
                            <select
                              disabled={element.locked}
                              value={element.condition || 'always'}
                              onChange={(e) =>
                                patchElement({
                                  condition: e.target
                                    .value as LabelElement['condition'],
                                })
                              }
                            >
                              <option value="always">Always</option>
                              <option value="nonempty">
                                When field has a value
                              </option>
                              <option value="allergens">
                                When allergens are declared
                              </option>
                              <option value="batch">
                                When a batch is selected
                              </option>
                            </select>
                          </Control>
                          <details>
                            <summary>Editor help</summary>
                            <p className="studio-small-note">
                              Drag to move; use edge handles to resize and the
                              round handle to rotate. Images and icons keep
                              their proportions. Hold Shift to resize freely or
                              toggle angle snapping. Elements with the same
                              Group ID move together. Use separate Label main
                              name and Label product type fields for font
                              pairings.
                            </p>
                          </details>
                        </div>
                      </details>
                      <button className="text-button" onClick={openSetup}>
                        Edit label setup
                      </button>
                    </div>
                  ) : (
                    <p className="studio-inspector-empty">
                      Select an element on the canvas or in Layers.
                    </p>
                  )}
                </aside>
              </div>
            </>
          )}
          {section === 'Graphics Library' && (
            <>
              <div className="studio-gallery-heading">
                <div>
                  <h2>Your artwork, close at hand.</h2>
                  <p>
                    Original files stay private to your business. PNG, JPEG,
                    WebP · up to 5 MB.
                  </p>
                </div>
                <label className="btn">
                  <Upload size={18} />
                  Upload graphic
                  <input
                    className="sr-only"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={busy || !canEdit}
                    onChange={(e) => {
                      if (e.target.files?.[0]) void upload(e.target.files[0])
                    }}
                  />
                </label>
              </div>
              <div className="panel panel-body" style={{ marginBottom: 24 }}>
                <h3>Link artwork to label data</h3>
                <p>
                  Choose a role before uploading, or link an existing graphic
                  below.
                </p>
                <div className="studio-two">
                  <Control label="Use artwork for">
                    <select
                      value={imageTarget}
                      onChange={(e) => setImageTarget(e.target.value)}
                    >
                      <option value="library">
                        Library only · fixed graphic
                      </option>
                      <option value="businessLogo">Business logo</option>
                      <option value="productPhoto">Product photo</option>
                      <option value="productGraphic">
                        Product graphic / illustration
                      </option>
                    </select>
                  </Control>
                  {imageTarget.startsWith('product') && (
                    <Control label="Artwork product">
                      <select
                        value={imageProductId}
                        onChange={(e) => setImageProductId(e.target.value)}
                      >
                        <option value="">Choose product…</option>
                        {w.products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </Control>
                  )}
                </div>
              </div>
              <div
                className="studio-upload-drop"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  if (e.dataTransfer.files[0])
                    void upload(e.dataTransfer.files[0])
                }}
              >
                <Upload size={26} />
                <strong>Drop your logo or artwork here</strong>
                <p>
                  For sharp printing, aim for 300 pixels per inch. SVG/PDF
                  uploads and background removal are not available.
                </p>
                <div className="studio-two">
                  <Control label="Asset category">
                    <select
                      value={uploadCategory}
                      onChange={(e) => setUploadCategory(e.target.value)}
                    >
                      {[
                        'logo',
                        'product photo',
                        'illustration',
                        'seasonal',
                        'divider',
                        'icon',
                        'background',
                      ].map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </Control>
                  <Control label="Collection">
                    <input
                      value={collection}
                      onChange={(e) => setCollection(e.target.value)}
                    />
                  </Control>
                </div>
              </div>
              <Control label="Search graphics / collections">
                <input
                  value={assetQuery}
                  onChange={(e) => setAssetQuery(e.target.value)}
                  placeholder="Logo, seasonal, bread…"
                />
              </Control>
              <div className="studio-assets-grid">
                {assets
                  .filter((a) =>
                    [a.name, a.category, a.collection, a.tags]
                      .join(' ')
                      .toLowerCase()
                      .includes(assetQuery.toLowerCase()),
                  )
                  .map((a) => (
                    <article className="panel" key={a.id}>
                      <img src={a.fileUrl} alt={a.name} />
                      <h3>{a.name}</h3>
                      <p>
                        {a.widthPx} × {a.heightPx} px · {a.collection}
                      </p>
                      <p>
                        300 DPI: {(a.widthPx / 300).toFixed(1)} ×{' '}
                        {(a.heightPx / 300).toFixed(1)} in
                      </p>
                      {imageTarget !== 'library' && (
                        <button
                          className="btn secondary"
                          disabled={!canEdit || busy}
                          onClick={() => {
                            if (imageTarget === 'businessLogo' && !window.confirm('Use this as the business logo? Saved labels keep their artwork, but drafts with linked logos may change.')) return
                            setBusy(true)
                            linkArtwork(a.id)
                              .catch((e) => setError(e.message))
                              .finally(() => setBusy(false))
                          }}
                        >
                          Link as{' '}
                          {imageTarget === 'businessLogo'
                            ? 'business logo'
                            : imageTarget === 'productPhoto'
                              ? 'product photo'
                              : 'product graphic'}
                        </button>
                      )}
                      {doc && (
                        <button
                          className="text-button"
                          onClick={() => {
                            add({
                              ...newElement('image'),
                              assetId: a.id,
                              width: 90,
                              height: (90 * a.heightPx) / a.widthPx,
                            })
                            setSection('Editor')
                          }}
                        >
                          Add to current label <Plus size={16} />
                        </button>
                      )}
                    </article>
                  ))}
              </div>
              <h3 className="spaced-title">Original bakery collection</h3>
              <div className="studio-graphic-grid library">
                {Object.keys(bakeryGraphics).map((g) => (
                  <button
                    key={g}
                    disabled={!doc}
                    onClick={() => {
                      add({
                        ...newElement('illustration'),
                        graphic: g,
                        width: 60,
                        height: 60,
                      })
                      setSection('Editor')
                    }}
                  >
                    <svg viewBox="0 0 100 100">
                      <path d={bakeryGraphics[g]} />
                    </svg>
                    <span>{g}</span>
                  </button>
                ))}
              </div>
            </>
          )}
          {['Brand Kit', 'Label Settings'].includes(section) && (
            <FontUploadPanel
              workspace={w}
              onWorkspace={onWorkspace}
              canEdit={canEdit}
            />
          )}
          {section === 'Brand Kit' && (
            <div className="studio-brand-layout">
              <section className="panel studio-brand-form">
                <h2>Make it unmistakably yours.</h2>
                <p>Save multiple palettes for different product lines.</p>
                <BusinessLogoCard workspace={w} canEdit={canEdit} onWorkspace={onWorkspace} />
                <Control label="Saved brand kits">
                  <select
                    value={brandDraft.id}
                    onChange={(e) =>
                      setBrandDraft(
                        (w.brand_kits || []).find(
                          (b) => b.id === e.target.value,
                        ) || {
                          id: '',
                          name: 'New brand',
                          colors: ['#742b60', '#fffdf6'],
                          contact: {},
                        },
                      )
                    }
                  >
                    <option value="">New brand kit</option>
                    {(w.brand_kits || []).map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </Control>
                <Control label="Kit name">
                  <input
                    value={brandDraft.name}
                    onChange={(e) =>
                      setBrandDraft({ ...brandDraft, name: e.target.value })
                    }
                  />
                </Control>
                <div className="studio-brand-colors">
                  {brandDraft.colors.map((c: string, i: number) => (
                    <label key={i}>
                      <span>Color {i + 1}</span>
                      <input
                        type="color"
                        value={c}
                        onChange={(e) =>
                          setBrandDraft({
                            ...brandDraft,
                            colors: brandDraft.colors.map(
                              (v: string, j: number) =>
                                i === j ? e.target.value : v,
                            ),
                          })
                        }
                      />
                    </label>
                  ))}
                  <button
                    className="icon-button"
                    aria-label="Add brand color"
                    disabled={brandDraft.colors.length >= 12}
                    onClick={() =>
                      setBrandDraft({
                        ...brandDraft,
                        colors: [...brandDraft.colors, '#ffffff'],
                      })
                    }
                  >
                    <Plus size={18} />
                  </button>
                </div>
                <Control label="Default font pairing">
                  <select
                    value={brandDraft.defaultFontPairing || ''}
                    onChange={(e) => {
                      const p = fontPairings.find(
                        (p) => p.name === e.target.value,
                      )
                      if (p)
                        setBrandDraft({
                          ...brandDraft,
                          defaultFontPairing: p.name,
                          headingFont: p.heading,
                          bodyFont: p.body,
                          complianceFont: p.compliance,
                          accentFont: p.accent || p.heading,
                        })
                    }}
                  >
                    <option value="">Custom typography</option>
                    {fontPairings.map((p) => (
                      <option key={p.name}>{p.name}</option>
                    ))}
                  </select>
                </Control>
                {[
                  'headingFont',
                  'secondaryHeadingFont',
                  'bodyFont',
                  'complianceFont',
                  'accentFont',
                ].map((key) => (
                  <Control key={key} label={key.replace('Font', ' font')}>
                    <FontPicker
                      onUploadRequest={openFontUpload}
                      customFonts={customFonts}
                      value={brandDraft[key] || 'DM Sans'}
                      onChange={(font) =>
                        setBrandDraft({ ...brandDraft, [key]: font })
                      }
                      preferences={w.settings[0].currentFontPreferences}
                      onPreferences={canEdit ? saveFontPreferences : undefined}
                    />
                  </Control>
                ))}
                {[
                  'primaryLogoAssetId',
                  'secondaryLogoAssetId',
                  'markAssetId',
                ].map((key) => (
                  <Control
                    key={key}
                    label={key === 'primaryLogoAssetId' ? 'Label-only logo override' : key
                      .replace('AssetId', '')
                      .replace(/([A-Z])/g, ' $1')}
                  >
                    <select
                      value={brandDraft[key] || ''}
                      onChange={(e) =>
                        setBrandDraft({ ...brandDraft, [key]: e.target.value })
                      }
                    >
                      <option value="">No logo</option>
                      {assets.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </Control>
                ))}
                <details>
                  <summary>Business information & default label text</summary>
                  {[
                    'name',
                    'address',
                    'website',
                    'phone',
                    'email',
                    'jurisdiction',
                    'socialHandle',
                  ].map((k) => (
                    <Control label={'Business ' + k} key={k}>
                      <input
                        value={brandDraft.contact?.[k] || ''}
                        placeholder={w.settings[0]?.[k] || ''}
                        onChange={(e) =>
                          setBrandDraft({
                            ...brandDraft,
                            contact: {
                              ...brandDraft.contact,
                              [k]: e.target.value,
                            },
                          })
                        }
                      />
                    </Control>
                  ))}
                  {['defaultDisclaimer', 'defaultStorage', 'defaultFooter'].map(
                    (k) => (
                      <Control label={k.replace('default', 'Default ')} key={k}>
                        <textarea
                          value={brandDraft[k] || ''}
                          onChange={(e) =>
                            setBrandDraft({
                              ...brandDraft,
                              [k]: e.target.value,
                            })
                          }
                        />
                      </Control>
                    ),
                  )}
                </details>
                <button
                  className="btn"
                  disabled={busy || !canEdit}
                  onClick={async () => {
                    setBusy(true)
                    try {
                      const result = await request('labelBrand', brandDraft)
                      setBrandDraft(
                        result.brand_kits.find((b) => b.id === brandDraft.id) ||
                          result.brand_kits.at(-1)!,
                      )
                      setStatus('Brand kit saved')
                    } catch (e) {
                      setError((e as Error).message)
                    } finally {
                      setBusy(false)
                    }
                  }}
                >
                  <Save size={17} />
                  Save brand kit
                </button>
                <p role="status">{status}</p>
              </section>
              <aside
                className="studio-brand-preview"
                style={{
                  background: brandDraft.colors[1] || '#fffdf6',
                  color: brandDraft.colors[0],
                }}
              >
                <Wheat size={55} />
                <span>YOUR BRAND, BEAUTIFULLY CONSISTENT</span>
                <h2 style={{ fontFamily: brandDraft.headingFont || 'Oswald' }}>
                  {brandDraft.contact?.name || w.settings[0].name}
                </h2>
                <p style={{ fontFamily: brandDraft.bodyFont || 'DM Sans' }}>
                  Made by hand. Labeled with care.
                </p>
              </aside>
            </div>
          )}
          {section === 'Print & Export' &&
            (doc && !labelPrinting ? (
              <section className="panel studio-print-preview" aria-label="Label preview">
                <h2>{doc.name}</h2>
                {doc.format === 'front-back' ? (
                  <PairedLabelPreview document={doc} data={data} assets={assets} maxHeight={76} />
                ) : (
                  <LabelCanvas document={doc} data={data} assets={assets} />
                )}
              </section>
            ) : doc ? (
              <div ref={printPanel} className="studio-print-layout" aria-label="Print & Export">
                <section className="panel studio-print-controls" aria-label="Print setup">
                  <h2>Preview and print</h2>
                  <fieldset className="studio-print-required" disabled={busy || saveBusy}>
                    {sourceControls()}
                    <Control label="Number of labels">
                      <input type="number" min="1" max="200" step="1" value={copies || ''} onChange={(event) => {
                        const next = Number(event.target.value)
                        setCopies(next)
                        updatePrint({ copies: next })
                      }} />
                    </Control>
                    <PrintProfileField profiles={printerProfiles} profile={selectedPrinter} method={printingMethod} onChange={selectPrintingMethod} />
                    <LabelPrintTimeFields doc={doc} value={printTime} onChange={setPrintTime} defaultWeight={data.values['product.netQuantity'] || ''} today={data.values['print.today'] || ''} />
                  </fieldset>
                  <div className="studio-print-tools">
                    <Dialog>
                      <DialogTrigger asChild><button className="btn secondary" type="button" disabled={busy}>Print settings</button></DialogTrigger>
                      <DialogContent className="app-dialog studio-print-dialog">
                        <DialogTitle>Print settings</DialogTitle>
                        <DialogDescription>Source, output layout, media and printer setup for this label.</DialogDescription>
                        {sourceControls(true)}
                        <LabelSetControls
                          document={doc}
                          products={copies}
                          parts={parts}
                          setParts={(value) => {
                            setParts(value)
                            updatePrint({ parts: value })
                            setRunIndex(0)
                          }}
                          order={order}
                          setOrder={(value) => {
                            setOrder(value)
                            updatePrint({ order: value })
                            setRunIndex(0)
                          }}
                          runIndex={runIndex}
                          setRunIndex={setRunIndex}
                        />
                        <LabelPrintOptions
                          compactSettings
                          doc={runDesign || doc}
                          printerProfiles={printerProfiles}
                          selectedPrinter={selectedPrinter}
                          printingMethod={printingMethod}
                          setPrintingMethod={selectPrintingMethod}
                          connected={connected}
                          copies={copies}
                          setCopies={setCopies}
                          layout={layout}
                          setLayout={(value) => {
                            setLayout(value)
                            updatePrint({ layout: value })
                          }}
                          onSaveMedia={canEdit ? async (profile) => {
                            if (outputBusy.current) throw new Error('Wait for the current print action to finish.')
                            const id = profile.id || crypto.randomUUID()
                            await request('labelPrinterProfile', { operation: 'save', profile: { ...profile, id } })
                            if (current.current?.id !== doc.id) return
                            selectPrintingMethod(id)
                            setStatus('Print profile saved and selected.')
                          } : undefined}
                          onTestMedia={async (profile) => {
                            await testPrinter(profile)
                            setStatus(profile.method === 'qz' ? 'One test label submitted.' : 'Test print dialog opened.')
                          }}
                        />
                        <button className="btn secondary" type="button" disabled={busy || saveBusy || !canEdit || !source.id || !!sourcePrintBlock || !labelReviewed || !!printTimeIssue} onClick={() => void output('png')}>
                          <Download size={16} /> Download PNG
                        </button>
                      </DialogContent>
                    </Dialog>
                    {data.allergenSelection && <Dialog>
                      <DialogTrigger asChild><button className="btn secondary" type="button" disabled={busy}>Allergens</button></DialogTrigger>
                      <DialogContent className="app-dialog studio-print-dialog">
                        <DialogTitle>Label allergens</DialogTitle>
                        <DialogDescription>Only checked allergens appear in the Contains statement.</DialogDescription>
                        <LabelSourceAllergenReview workspace={w} source={source} data={data} mutate={canEdit ? onReviewAllergens : undefined} showHint={false} />
                      </DialogContent>
                    </Dialog>}
                    {!!printWarnings.length && <Dialog>
                      <DialogTrigger asChild><button className="text-button" type="button">Warnings ({printWarnings.length})</button></DialogTrigger>
                      <DialogContent className="app-dialog studio-print-dialog">
                        <DialogTitle>Print warnings</DialogTitle>
                        <DialogDescription>These warnings do not prevent printing or exporting.</DialogDescription>
                        <ul className="studio-print-warnings">{printWarnings.map((warning, index) => <li key={`${index}:${warning}`}>{warning}</li>)}</ul>
                      </DialogContent>
                    </Dialog>}
                  </div>
                  <FormErrorNotice message={error || sourcePrintBlock} reveal={false} />
                </section>
                <div className="studio-print-preview" aria-label="Print preview">
                  {doc.format === 'front-back' && (
                    <PairedLabelPreview
                      document={doc}
                      data={data}
                      assets={assets}
                      maxHeight={76}
                    />
                  )}
                  <span className="eyebrow">
                    {layout.mode === 'sheet'
                      ? 'Sheet preview'
                      : 'Label preview'}
                  </span>
                  {layout.mode === 'sheet' ? (
                    <div
                      className="studio-sheet-preview"
                      style={{
                        aspectRatio: `${layout.pageWidth}/${layout.pageHeight}`,
                        ['--print-preview-ratio' as string]: layout.pageWidth / layout.pageHeight,
                        padding: `${(layout.margin / layout.pageWidth) * 100}%`,
                        gap: `${(layout.gutter / layout.pageWidth) * 100}%`,
                        gridTemplateColumns: `repeat(${Math.max(1, Math.min(20, layout.columns))},1fr)`,
                      }}
                    >
                      {Array.from(
                        {
                          length: Math.min(
                            200,
                            Math.max(1, layout.columns * layout.rows),
                          ),
                        },
                        (_, i) => (
                          <LabelCanvas
                            key={i}
                            document={runDesign || doc}
                            data={data}
                            assets={assets}
                            svgRef={i === 0 ? svgRef : undefined}
                          />
                        ),
                      )}
                    </div>
                  ) : missingPrinterProfile(printingMethod, selectedPrinter) ? null : (
                    <RollArtworkPreview
                      design={runDesign || doc}
                      profile={selectedPrinter}
                      compact
                    >
                      <LabelCanvas
                        document={{
                          ...(runDesign || doc),
                          id: `${doc.id}-roll-artwork`,
                        }}
                        data={data}
                        assets={assets}
                      />
                    </RollArtworkPreview>
                  )}
                  <p>
                    {copies} copies ·{' '}
                    {layout.mode === 'sheet'
                      ? Math.ceil(copies / (layout.columns * layout.rows))
                      : copies}{' '}
                    pages
                  </p>
                </div>
                <label className="studio-print-reviewed">
                  <input type="checkbox" checked={labelReviewed} onChange={(event) => setReviewedFor(event.target.checked ? reviewKey : '')} />
                  I reviewed this label and I'm responsible for its accuracy
                </label>
                <div className="studio-print-actions" aria-label="Label output actions">
                  <button className="btn" type="button" disabled={busy || saveBusy || !canEdit || colorEditing || !source.id || !!sourcePrintBlock || !labelReviewed || !!printTimeIssue} onClick={() => void output('print')}>
                    <Printer size={16} /> Print
                  </button>
                  <button className="btn secondary" type="button" disabled={busy || saveBusy || !canEdit || !source.id || !!sourcePrintBlock || !labelReviewed || !!printTimeIssue} onClick={() => void output('pdf')}>
                    <Download size={16} /> Download PDF
                  </button>
                  {doc.workflowVersion === 1 && <button className="btn secondary" type="button" disabled={saveBusy || busy || !canEdit || !source.id} onClick={() => void saveDocument()}>Save label</button>}
                  {printCancel && <button className="text-button" type="button" onClick={() => printCancel.abort()}>Cancel preparation</button>}
                </div>
                {status && <p className="studio-print-status studio-small-note" role="status">{status}</p>}
              </div>
            ) : (
              <div className="calm-empty">
                {labelPrinting && <Printer size={35} />}
                <h2>Choose a label first.</h2>
                <button
                  className="btn"
                  onClick={() => navigateStudio('Labels')}
                >
                  Browse labels
                </button>
              </div>
            ))}
          {section === 'Assortments' && (
            <LabelAssortmentWorkflow
              key={`${scope}:${initialAssortmentRunId || ''}`}
              workspace={w}
              profiles={printerProfiles}
              canEdit={canEdit}
              initialRunId={initialAssortmentRunId}
              onWorkspace={onWorkspace}
              onReviewAllergens={onReviewAllergens}
            />
          )}
          {section === 'Label Settings' && (
            <>
              {labelPrinting && <LabelPrinterSettings
                profiles={printerProfiles}
                canEdit={canEdit}
                width={editorDoc?.width}
                height={editorDoc?.height}
                save={async (data) => {
                  await request('labelPrinterProfile', data)
                }}
                onTest={testPrinter}
                onConnection={setConnected}
              />}
              <section className="panel studio-label-settings">
                <h2>Thoughtful defaults for real print jobs.</h2>
                <p>
                  All document coordinates are stored in points (72 pt = 1
                  inch). Bundled fonts include their open licenses. Google Fonts
                  load on demand. Supported fonts are embedded into PDF exports;
                  unavailable or unsupported fonts produce an error instead of a
                  substitute.
                </p>
                <div className="studio-two">
                  <div>
                    <h3>Label sizes</h3>
                    <p>
                      Use presets, round labels, or custom dimensions in the
                      editor. Size changes scale the design; review text and
                      safe areas after resizing.
                    </p>
                  </div>
                  <div>
                    <h3>Food information</h3>
                    <p>
                      Ingredient declarations use saved supplier details and
                      verified conversions. Confirm finished-product ordering,
                      missing subingredients, allergens, dates, and local
                      labeling requirements.
                    </p>
                  </div>
                </div>
                <button
                  className="btn secondary"
                  onClick={() => setSection('Brand Kit')}
                >
                  Edit brand defaults <ArrowRight size={16} />
                </button>
                <details>
                  <summary>Print history</summary>
                  {(w.label_print_jobs || [])
                    .filter((job) => !job.assortmentKind)
                    .slice()
                    .reverse()
                    .map((j) => (
                      <div className="studio-history-row" key={j.id}>
                        <strong>{j.name}</strong>
                        <span>
                          {j.outputType.toUpperCase()} · {j.copies} copies ·{' '}
                          {new Date(j.createdAt).toLocaleString()}
                        </span>
                        <span className="status neutral">
                          {j.status === 'exported'
                            ? 'PDF exported'
                            : 'Export prepared'}
                        </span>
                      </div>
                    ))}
                  {!w.label_print_jobs?.some((job) => !job.assortmentKind) && (
                    <p>No exports recorded yet.</p>
                  )}
                </details>
                <details>
                  <summary>Beyond this release</summary>
                  <p>
                    QR/barcode generation, curved text, variable-data runs,
                    advanced image crops, collaboration, and
                    jurisdiction-specific rules are not available. Barcode label
                    types can hold a reviewed uploaded barcode graphic.
                  </p>
                </details>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
