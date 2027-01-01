import { LeftoversReport, RecordLeftovers } from './leftovers'
import { OvenPlanner } from './oven-planner'
import type { PlannerCard } from '@/lib/oven-planner'
import { SquareIntegration } from './square-integration'
import { labelPrintingAllowed, useLabelPrintingAllowed } from '@/lib/label-print-access'
import { ProductionSupplies } from './production-supplies'
import { SquareSalesImport } from './square-sales-import'
import { DemoBanner } from './demo-banner'
import { WorkspaceSessionGate } from './workspace-session-gate'
import { checkpointMessage, hasDirtyEditor, useEditorCheckpoint } from '@/lib/editor-checkpoint'
import { BakingConverter } from './baking-converter'
import { SubmissionForm } from './submission-form'
import { FormErrorNotice } from './form-error-notice'
import { ProductLabelFlow } from './product-label-flow'
import { AssortmentLabels } from './assortment-labels'
import { ProductDescriptionField } from './product-description-field'
import { ItemRemoveButton } from './item-remove-button'
import { ItemCopyProvider, ItemCopyButton } from './item-copy'
import { copyDefinition } from '@/lib/item-copy'
import { RecipeYieldFields } from './recipe-yield-fields'
import { ResaleWorkspace } from './resale-workspace'
import { ItemRecordActions } from './item-record-actions'
import { ItemDeletionProvider, ItemDeleteButton } from './item-deletion'
import { sortProducts, type ProductSort } from '@/lib/product-list'
import { ProductSummaries, ProductSortControl } from './product-list-controls'
import { ProductFormBody } from './product-form-body'
import { ActionTip } from './action-tip'
import {
  CatalogAction,
  CatalogSearch,
  CatalogViewToggle,
  useCatalogView,
} from './catalog-controls'
import { Gift, Scissors, Store } from 'lucide-react'
import { inventoryQuantity } from '@/lib/inventory-quantity'
import { CalendarDays } from 'lucide-react'
import { EventsWorkspace } from './events-workspace'
import { BoothPlanner } from './booth-planner'
import { flushBoothSaves, hasPendingBoothSave } from '@/lib/booth-session'
import {
  ApplicationPage,
  PageOverviewOutlet,
  PageActionsOutlet,
  PageActions,
  PageOverview,
} from './application-page'
import {
  SectionNavigation,
  SectionWorkspace,
  SectionContent,
} from './section-navigation'
import { LinkedPurchaseRecords } from './linked-purchase-records'
import { Checkbook, FinanceNavigation } from './checkbook'
import { customerMessage } from '@/lib/customer-message'
import { workspaceCategorySettings } from '@/lib/section-categories'
import { BusinessTaxFields } from './business-tax-fields'
import './business-details.css'
import {
  ScopedCategorySelect,
  SectionCategoryTools,
  pantryCategoryScope,
} from './section-categories'
import { HandmadeWorkspace } from './handmade-workspace'
import { RecipeCategoryManager } from './recipe-categories'
import {
  recipeCategories,
  recipeCategory,
  recipeCategoryLabel,
} from '@/lib/recipe-categories'
import { SupportHelper } from './support-helper'
import { ProductionRun } from './production-run'
import { ProductionBoard } from './production-board'
import { ProductionKanban } from './production-kanban'
import { GroceryPrepList } from './grocery-prep-list'
import { InventoryCounts } from './inventory-counts'
import {
  fetchWorkspaceWithDiagnostics,
  readWorkspaceJsonWithDiagnostics,
} from '@/lib/inventory-error-details'
import { useWorkspaceViewport } from '@/lib/use-workspace-viewport'
import './workspace-mobile.css'
import './workspace-standard.css'
import './inventory-refinement.css'
import { WorkspaceBackground } from './workspace-background'
import { OvenLoading } from './oven-loading'
import { identitySubject, restoreIdentitySession, sessionDiagnostic, signOutIdentity, watchIdentitySession } from '@/lib/identity-session'
import { planGateDecision } from '../../netlify/lib/plan-feature-gates'
import { KitEditor } from './kit-editor'
import { KitCostCards } from './kit-cost-cards'
import { KitIncludedProducts } from './kit-included-products'
import { ProductIngredients, ProductLabelCopy } from './product-ingredients'
import { WorkspaceTabs } from './workspace-tabs'
import { labelsForProduct } from '@/lib/saved-labels'
import { ProductLabelsInfo } from './product-labels'
import { RecipeComponentPicker } from './recipe-component-picker'
import { PreparedPortionQuantity, PreparedStockPicker } from './prepared-stock-picker'
import { preparedLabel } from '@/lib/prepared-requirement'
import { componentStock } from '@/lib/recipe-components'
import { RecipeBaseFields } from './recipe-base-fields'
import { effectiveRecipeLines, effectiveProductionSupplies, isMixedPack, recipeProductionLines, packagingLines } from '@/lib/domain'
import { ItemDetailHeader, ItemDetailLayout } from './item-detail-layout'
import { NetWeightField } from './net-weight-field'
import { RecipeLineCost } from './recipe-line-cost'
import { ProductCostCards, ProductMarginCard } from './product-cost-cards'
import { AddItemDialog } from './add-item-dialog'
import { stockReceiptPreview } from '@/lib/inventory-browse'
import { IngredientStockAdjustment } from './ingredient-stock-adjustment'
import {
  inventoryAdjustmentPlan,
  inventoryMovementView,
} from '@/lib/inventory-adjustment'
import { defaultItemType } from '@/lib/add-item'
import { ovenToday } from '@/lib/oven-dates'
import { InventoryProductFields } from './inventory-product-fields'
import { foodProduct } from '@/lib/inventory-product'
import { ProductWorkflowDialog } from './product-workflow-dialog'
import { FabricDialog } from './fabric-dialog'
import { isFabric, supportsExpiry } from '@/lib/fabric'
import { FinishedInventory, PurchaseStockReceipts } from './finished-inventory'
import { ProductCategoryManager } from './product-categories'
import { workflowOf } from '@/lib/product-workflows'
import {
  destination,
  destinationHash,
  parseWorkspaceHash,
  sectionTabs,
} from '@/lib/workspace-navigation'
import { ProductCategorySelector } from './product-categories'
import { AppUpdateNotice } from './app-update-notice'
import {
  isPackaging,
  pantryCategoryId,
  selectPantryCategory,
} from '@/lib/pantry-category'
import { ingredientCreateErrors } from '@/lib/ingredient-create'
import { InventoryTools } from './inventory-tools'
import { ShelfLabels } from './shelf-labels'
import { BarcodeScanner } from './barcode-scanner'
import { RecipeTypeBadge } from '@/components/recipe-type-badge'
import {
  matchesRecipeType,
  recipeComponentUsage,
  recipeTypeFilters,
  type RecipeTypeFilter,
} from '@/lib/recipe-type'
import { OvenReportAction } from '@/components/oven-report-action'
import { RecipeDetail } from '@/components/recipe-detail'
import { ProductLinkImport } from '@/components/product-link-import'
import { RecipeImport } from '@/components/recipe-import'
import { duplicateBarcodes } from '@/lib/ingredients'
import { FinanceWorkspace } from '@/components/finance-workspace'
import { ItemImagesPanel } from '@/components/item-images-panel'
import { ItemPhotoField } from '@/components/item-photo-field'
import * as Tabs from '@radix-ui/react-tabs'
import '@/components/product-editor.css'
import { ProductCards } from '@/components/product-cards'
import { LabelStudio } from '@/components/label-studio'
import { LabelPreviewDialog } from './label-preview-dialog'
import {
  useState,
  useEffect,
  useEffectEvent,
  useRef,
  type ReactNode,
  type FormEvent,
} from 'react'
import {
  LayoutDashboard,
  BookOpen,
  Package,
  Tag,
  CookingPot,
  StickyNote,
  Wallet,
  ChartNoAxesCombined,
  Settings,
  ChevronDown,
  ChevronRight,
  Plus,
  ArrowUpRight,
  ArrowRight,
  Search,
  Bell,
  Wheat,
  CircleHelp,
  Menu,
  X,
  Download,
  Upload,
  Clock3,
  CircleCheck,
  TriangleAlert,
  Receipt,
  TrendingUp,
  Leaf,
  Check,
  RefreshCw,
  ShieldCheck,
  Building2,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  IngredientFormBody,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { toast } from 'sonner'
import { demoData } from '@/lib/demo'
import { reportRows, parseCsv } from '@/lib/reports'
import {
  money,
  recipeCost,
  costBreakdown,
  productCosting,
  profitability,
  applicableTaxes,
  priceTaxLabel,
  saleTaxProduct,
  ingredientUnits,
  unitLabel,
  parseQuantity,
  baseUnit,
  convert,
  units,
  csv,
  allergens,
  type Item,
  type Workspace,
} from '@/lib/domain'

import {
  ConversionEditor,
  BatchCostPreview,
  PackagingEditor,
  TaxPreview,
  LineCalculation,
} from '@/components/financial-editors'

import { IngredientDetail } from '@/components/ingredient-detail'
import { PrepStockSourceSelect, StockPrepPanel } from '@/components/stock-prep'
import { PantryPhoto } from '@/components/pantry-photo'
import { PantryInventory, PantrySummary } from '@/components/pantry-inventory'
import { dashboardSetupIssues, WorkspaceDashboard } from '@/components/workspace-dashboard'
import { TaxCenter } from '@/components/tax-center'
import { RemoteAssistantConnection } from '@/components/remote-assistant-connection'
import { SettingsWorkspace } from '@/components/settings-workspace'
import { BusinessLogoBadge } from '@/components/business-logo'
import { businessLogoAsset } from '@/lib/business-logo'
import { ProductPriceTaxField } from '@/components/business-price-tax'
import {
  defaultAppearance,
  applyAppearance,
  cacheAppearance,
  readAppearanceCache,
  resolveAppearance,
  type Appearance,
} from '@/lib/appearance'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'

const quickActions = [
  ['Add Item', 'add-item-generic'],
  ['Receive stock', 'receive-picker'],
  ['Create recipe', 'recipe'],
  ['Import recipe', 'recipe-import'],
  ['Create product', 'product'],
  ['Start production', 'batch'],
  ['Record a sale', 'sale'],
  ['Record an expense', 'expense'],
  ['Create purchase order', 'order'],
]
const fullQuickActions = [...quickActions, ['New event', 'dashboard-event'], ['Record purchase', 'dashboard-purchase'], ['Create label', 'dashboard-label']]
const navigation = [
  { name: 'Dashboard', icon: LayoutDashboard },
  { name: 'Inventory', icon: Package },
  { name: 'Purchasing', icon: Receipt },
  { name: 'Recipes', icon: BookOpen },
  { name: 'Products', icon: Tag },
  { name: 'Handmade', icon: Package },
  { name: 'Resale', icon: Tag },
  { name: 'Production', icon: CookingPot },
  { name: 'Events', icon: CalendarDays },
  { name: 'Sales', icon: TrendingUp },
  { name: 'Finance', icon: Wallet },
  { name: 'Labels', icon: StickyNote },
  { name: 'Baking Converter', icon: CookingPot },
  { name: 'Settings', icon: Settings },
]
const dateLabel = (date: string) =>
  new Date(date + 'T12:00:00').toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })
function Badge({
  children,
  tone = 'green',
}: {
  children: ReactNode
  tone?: string
}) {
  return <span className={`status ${tone}`}>{children}</span>
}
function Btn({
  children,
  onClick,
  secondary = false,
  small = false,
  disabled = false,
  type = 'button',
}: {
  children: ReactNode
  onClick?: () => void
  secondary?: boolean
  small?: boolean
  disabled?: boolean
  type?: 'button' | 'submit'
}) {
  return (
    <button
      type={type}
      className={`btn ${secondary ? 'secondary' : ''} ${small ? 'small' : ''}`}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  )
}
function Field({
  label,
  children,
  hint,
}: {
  label: string
  children: ReactNode
  hint?: string
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  )
}
function Empty({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="empty">
      <Wheat size={32} />
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  )
}
export function WorkspaceApp() {
  const labelPrinting = useLabelPrintingAllowed()
  useWorkspaceViewport()
  const [page, setPage] = useState('Dashboard'),
    [sub, setSub] = useState('All items'),
    [mobile, setMobile] = useState(false),
    [state, setState] = useState<Workspace>(demoData),
    [ready, setReady] = useState(false),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [search, setSearch] = useState(''),
    [modal, setModalState] = useState<string | null>(null),
    [productTab, setProductTab] = useState('details'),
    [selectedRecord, setSelected] = useState<Item | null>(null),
    [filter, setFilter] = useState('All items'),
    [role, setRole] = useState('Owner'),
    [demo, setDemo] = useState(true),
    [labelProduct, setLabelProduct] = useState(''),
    [labelDesign, setLabelDesign] = useState(''),
    [labelCreateRequest, setLabelCreateRequest] = useState(0),
    [eventCreateRequest, setEventCreateRequest] = useState(false),
    [assortmentRunId, setAssortmentRunId] = useState(''),
    [previewProduct, setPreviewProduct] = useState<Item | null>(null),
    [previewQueue, setPreviewQueue] = useState<{ items: { productId: string; quantity: number }[]; index: number } | null>(null),
    [previewLabelId, setPreviewLabelId] = useState(''),
    [financeEntry, setFinanceEntry] = useState(''),
    [receiptRevision, setReceiptRevision] = useState(0),
    [financeReceiptEntry, setFinanceReceiptEntry] = useState(''),
    [formError, setFormError] = useState('')
  const kitEditorOpen = modal === 'kit' || modal === 'mixed-pack'
  const helpTrigger = useRef<HTMLButtonElement | null>(null)
  const inventoryDetailReturn = useRef<{ item: Item; kind: 'ingredient-detail' | 'fabric-detail' } | null>(null)
  function setModal(next: string | null) {
    if (next === null && inventoryDetailReturn.current) {
      setSelected(inventoryDetailReturn.current.item)
      const returnKind = inventoryDetailReturn.current.kind
      inventoryDetailReturn.current = null
      setModalState(returnKind)
      setFormError('')
      return
    }
    if (!['receive', 'adjust', 'fabric-receive', 'fabric-adjust'].includes(next || '')) inventoryDetailReturn.current = null
    setModalState(next)
  }
  const selected =
    modal === 'product-detail' && selectedRecord
      ? state.products.find((p) => p.id === selectedRecord.id) || selectedRecord
      : selectedRecord
  const [componentPicker, setComponentPicker] = useState(false)
  const [preparedPicker, setPreparedPicker] = useState<{ replace?: number; ingredientId?: string } | null>(null)
  const basketReturn = useRef<string | null>(null)
  const [managingRecipeCategories, setManagingRecipeCategories] =
    useState(false)
  const [recipeCategoryFilter, setRecipeCategoryFilter] = useState('all')
  const [recipeTypeFilter, setRecipeTypeFilter] = useState<RecipeTypeFilter>('all')
  const [productCategoryFilter, setProductCategoryFilter] = useState('all')
  const [productSort, setProductSort] = useState<ProductSort>('name-asc')
  const saveCatalogView = (
    page: 'recipes' | 'products',
    view: 'cards' | 'table',
  ) => {
    if (ready)
      void mutate('pantryView', 'settings', { page, view }).catch((e) =>
        toast.error(customerMessage(e)),
      )
  }
  const [recipesView, setRecipesView] = useCatalogView(
    state.settings[0]?.currentRecipesView,
    (view) => saveCatalogView('recipes', view),
  )
  const [productsView, setProductsView] = useCatalogView(
    state.settings[0]?.currentProductsView,
    (view) => saveCatalogView('products', view),
  )
  const categorySettings = (patch: Partial<Item>) =>
    setState((w) => workspaceCategorySettings(w, patch))
  const [draft, setDraft] = useState<Record<string, any>>({}),
    [lines, setLines] = useState<any[]>([])
  const [appearancePreview, setAppearancePreview] = useState<Appearance | null>(
    null,
  )
  const deliberateUnits = useRef(new Set<string>())
  const labelUnsaved = useRef(false)
  const workflowDirty = useRef(false)
  const [detailLabelFlow, setDetailLabelFlow] = useState<{ productId: string; labelId: string } | null>(null)
  const [ingredientReviewId, setIngredientReviewId] = useState('')
  const ingredientReviewTrigger = useRef<HTMLElement | null>(null)
  const ingredientReviewSource = useRef<((kind: string, item?: Item) => boolean) | undefined>(undefined)
  const ingredientReviewProduct = state.products.find((product) => product.id === ingredientReviewId)
  function openIngredientReview(id: string, navigate?: (kind: string, item?: Item) => boolean) {
    ingredientReviewTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    ingredientReviewSource.current = navigate
    setIngredientReviewId(id)
  }
  function openIngredientReviewSource(kind: string, item: Item) {
    const navigate = ingredientReviewSource.current
    if (navigate && !navigate(kind, item)) return
    setIngredientReviewId('')
    if (!navigate) open(kind, item)
  }
  const [assortmentContext, setAssortmentContext] = useState<{ productId?: string; batchId?: string }>()
  const [productDetailReturn, setProductDetailReturn] = useState<string | null>(
    null,
  )
  const [kitContext, setKitContext] = useState<string | null>(null)
  const [kitEditorReturn, setKitEditorReturn] = useState<string | null>(null)
  const [route, setRoute] = useState(() => destination('Dashboard'))
  const routeRef = useRef(route)
  const lastHash = useRef('')
  const [formDirty, setFormDirty] = useState(false)
  const checkpointKind = modal === 'recipe' || modal === 'receive' || modal === 'product' ? modal : null
  const formCheckpoint = useEditorCheckpoint({
    kind: checkpointKind,
    target: selected?.id,
    scope: ready ? state.settings[0]?.labelEditorScope : undefined,
    snapshot: { draft, lines },
    dirty: formDirty,
  })
  const heldProduction = useRef(new WeakMap<Item, Item>())
  const packagingDraft = isPackaging(draft)
  useEffect(() => {
    if (!modal || (!formDirty && !busy)) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [modal, formDirty, busy])
  const ingredientSaving = useRef(false)
  const [ingredientErrors, setIngredientErrors] = useState<
    Record<string, string>
  >({})
  const [ingredientImportBusy, setIngredientImportBusy] = useState(false)
  const [shelfItem, setShelfItem] = useState<Item | null>(null)
  const [barcodeEntryOpen, setBarcodeEntryOpen] = useState(false)
  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const update = () => {
      document.documentElement.style.setProperty(
        '--app-visual-height',
        `${viewport.height}px`,
      )
      document.documentElement.style.setProperty(
        '--app-visual-top',
        `${viewport.offsetTop}px`,
      )
    }
    update()
    viewport.addEventListener('resize', update)
    viewport.addEventListener('scroll', update)
    return () => {
      viewport.removeEventListener('resize', update)
      viewport.removeEventListener('scroll', update)
      document.documentElement.style.removeProperty('--app-visual-height')
      document.documentElement.style.removeProperty('--app-visual-top')
    }
  }, [])
  const appearanceQueue = useRef<Promise<boolean>>(Promise.resolve(true))
  const [startupAppearance, setStartupAppearance] = useState(defaultAppearance)
  function persistAppearance(next: Appearance) {
    appearanceQueue.current = appearanceQueue.current.then(async () => {
      try {
        await mutate('appearance', 'settings', { appearance: next })
        return true
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Appearance could not sync. Retry Save appearance.'
        setFormError(message)
        return false
      }
    })
    return appearanceQueue.current
  }
  const accountAppearance = ready
    ? resolveAppearance(state.settings[0]?.appearance, defaultAppearance)
    : startupAppearance
  const appearance = appearancePreview || accountAppearance
  useEffect(() => {
    setStartupAppearance(readAppearanceCache())
  }, [])
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const resolved =
      appearancePreview ||
      (ready
        ? resolveAppearance(state.settings[0]?.appearance, defaultAppearance)
        : readAppearanceCache())
    const apply = () => applyAppearance(resolved, media.matches)
    apply()
    if (ready || appearancePreview) cacheAppearance(resolved)
    if (resolved.mode === 'system') media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [
    ready,
    appearancePreview,
    accountAppearance.theme,
    accountAppearance.mode,
  ])
  useEffect(() => {
    if (!mobile) return
    const previous = document.activeElement as HTMLElement
    const sidebar = document.querySelector<HTMLElement>('.sidebar')
    sidebar?.querySelector<HTMLElement>('button')?.focus()
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobile(false)
      if (event.key === 'Tab' && sidebar) {
        const items = [
          ...sidebar.querySelectorAll<HTMLElement>('button, a, summary'),
        ].filter((el) => el.getClientRects().length)
        const first = items[0],
          last = items.at(-1)
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last?.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first?.focus()
        }
      }
    }
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('keydown', key)
      previous?.focus()
    }
  }, [mobile])
  const ingredients = state.ingredients,
    recipes = state.recipes,
    products = state.products,
    batches = state.batches,
    business = state.settings[0]
  const businessLogo = businessLogoAsset(state)
  const recipeCategoryOptions = recipeCategories(state)
  let legacyInputs: Item[] = []
  let legacyInputIssue = ''
  if (modal === 'complete' && selected) {
    try {
      const recipe = recipes.find((entry) => entry.id === selected.recipeId)
      if (!recipe) throw new Error('The recipe linked to this run is unavailable.')
      legacyInputs = recipeProductionLines(recipe, ingredients, recipes)
    } catch (error) {
      legacyInputIssue = (error as Error).message
    }
  }
  const purchasedRecipeInputs = ingredients.filter(
    (i) => !i.compoundRecipeId && (!i.usedAs || i.usedAs === 'ingredient'),
  )
  const recipeIngredients = [...ingredients]
  for (const line of lines) {
    if (
      !line.componentRecipeId ||
      recipeIngredients.some((i) => i.id === line.ingredientId)
    )
      continue
    const source = recipes.find((r) => r.id === line.componentRecipeId)
    if (source) {
      try {
        recipeIngredients.push(componentStock(source, ingredients))
      } catch {
        /* shown by line costing */
      }
    }
  }
  const openedRecipeLink = useRef(false)
  const openLinkedRecipe = useEffectEvent((source: Item) => {
    setPage('Recipes')
    open('recipe', source)
  })
  useEffect(() => {
    if (!ready || openedRecipeLink.current) return
    const id = new URL(window.location.href).searchParams.get('recipe')
    if (!id) return
    openedRecipeLink.current = true
    const source = recipes.find((r) => r.id === id)
    if (source) openLinkedRecipe(source)
  }, [ready, recipes])
  const low = ingredients.filter((i) => i.quantity <= i.threshold),
    expiring = ingredients.filter(
      (i) => supportsExpiry(i) && i.expires && i.expires <= '2026-11-04',
    )
  const commissionIncome = (state.consignment_sales || []).reduce(
      (s, i) => s + i.commission + i.deductions,
      0,
    ),
    consignmentFees = (state.consignment_sales || []).reduce(
      (s, i) => s + i.businessFee,
      0,
    )
  const totalSales = state.sales.reduce((s, i) => s + i.amount, 0),
    totalExpense = state.expenses.reduce((s, i) => s + i.amount, 0)
  function productCost(p: Item, allowResaleEstimate = false) {
    try {
      return productCosting(p, state, { allowResaleEstimate }).perPackage
    } catch {
      return NaN
    }
  }

  const cogs = state.sales.reduce(
      (s, i) =>
        s +
        (i.externalSource === 'square' ? 0 : i.historicalCogs ??
          productCost(
            products.find((p) => p.id === i.productId) || products[0],
          ) * i.quantity),
      0,
    ),
    grossProfit = totalSales - cogs,
    operating = state.expenses
      .filter((i) => !i.inventory)
      .reduce((s, i) => s + i.amount, 0),
    fees = state.sales.reduce((s, i) => s + (i.fees || 0), 0),
    netProfit =
      grossProfit + commissionIncome - operating - fees - consignmentFees
  function applyRoute(
    next: ReturnType<typeof destination>,
    query = new URLSearchParams(),
  ) {
    routeRef.current = next
    setRoute(next)
    setPage(next.page)
    setSub(next.sub)
    setFilter(query.get('filter') || next.filter)
    setSearch(query.get('search') || '')
    setMobile(false)
  }
  function go(name: string, section?: string) {
    const next = destination(name, section)
    if (hasPendingBoothSave() && destinationHash(next) !== destinationHash(routeRef.current)) {
      toast.info('Saving the floor plan. Continue once the save is confirmed.')
      void flushBoothSaves()
      return
    }
    if (
      ((labelUnsaved.current && next.section !== 'Labels') ||
        workflowDirty.current ||
        hasDirtyEditor() ||
        (modal && formDirty)) &&
      destinationHash(next) !== destinationHash(routeRef.current) &&
      !window.confirm(
        'This page has unsaved changes. Save before leaving, or discard changes and continue?',
      )
    )
      return
    if (workflowDirty.current || formDirty) {
      setModal(null)
      workflowDirty.current = false
      setFormDirty(false)
    }
    const hash = destinationHash(next)
    if (window.location.hash !== hash) window.history.pushState(null, '', hash)
    lastHash.current = hash
    applyRoute(next)
    return true
  }
  function openAssortment(productId?: string, batchId?: string) {
    if (!go('Labels', 'Assortments')) return
    setAssortmentContext({ productId, batchId })
    setModal(null)
  }
  function openDashboardCreate(kind: string) {
    if (kind === 'dashboard-event') {
      if (!go('Events')) return
      setEventCreateRequest(true)
      setModal(null)
    } else if (kind === 'dashboard-label') {
      if (!go('Labels', 'Labels')) return
      setLabelProduct('')
      setLabelDesign('')
      setLabelCreateRequest((request) => request + 1)
      setModal(null)
    } else if (kind === 'dashboard-purchase') {
      if (!go('Purchasing')) return
      setFinanceReceiptEntry('purchaseManual')
      setModal(null)
    } else open(kind)
  }
  const navigationGuard = useRef<() => boolean>(() => false)
  const openedBasketLink = useRef<string | undefined>(undefined)
  useEffect(() => {
    document.title = `${route.tab || route.section} | My Oven | Cottage Pantry`
  }, [route.section, route.tab])
  navigationGuard.current = () =>
    labelUnsaved.current || workflowDirty.current || hasDirtyEditor() || !!(modal && formDirty)
  useEffect(() => {
    const navigate = () => {
      if (lastHash.current && lastHash.current === window.location.hash) return
      const next = parseWorkspaceHash(window.location.hash)
      if (hasPendingBoothSave()) {
        window.history.replaceState(null, '', lastHash.current || destinationHash(routeRef.current))
        toast.info('Saving the floor plan. Continue once the save is confirmed.')
        void flushBoothSaves()
        return
      }
      if (
        navigationGuard.current() &&
        !window.confirm(
          'This page has unsaved changes. Discard changes and continue?',
        )
      ) {
        window.history.pushState(
          null,
          '',
          lastHash.current || destinationHash(routeRef.current),
        )
        return
      }
      setModal(null)
      openedBasketLink.current = undefined
      setFormDirty(false)
      workflowDirty.current = false
      const linkedNavigation =
        next.query.has('linked') ||
        parseWorkspaceHash(lastHash.current || '').query.has('linked')
      if (
        !linkedNavigation || (next.section === 'Products' && next.tab === 'Baskets') ||
        destinationHash(next) !== destinationHash(routeRef.current)
      )
        applyRoute(next, next.query)
      const canonical =
        destinationHash(next) +
        (next.query.size ? '?' + next.query.toString() : '')
      if (canonical !== window.location.hash)
        window.history.replaceState(null, '', canonical)
      lastHash.current = canonical
    }
    navigate()
    const rememberLinkedLocation = () => {
      lastHash.current = window.location.hash
    }
    window.addEventListener('linkedrecord', rememberLinkedLocation)
    window.addEventListener('popstate', navigate)
    window.addEventListener('hashchange', navigate)
    return () => {
      window.removeEventListener('linkedrecord', rememberLinkedLocation)
      window.removeEventListener('popstate', navigate)
      window.removeEventListener('hashchange', navigate)
    }
  }, [])
  useEffect(() => {
    if (!ready) return
    const current = parseWorkspaceHash(window.location.hash)
    const query = route.section === 'Products' && route.tab === 'Baskets' &&
      destinationHash(current) === destinationHash(route)
      ? current.query : new URLSearchParams()
    if (route.section === 'Handmade') {
      const current = parseWorkspaceHash(window.location.hash).query
      for (const key of ['product', 'edit']) {
        const value = current.get(key)
        if (value) query.set(key, value)
      }
    }
    if (search) query.set('search', search)
    else query.delete('search')
    if (filter !== route.filter) query.set('filter', filter)
    else query.delete('filter')
    const hash =
      destinationHash(route) + (query.size ? '?' + query.toString() : '')
    window.history.replaceState(null, '', hash)
    lastHash.current = hash
  }, [search, filter, route, ready])
  useEffect(() => {
    if (!ready || route.section !== 'Products' || route.tab !== 'Baskets') return
    const { query } = parseWorkspaceHash(window.location.hash)
    const id = query.get('product') || query.get('record')
    if (!id || openedBasketLink.current === id) return
    const basket = state.products.find((product) => product.id === id && product.workflow === 'kit')
    if (basket) {
      openedBasketLink.current = id
      setSelected(basket)
      setModalState('product-detail')
    }
  }, [ready, route, state.products])
  const loadingWorkspace = useRef<Promise<void> | null>(null)
  const hasLoadedWorkspace = useRef(false)
  const loadedIdentity = useRef<string | undefined>(undefined)
  const [workspaceSubject, setWorkspaceSubject] = useState<string>()
  const [sessionGate, setSessionGate] = useState<'expired' | 'signed-out' | 'changed'>()
  const [sessionRetrying, setSessionRetrying] = useState(false)
  const reopening = useRef<Promise<void> | null>(null)
  const queuedSave = useRef<{ action: string; table: string; data: Record<string, any> } | null>(null)
  const [logoutBusy, setLogoutBusy] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const [logoutOpen, setLogoutOpen] = useState(false)
  function load() {
    loadingWorkspace.current ??= loadWorkspace().finally(() => {
      loadingWorkspace.current = null
    })
    return loadingWorkspace.current
  }
  async function loadWorkspace() {
    setError('')
    try {
      await restoreIdentitySession()
      const subject = identitySubject()
      if (loadedIdentity.current && loadedIdentity.current !== subject) return
      const res = await fetchWorkspaceWithDiagnostics({
        credentials: 'same-origin',
        cache: 'no-store',
        headers: loadedIdentity.current && state.settings[0]?.labelEditorScope ? { 'X-Workspace-Editor-Scope': state.settings[0].labelEditorScope } : {},
        signal: AbortSignal.timeout(20000),
      })
      const json = await readWorkspaceJsonWithDiagnostics(res)
      if (res.status === 409 && json.code === 'EDITOR_SCOPE_CHANGED') setSessionGate('changed')
      if (!res.ok) throw new Error(json.error)
      if (!json.demo && subject !== identitySubject()) return
      setState(json.workspace)
      setRole(json.role)
      setDemo(json.demo)
      if (!json.demo && !loadedIdentity.current) {
        loadedIdentity.current = subject
        setWorkspaceSubject(subject)
      }
      hasLoadedWorkspace.current = true
      setReady(true)
    } catch (e) {
      setError(customerMessage(e))
      if (!hasLoadedWorkspace.current) setReady(false)
    }
  }
  const observeIdentityState = useEffectEvent((status: import('@/lib/identity-session').SessionState) => {
      if (!loadedIdentity.current) return
      setSessionRetrying(status === 'retrying')
      if (status === 'expired' || status === 'signed-out') setSessionGate(status)
      else if (status === 'active' && loadedIdentity.current !== identitySubject()) {
        sessionDiagnostic('workspace_account_changed')
        setSessionGate('changed')
      } else if (status === 'active' && sessionGate) void resumeWorkspace().catch(() => {})
  })
  useEffect(() => {
    void load()
    return watchIdentitySession((status) => observeIdentityState(status))
  }, [])
  const refreshAccessOnReturn = useEffectEvent(() => {
    if (ready && !modal && !busy && !sessionGate && !navigationGuard.current()) void load()
  })
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') refreshAccessOnReturn()
    }
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  async function mutate(
    action: string,
    table: string,
    data: Record<string, any>,
    keepStockFormOpen = false,
  ) {
    if (!ready) {
      throw new Error(
        'Your private oven is still connecting. Try again in a moment.',
      )
    }
    setBusy(true)
    setFormError('')
    try {
      const ingredientTrace =
        action === 'save' && table === 'ingredients' ? crypto.randomUUID() : ''
      const request = () => fetchWorkspaceWithDiagnostics({
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(state.settings[0]?.labelEditorScope ? { 'X-Workspace-Editor-Scope': state.settings[0].labelEditorScope } : {}),
          ...(action === 'save' && table === 'ingredients'
            ? { 'X-Ingredient-Save-Trace': ingredientTrace }
            : {}),
        },
        body: JSON.stringify({ action, table, data }),
      }).catch((error) => {
        if (ingredientTrace)
          throw new Error(
            `${isPackaging(data) ? 'Packaging' : 'Ingredient'} save request could not complete. Your draft is preserved. Retry with the same form to avoid duplicates; contact support if it continues.`,
          )
        throw error
      })
      let res = await request()
      let result
      try {
        result = await readWorkspaceJsonWithDiagnostics(res)
      } catch {
        throw new Error(
          'Your business could not be loaded. Your draft is still here. Please retry or contact support.',
        )
      }
      if (res.status === 401 && result.code === 'SIGN_IN_REQUIRED' && !demo) {
        sessionDiagnostic('workspace_request_sign_in_required', 401)
        const renewal = await restoreIdentitySession(true)
        if (renewal === 'active' && loadedIdentity.current === identitySubject()) {
          res = await request()
          result = await readWorkspaceJsonWithDiagnostics(res)
        }
        if (res.status === 401 && result.code === 'SIGN_IN_REQUIRED') {
          if (renewal === 'expired' || renewal === 'absent' || (identitySubject() && identitySubject() !== loadedIdentity.current)) {
            setSessionGate(renewal === 'expired' ? 'expired' : identitySubject() && identitySubject() !== loadedIdentity.current ? 'changed' : 'signed-out')
            if (['save', 'receive'].includes(action)) queuedSave.current = { action, table, data }
            throw new Error('Sign in to continue. Your draft is still here.')
          }
          throw new Error('Could not verify this save. Your draft is still open; retry when the connection returns.')
        }
      }
      if (res.status === 409 && result.code === 'EDITOR_SCOPE_CHANGED') setSessionGate('changed')
      if (!res.ok)
        throw new Error(
          customerMessage(result.error) + ' Your draft is preserved.',
        )
      if (action === 'priceTaxPreview' || action === 'productionBasketPreview') return result
      if (action === 'assortmentLabel' && data.op === 'check-print') {
        setState(result.workspace)
        return result
      }
      if (
        action === 'save' &&
        table === 'ingredients' &&
        (!Array.isArray(result.workspace?.ingredients) ||
          !result.workspace.ingredients.some(
            (item: Item) => item.id === data.id,
          ))
      ) {
        throw new Error(
          `The save response did not confirm this ${isPackaging(data) ? 'packaging' : 'ingredient'}. Your draft is preserved; retry this same form rather than creating another. Contact support if it continues.`,
        )
      }
      if (action === 'save' && table === 'products' && data.id) {
        const saved = Array.isArray(result.workspace?.products)
          ? result.workspace.products.find((p: Item) => p.id === data.id)
          : undefined
        // Only report success when the response contains the saved product.
        if (!saved)
          throw new Error(
            'The save response did not confirm this product. Your changes are still here; select Save again. No duplicate is created by retrying.',
          )
      }
      const keepProductionOpen = [
        'productionSave',
        'productionRecordActuals',
      ].includes(action) || (modal === 'production' && action === 'productionComplete' && Array.isArray(data.lines))
      const savedProduction = action.startsWith('production')
        ? result.workspace?.batches?.find((run: Item) => run.id === data.id)
        : undefined
      if (action.startsWith('production') && !savedProduction)
        throw new Error(
          'The response did not confirm this run. Retry this form; its stable ID prevents duplicate posting.',
        )
      if ((checkpointKind === 'recipe' && action === 'save' && table === 'recipes') ||
          (checkpointKind === 'product' && action === 'save' && table === 'products') ||
          (checkpointKind === 'receive' && action === 'receive')) void formCheckpoint.clear()
      if (keepProductionOpen) setSelected(savedProduction)
      setState(result.workspace)
      if (!keepStockFormOpen && !['ingredientAllergenSource', 'productAllergenReview', 'productAllergenMapping', 'productAllergenSelection', 'labelProductStandardFormat'].includes(action)) setFormDirty(false)
      if (
        ![
          'ingredientBarcode',
          'shelfMedia',
          'inventoryCountStart',
          'inventoryCountLine',
          'inventoryCountComplete',
          'conversion',
          'unit',
          'appearance',
          'pantrySort',
          'pantryView',
          'ingredientUpdate',
          'ingredientAllergenSource',
          'inventoryMarkReviewed',
          'ingredientOffer',
          'stockPrepPost',
          'stockPrepReverse',
          'productRecipeLink',
          'productAllergenReview',
          'productAllergenMapping',
          'productAllergenSelection',
          'labelProductStandardFormat',
          'productionChecklist',
          'recordLeftovers',
          'plannerUpdate',
        ].includes(action) &&
        !keepProductionOpen && !keepStockFormOpen
      )
        setModal(null)
      toast.success(
        action === 'complete' || action === 'productionComplete'
          ? 'Production completed. Inventory and historical costs updated.'
          : table === 'ingredients' &&
              ['save', 'ingredientUpdate'].includes(action)
            ? `${isPackaging(data) ? 'Packaging' : 'Ingredient'} saved.`
            : action === 'save' &&
                table === 'products' &&
                products.some((p) => p.id === data.id)
              ? `${data.name || 'Product'} changes saved.`
              : 'Saved to your oven.',
      )
      return result
    } finally {
      setBusy(false)
    }
  }
  async function resumeWorkspace() {
    reopening.current ??= reopenOriginalWorkspace().finally(() => { reopening.current = null })
    return reopening.current
  }
  async function reopenOriginalWorkspace() {
    const scope = state.settings[0]?.labelEditorScope
    const response = await fetchWorkspaceWithDiagnostics({
      cache: 'no-store', credentials: 'same-origin',
      headers: scope ? { 'X-Workspace-Editor-Scope': scope } : {},
      signal: AbortSignal.timeout(20_000),
    })
    if (!response.ok || identitySubject() !== loadedIdentity.current) throw new Error('Original oven not verified')
    setSessionGate(undefined)
    setSessionRetrying(false)
    const save = queuedSave.current
    queuedSave.current = null
    if (save) {
      try { await mutate(save.action, save.table, save.data) }
      catch { setFormError('The queued save did not complete. Your changes are still open; review them and select Save again.') }
    }
    window.dispatchEvent(new Event('cottage.workspace.reconnected'))
  }
  function returnToProductDetails() {
    const product = state.products.find((p) => p.id === productDetailReturn)
    if (!product) return
    if (
      navigationGuard.current() &&
      !window.confirm(
        'This page has unsaved changes. Discard changes and continue?',
      )
    )
      return
    labelUnsaved.current = false
    workflowDirty.current = false
    setFormDirty(false)
    go('Products', 'All Products')
    open('product-detail', product)
  }
  function openHelp(trigger: HTMLButtonElement) {
    if (modal) return
    helpTrigger.current = trigger
    setModal('help')
  }
  function open(kind: string, item?: Item, newDraft = false, prep = false, productionReview = false, productionBoard = false) {
    if (kind === 'signin') {
      setLogoutError('')
      setLogoutOpen(true)
      return
    }
    if ((modal === 'ingredient-detail' || modal === 'fabric-detail') && selected && ['receive', 'adjust', 'fabric-receive', 'fabric-adjust'].includes(kind)) inventoryDetailReturn.current = { item: selected, kind: modal }

    if (
      modal === 'product-detail' &&
      selected &&
      ['product', 'recipe-detail', 'batch'].includes(kind)
    )
      setProductDetailReturn(selected.id)
    if (kind === 'product-detail') setProductDetailReturn(null)
    if (kind === 'product-detail' && modal !== 'product-detail')
      setKitContext(null)
    const resolution = state.settings[0]?.effectiveAccess
    const access =
      resolution?.manualValid ||
      resolution?.suspended ||
      /^(square|stripe)_/.test(resolution?.source || '')
        ? resolution?.access
        : undefined
    if (
      access &&
      ![
        'product-detail',
        'recipe-detail',
        'ingredient-detail',
        'label-preview',
        'allergen-review',
        'export',
      ].includes(kind)
    ) {
      const record = item || {
        workflow: kind.includes('resale')
          ? 'resale'
          : kind.includes('trade')
            ? 'handmade'
            : 'food',
      }
      const action =
        kind === 'stock-prep'
          ? 'stockPrepPost'
          : kind.includes('receive')
            ? 'receive'
            : kind.includes('adjust')
              ? 'adjust'
              : 'save'
      const table =
        kind.includes('product') || kind === 'kit'
          ? 'products'
          : kind === 'sale'
            ? 'sales'
            : kind.includes('recipe')
              ? 'recipes'
              : 'ingredients'
      const decision = planGateDecision(access, {
        method: 'POST',
        url: new URL('/api/workspace', window.location.origin),
        body: { action, table, data: record },
        existing: newDraft ? undefined : item,
      })
      if (!decision.allowed) {
        toast.error(
          'This workflow is not included in your current access. Existing records and exports remain available.',
        )
        return
      }
    }

    if (
      kind === 'batch' ||
      kind === 'trade-run' ||
      kind === 'production' ||
      (['complete', 'trade-complete', 'batch-detail'].includes(kind) &&
        item?.productionVersion)
    ) {
      const product =
        state.products.find((p) => p.id === item?.id) ||
        state.products.find((p) => p.id === item?.productId)
      setSelected(item?.productionVersion ? item : null)
      setDraft({
        productId: product?.id || '',
        productionReview,
        productionBoard,
        legacyRunId:
          item &&
          !item.productionVersion &&
          state.batches.some((b) => b.id === item.id)
            ? item.id
            : undefined,
      })
      setFormError('')
      setModal('production')
      return
    }
    if (kind === 'prep-batch') kind = 'batch'

    if (['label-preview', 'label-print'].includes(kind) && item) {
      if (kind === 'label-print' && !labelPrintingAllowed()) return
      setPreviewLabelId('')
      setPreviewProduct(item)
      return
    }
    if (
      [
        'ingredient',
        'packaging',
        'trade-material',
        'trade-product-resale',
        'add-item',
        'add-item-generic',
      ].includes(kind) &&
      (!item || !ingredients.some((i) => i.id === item.id))
    ) {
      setSelected({
        id: '',
        name: '',
        initialDraft: item,
        initialType:
          kind === 'packaging'
            ? 'packaging'
            : kind === 'trade-material'
              ? 'material'
              : kind === 'trade-product-resale'
                ? 'resale'
                : kind === 'add-item-generic'
                  ? ''
                  : route.section === 'Inventory'
                    ? defaultItemType(route.tab)
                    : '',
      })
      setModal('add-item')
      return
    }
    if (kind === 'stock-prep' && item) {
      setSelected(item)
      setModal(kind)
      return
    }
    if (kind === 'receive' && item?.workflow === 'resale') {
      open('trade-receive', item)
      return
    }
    if (
      isFabric(item) &&
      [
        'ingredient-detail',
        'ingredient-edit',
        'receive',
        'adjust',
        'fabric-remnant',
      ].includes(kind)
    ) {
      setSelected(
        state.ingredients.find((i) => i.id === item?.id) || item || null,
      )
      setModal(
        (
          {
            'ingredient-detail': 'fabric-detail',
            'ingredient-edit': 'fabric-edit',
            receive: 'fabric-receive',
            adjust: 'fabric-adjust',
            'fabric-remnant': 'fabric-remnant',
          } as Record<string, string>
        )[kind],
      )
      return
    }
    if (kind === 'ingredient' && !item && route.tab === 'Craft Materials')
      kind = 'trade-material'
    if (kind === 'kit' || kind === 'mixed-pack' || (item?.workflow === 'kit' && kind === 'product')) {
      setKitEditorReturn(
        modal === 'product-detail' && selected?.id === item?.id
          ? item!.id
          : null,
      )
      setSelected(item || null)
      setModal(kind === 'mixed-pack' ? 'mixed-pack' : 'kit')
      return
    }
    if (kind.startsWith('trade-')) {
      setSelected(item || null)
      setModal(kind)
      return
    }
    if (
      kind === 'product' &&
      item &&
      ['handmade', 'resale'].includes(item.workflow)
    ) {
      setSelected(item)
      setModal('trade-product')
      return
    }
    if (
      ['recipe', 'recipe-detail'].includes(kind) &&
      item?.workflow === 'handmade'
    ) {
      setSelected(item)
      setModal('trade-design')
      return
    }
    if (
      kind === 'complete' &&
      state.recipes.find((r) => r.id === item?.recipeId)?.workflow ===
        'handmade'
    ) {
      setSelected(item || null)
      setModal('trade-complete')
      return
    }

    if (kind === 'shelf-label') {
      if (!labelPrintingAllowed()) return
      setShelfItem(item!)
      return
    }
    if (kind === 'packaging') {
      open('ingredient', {
        name: '',
        id: crypto.randomUUID(),
        creationRequestId: crypto.randomUUID(),
        categoryId: 'packaging',
        category: 'Packaging',
        usedAs: 'packaging',
        purchaseUnit: 'each',
        unit: 'each',
        recipeUnit: 'each',
        purchaseQuantity: '',
        packagePrice: '',
        threshold: 0,
      })
      return
    }
    if (kind === 'ingredient-edit') {
      open('ingredient-detail', { ...item!, startEditing: true })
      return
    }
    if (['expense', 'sale', 'transaction'].includes(kind) && !item) {
      setFinanceEntry(kind)
      go('Finances', 'Advanced')
      return
    }

    const original = item && ingredients.find((i) => i.id === item.id)
    setSelected(
      original && ['receive', 'adjust'].includes(kind)
        ? original
        : newDraft ? null : item || null,
    )
    setFormError('')
    setIngredientErrors({})
    setFormDirty(false)
    setProductTab('details')
    deliberateUnits.current = new Set(item ? ['purchaseUnit', 'unit'] : [])
    setDraft(
      item
        ? {
            ...item,
            ...(kind === 'product' && !item.priceTaxMode
              ? { priceTaxMode: products.some((p) => p.id === item.id) ? 'configured' : 'inherit' }
              : {}),
            ...(kind === 'ingredient'
              ? { receivedDate: item.receivedDate || ovenToday(business) }
              : {}),
            ...(['receive', 'adjust'].includes(kind)
              ? {
                  operationId: item.operationId || crypto.randomUUID(),
                  receivedDate: ovenToday(business),
                  purchaseDate: '',
                }
              : {}),
            ...(kind === 'adjust' && original
              ? {
                  unit: original.storageUnit || original.unit,
                  adjustmentMode: 'change',
                  type: 'adjustment',
                  reason: '',
                  quantity: '',
                  expectedInventoryRevision: original.inventoryRevision,
                }
              : {}),
          }
        : {
            ...(kind === 'ingredient'
              ? {
                  id: crypto.randomUUID(),
                  creationRequestId: crypto.randomUUID(),
                  categoryId: 'flour-grains',
                }
              : {}),
            purchaseQuantity: kind === 'ingredient' ? '' : 25,
            purchaseUnit: business.measurements === 'metric' ? 'g' : 'lb',
            unit: business.measurements === 'metric' ? 'g' : 'lb',
            packagePrice: kind === 'ingredient' ? '' : 10.95,
            threshold: 5,
            category: ['product', 'recipe'].includes(kind)
              ? ''
              : 'Flour & grains',
            ...(kind === 'product'
              ? {
                  workflow: 'food',
                  priceTaxMode: 'inherit',
                  taxSource: 'category',
                  productCategoryId: '',
                }
              : {}),
            usedAs: 'ingredient',
            vendor: kind === 'ingredient' || !demo ? '' : 'Sam’s Club',
            quantity: 1,
            price: demo ? 8 : '',
            wholesale: demo ? 6 : '',
            unitsPerPackage: 1,
            targetMargin: business.targetMargin ?? (demo ? 65 : 0),
            recipeId:
              kind === 'batch'
                ? recipes.find(
                    (r) =>
                      r.compound ||
                      ingredients.some((i) => i.compoundRecipeId === r.id),
                  )?.id || ''
                : recipes[0]?.id,
            productId: kind === 'batch' ? '' : products[0]?.id,
            yield: demo ? 4 : 1,
            yieldUnit: prep ? 'each' : demo ? 'loaves' : 'each',
            ...(kind === 'recipe' ? { compound: prep } : {}),
            laborMinutes: demo ? 25 : 0,
            overhead: business.defaultOverhead ?? 0,
            overheadMode: business.overheadMode || 'batch',
            laborRate: business.laborRate ?? (demo ? 18 : 0),
            count: 1,
            date: ovenToday(business),
            receivedDate: ovenToday(business),
            channel: demo ? 'Farmers market' : '',
            paymentMethod: 'Card',
            amount: 0,
            tax: 0,
            fees: 0,
            allergens: [],
            reviewed: false,
          },
    )
    setLines(
      item?.lines?.map((l: any) => ({ ...l })) || [
        demo
          ? { ingredientId: 'flour', quantity: 1200, unit: 'g' }
          : {
              ingredientId: (kind === 'recipe' ? purchasedRecipeInputs[0] : ingredients[0])?.id || '',
              quantity: 0,
              unit: kind === 'recipe' && purchasedRecipeInputs[0]?.unit
                ? purchasedRecipeInputs[0].unit
                : business.measurements === 'metric' ? 'g' : 'oz',
            },
      ],
    )
    setModal(kind)
  }
  const change = (key: string, value: any) => {
    setFormDirty(true)
    if (modal === 'ingredient') {
      if (['purchaseUnit', 'unit'].includes(key))
        deliberateUnits.current.add(key)
      if (key === 'categoryId' || key === 'usedAs') setIngredientErrors({})
    }
    setDraft((d) => {
      if (modal === 'ingredient' && key === 'categoryId')
        return selectPantryCategory(d, value, false, deliberateUnits.current)
      if (
        modal === 'ingredient' &&
        key === 'usedAs' &&
        value === 'ingredient' &&
        !['packaging', 'supplies'].includes(pantryCategoryId(d))
      )
        return { ...d, usedAs: value }
      if (modal === 'ingredient' && key === 'usedAs')
        return selectPantryCategory(
          d,
          value === 'packaging'
            ? 'packaging'
            : value === 'supply'
              ? 'supplies'
              : 'flour-grains',
          false,
          deliberateUnits.current,
        )
      return {
        ...d,
        [key]: value,
        ...(key === 'packagePrice' && d.listedOnlinePrice != null
          ? { purchasePriceConfirmed: false }
          : {}),
      }
    })
  }
  const input = (key: string, type = 'text', placeholder = '') => (
    <input
      type={type === 'number' && /quantity/i.test(key) ? 'text' : type}
      inputMode={
        type === 'number' ? 'decimal' : type === 'email' ? 'email' : undefined
      }
      enterKeyHint="next"
      autoComplete={type === 'email' ? 'email' : undefined}
      value={draft[key] ?? ''}
      onChange={(e) => change(key, e.target.value)}
      placeholder={placeholder}
      min={type === 'number' ? 0 : undefined}
      step={type === 'number' ? 'any' : undefined}
      required={
        ['name', 'date'].includes(key) ||
        (modal === 'ingredient' &&
          ['purchaseQuantity', 'packagePrice'].includes(key))
      }
      aria-invalid={modal === 'ingredient' && !!ingredientErrors[key]}
      aria-describedby={
        modal === 'ingredient' && ingredientErrors[key]
          ? `ingredient-error-${key}`
          : undefined
      }
    />
  )
  const select = (
    key: string,
    options: (string | { value: string; label: string })[],
  ) => (
    <select
      aria-label={
        key === 'purchaseUnit'
          ? 'Purchase unit'
          : key === 'categoryId'
            ? 'Category'
            : undefined
      }
      value={
        key === 'categoryId' ? pantryCategoryId(draft) : (draft[key] ?? '')
      }
      onChange={(e) => change(key, e.target.value)}
      aria-invalid={modal === 'ingredient' && !!ingredientErrors[key]}
      aria-describedby={
        modal === 'ingredient' && ingredientErrors[key]
          ? `ingredient-error-${key}`
          : undefined
      }
    >
      {options.map((o) => (
        <option
          key={typeof o === 'string' ? o : o.value}
          value={typeof o === 'string' ? o : o.value}
        >
          {typeof o === 'string'
            ? /unit/i.test(key)
              ? unitLabel(o)
              : o
            : o.label}
        </option>
      ))}
    </select>
  )
  const [productionPlanner, setProductionPlanner] = useState(false)
  const [eventsPlanner, setEventsPlanner] = useState(false)
  const [plannerEvent, setPlannerEvent] = useState<string>()
  const canEditPlanner = ready && ['Owner', 'Manager'].includes(role)
  const planner = <OvenPlanner state={state} editable={canEditPlanner}
    mutate={data => mutate('plannerUpdate', 'settings', data)}
    open={(card: PlannerCard) => {
      if (card.kind === 'run') {
        const run = state.batches.find(row => row.id === card.id)
        if (run) open(run.status === 'completed' ? 'batch-detail' : 'production', run, false, false, false, true)
      } else if (card.kind === 'event' || card.kind === 'pickup') {
        setPlannerEvent(card.reference || card.id)
        setEventsPlanner(false)
        go('Events', 'Month')
      }
    }}
  />
  const printedReport =
    route.section === 'Inventory' ? 'inventory'
      : route.section === 'Products' ? 'margins'
        : route.section === 'Purchasing' && sub !== 'Receipt inbox' ? 'purchases'
          : route.section === 'Sales' && sub === 'Sales' ? 'sales'
            : page === 'Production' ? 'production'
              : null
  function exportData(table: string, rows?: Item[]) {
    const data = csv(rows || state[table] || [])
    const url = URL.createObjectURL(
      new Blob([data], { type: 'text/csv;charset=utf-8;' }),
    )
    const a = document.createElement('a')
    a.href = url
    a.download = `cottage-pantry-${table}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast.success('CSV exported.')
  }
  function exportCatalogProducts() {
    exportData('products', state.products.map((product) => product.workflow === 'kit'
      ? { ...product, workflow: 'Basket', sellingUnit: 'basket' }
      : product))
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    setFormError('')
    if (
      modal === 'ingredient' &&
      (ingredientSaving.current || ingredientImportBusy || busy)
    )
      return
    if (modal === 'ingredient') {
      const errors = ingredientCreateErrors(draft)
      setIngredientErrors(errors)
      if (Object.keys(errors).length) {
        setFormError(
          `Check the highlighted ${packagingDraft ? 'packaging' : 'ingredient'} fields. Nothing was saved.`,
        )
        return
      }
      ingredientSaving.current = true
    }
    try {
      if (modal === 'import') {
        await mutate('import', draft.importTable || 'ingredients', {
          rows: draft.importRows || [],
          reason: draft.importReason,
        })
        return
      }
      if (modal === 'receive' || modal === 'adjust') {
        if (
          modal === 'receive' &&
          (draft.quantity === '' || draft.price === '' || draft.price == null)
        )
          throw new Error(
            'Confirm purchase quantity and price paid; enter zero explicitly only for a free receipt.',
          )
        if (modal === 'adjust') {
          if (!selected)
            throw new Error(
              'Ingredient unavailable. Reopen it before adjusting.',
            )
          inventoryAdjustmentPlan(selected, draft)
        }
        await mutate(modal, 'ingredients', {
          ...draft,
          id: selected?.id,
          quantity: parseQuantity(draft.quantity),
          price: Number(draft.price),
        })
        return
      }
      if (modal === 'complete') {
        await mutate('complete', 'batches', {
          ...draft,
          id: selected?.id,
          actualYield: draft.actualYield ?? selected?.yield,
        })
        return
      }
      if (modal === 'journal') {
        await mutate('postJournal', 'journals', {
          name: draft.name,
          lines: [
            { account: 'Cash', debit: Number(draft.amount), credit: 0 },
            { account: 'Owner equity', debit: 0, credit: Number(draft.amount) },
          ],
        })
        return
      }
      const table = (
        {
          ingredient: 'ingredients',
          recipe: 'recipes',
          product: 'products',
          batch: 'batches',
          sale: 'sales',
          expense: 'expenses',
          vendor: 'vendors',
          order: 'orders',
          settings: 'settings',
        } as Record<string, string>
      )[modal || '']
      const data = { ...draft }
      for (const k of [
        'yield',
        'laborMinutes',
        'laborRate',
        'overhead',
        'unitsPerPackage',
        'price',
        'wholesale',
        'targetMargin',
        'count',
        'quantity',
        'amount',
        'tax',
        'fees',
      ])
        if (data[k] !== undefined)
          data[k] = /quantity|yield|count|unitsPerPackage/i.test(k)
            ? parseQuantity(data[k])
            : Number(data[k])
      if (modal === 'recipe')
        data.lines = lines.map((l) => ({
          ...l,
          quantity: parseQuantity(l.quantity),
        }))
      if (modal === 'product' && data.unpackagedOutput === true && !selected) {
        data.contentUnit = recipes.find((recipe) => recipe.id === data.recipeId)?.yieldUnit
        data.unitsPerPackage = 1
      }
      if (modal === 'batch') {
        data.name = recipes.find((r) => r.id === data.recipeId)?.name
        data.yield =
          recipes.find((r) => r.id === data.recipeId)!.yield * data.count
      }
      if (modal === 'sale')
        data.name =
          data.name || products.find((p) => p.id === data.productId)?.name
      await mutate('save', table, data)
    } catch (e) {
      setFormError(
        e instanceof Error
          ? e.message
          : 'Unable to save. Your draft is preserved.',
      )
    } finally {
      ingredientSaving.current = false
    }
  }
  const filtered = (rows: Item[]) =>
    rows.filter((i) => i.name.toLowerCase().includes(search.toLowerCase()))
  const componentUsage = recipeComponentUsage(state)
  const linkedPrepIds = new Set(ingredients.map((i) => i.compoundRecipeId).filter(Boolean))
  const hasPrepLink = (id: string) => componentUsage.has(id) || linkedPrepIds.has(id)
  const prepFlagConflicts = recipes.filter(
    (r) => matchesRecipeType(r, 'recipe') && hasPrepLink(r.id),
  )
  const recipeEmptyMessage = {
    all: 'No recipes or preps match these filters.',
    recipe: 'No regular recipes match these filters.',
    prep: 'No compound or prep recipes match these filters.',
  }[recipeTypeFilter]
  const visibleRecipes = filtered(recipes)
    .filter((r) => matchesRecipeType(r, recipeTypeFilter))
    .filter(
      (r) =>
        recipeCategoryFilter === 'all' ||
        (recipeCategoryFilter === 'uncategorized'
          ? !recipeCategory(r, recipeCategoryOptions)
          : recipeCategory(r, recipeCategoryOptions)?.id ===
            recipeCategoryFilter),
    )
  const visibleProducts = sortProducts(filtered(products)
    .filter(
      (p) =>
        productCategoryFilter === 'all' ||
        (productCategoryFilter === 'uncategorized'
          ? !p.productCategoryId
          : p.productCategoryId === productCategoryFilter),
    )
    .filter((p) =>
      sub === 'Baskets'
        ? workflowOf(p) === 'kit' && !isMixedPack(p)
        : !['Food', 'Handmade', 'Resale'].includes(sub) ||
          workflowOf(p) === sub.toLowerCase() || (sub === 'Food' && isMixedPack(p)),
    ), state, productSort)
  const pageAction = (
    {
      Pantry: ['Receive stock', 'receive-picker'],
      Recipes: ['Create recipe', 'recipe'],
      'Products & Pricing': [
        route.tab === 'Baskets' ? 'Create basket' : 'Create product',
        route.tab === 'Baskets'
          ? 'kit'
          : route.tab === 'Handmade'
            ? 'trade-product'
            : route.tab === 'Resale'
              ? 'trade-product-resale'
              : 'product',
      ],
      Finances: ['Record a transaction', 'transaction'],
      ...(labelPrinting ? { Labels: ['Print label', 'print'] } : {}),
      Reports: ['Export report', 'export'],
      Settings: ['Edit business', 'settings'],
    } as Record<string, string[]>
  )[page]
  const activeNavigation = route.section
  if (!ready) return <OvenLoading error={error} retry={() => void load()} />
  const setupIssues = modal === 'notifications' || modal === 'allergen-review'
    ? dashboardSetupIssues(state).filter((issue) => modal === 'notifications' || issue.type === 'allergen')
    : []

  return (
    <ItemCopyProvider enabled={ready && ['Owner', 'Manager'].includes(role)} onCopy={(table, item) => {
      if (!['Owner', 'Manager'].includes(role)) return
      const copied = copyDefinition(item, table, state)
      open(table === 'recipes' ? 'recipe' : 'product', copied, true)
    }}>
    <ItemDeletionProvider workspace={state} canDelete={ready && ['Owner', 'Manager'].includes(role)} onWorkspace={setState} onDeleted={() => {
      setModal(null); setFormDirty(false); workflowDirty.current = false; setSelected(null)
    }}>
    <div className="app-shell stage-one-shell">
      {sessionRetrying && !sessionGate && <p className="workspace-reconnecting" role="status">Reconnecting your session. Your edits are still here.</p>}
      <WorkspaceBackground />
      <aside
        className={`sidebar ${mobile ? 'is-open' : ''}`}
        aria-label="Oven navigation"
      >
        <button
          className="sidebar-close icon-button"
          aria-label="Close navigation"
          onClick={() => setMobile(false)}
        >
          <X size={22} />
        </button>
        <a
          href="#Dashboard"
          onClick={(e) => {
            e.preventDefault()
            go('Dashboard')
          }}
          className="brand"
        >
          <img
            className="brand-logo"
            src="/brand/cottage-pantry-logo.webp"
            alt="Cottage Pantry — Inventory & Cost Analysis"
            width={600}
            height={503}
          />
        </a>
        <button className="workspace-switch" onClick={() => open('workspace')}>
          <BusinessLogoBadge name={business.name} src={businessLogo ? `${businessLogo.fileUrl}&imageWidth=128` : undefined} alt={business.logoAlt || ''} fit={business.logoFit} />
          <span className="workspace-switch-name">
            <strong>{business.name}</strong>
            <small>Business oven</small>
          </span>
          <ChevronDown size={15} />
        </button>
        <span className="nav-label">YOUR OVEN</span>
        <nav aria-label="Primary navigation">
          {navigation.map(({ name, icon: Icon }) => (
            <a
              key={name}
              href={destinationHash(destination(name))}
              className={`nav-item ${activeNavigation === name ? 'active' : ''}`}
              aria-current={activeNavigation === name ? 'page' : undefined}
              onClick={(event) => {
                if (!event.metaKey && !event.ctrlKey && !event.shiftKey) {
                  event.preventDefault()
                  go(name)
                }
              }}
            >
              <Icon size={21} />
              <span>{name}</span>
            </a>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button type="button" className="nav-item" onClick={(event) => openHelp(event.currentTarget)}>
            <CircleHelp size={19} />
            Help & support
            <ArrowUpRight size={14} />
          </button>
          <button className="profile" onClick={() => open('signin')}>
            <span className="profile-avatar">SH</span>
            <span>
              <strong>{business.owner || 'Business owner'}</strong>
              <small>
                {role} · {demo ? 'Demo oven' : 'Private oven'}
              </small>
            </span>
            <ChevronDown size={15} />
          </button>
        </div>
      </aside>
      {mobile && (
        <button
          className="mobile-scrim"
          aria-label="Close menu"
          onClick={() => setMobile(false)}
        />
      )}
      <div className="main-shell" data-page={page} inert={mobile || undefined}>
        {demo && <DemoBanner />}
        <AppUpdateNotice />
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="mobile-toggle icon-button"
              aria-label="Open navigation"
              onClick={() => setMobile(true)}
            >
              <Menu size={22} />
            </button>
            <span>My Oven</span>
            <ChevronRight size={13} />
            <strong>{route.section}</strong>
          </div>
          <div className="topbar-right">
            <button
              className="global-search"
              aria-label="Search oven"
              onClick={() => open('search')}
            >
              <Search size={19} />
              <span>Search anything…</span>
              <kbd>Search</kbd>
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="btn quick-add" aria-label="Quick Add">
                  <Plus size={19} />
                  <span>Quick Add</span>
                  <ChevronDown size={15} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="workspace-menu quick-add-menu"
              >
                {(['Owner', 'Manager'].includes(role) ? fullQuickActions : quickActions).map(([name, kind]) => (
                  <DropdownMenuItem key={kind} onSelect={() => openDashboardCreate(kind)}>
                    <Plus size={17} />
                    {name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <button
              className="icon-button notification"
              aria-label="View notifications"
              onClick={() => open('notifications')}
            >
              <Bell size={19} />
              <i />
            </button>
            <button
              type="button"
              className="icon-button top-help"
              aria-label="Help and guides"
              onClick={(event) => openHelp(event.currentTarget)}
            >
              <CircleHelp size={20} />
            </button>
            <span className="topbar-divider" />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="top-avatar" aria-label="Profile menu">
                  {(business.owner || 'Owner')
                    .split(' ')
                    .map((n: string) => n[0])
                    .slice(0, 2)
                    .join('')}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="workspace-menu">
                <DropdownMenuItem onSelect={() => open('workspace')}>
                  Business oven
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => go('Settings', 'Appearance')}>
                  Appearance
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => open('signin')}>
                  Account & sign in
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <ApplicationPage
          className={`app-page${route.section === 'Inventory' ? ' inventory-layout-page' : ''}${route.section === 'Purchasing' ? ' purchasing-page' : ' workspace-standard'}${['Finance', 'Purchasing'].includes(route.section) ? ' finance-page' : ''}`}
        >
          {page === 'Labels' &&
            productDetailReturn &&
            state.products.some((p) => p.id === productDetailReturn) && (
              <Btn secondary onClick={returnToProductDetails}>
                Back to product details
              </Btn>
            )}
          {error && (
            <div className="connection-note" role="alert">
              <TriangleAlert size={16} />
              <span>{error} Your entered work is still open.</span>
              <button onClick={load}>Retry connection</button>
            </div>
          )}
          {page !== 'Dashboard' && (
            <div className="page-heading">
              <div>
                {route.section === 'Purchasing' && (
                  <span className="eyebrow">COTTAGE PANTRY</span>
                )}
                <h1>
                  {page === 'Events'
                    ? 'Events & Pickup Days'
                    : page === 'Finances' && sub === 'Tax center'
                      ? 'Tax Center'
                      : page === 'Products & Pricing' && sub === 'Categories'
                        ? 'Product Categories'
                        : route.section}
                </h1>
                <p>
                  {route.section === 'Baking Converter'
                    ? 'Quickly convert baking ingredients, measurements, oven temperatures, and yeast.'
                    : route.section === 'Purchasing'
                      ? 'Review receipts, record purchases, and track incoming stock.'
                      : page === 'Resale'
                      ? 'Manage purchased merchandise, receiving, and recorded stock.'
                    : page === 'Handmade'
                      ? 'Purchase materials, cost your bills of materials, and track finished work.'
                      : page === 'Pantry'
                        ? 'Track what you have, what it costs, and what needs restocking.'
                        : page === 'Recipes'
                          ? 'Cost food recipes with their inputs and labor. Handmade bills of materials have their own workspace.'
                          : page === 'Products & Pricing'
                            ? sub === 'Categories'
                              ? 'Organize products and review their inherited tax treatment.'
                              : 'Build prices that cover your costs and support your profit goals.'
                            : page === 'Events'
                              ? 'Plan markets and pickups, connect production, and review recorded results.'
                              : page === 'Production'
                                ? 'Plan production and keep every completed run traceable.'
                                : page === 'Finances' && sub === 'Tax center'
                                  ? 'Track tax collected, review what is due, and export records for filing.'
                                  : page === 'Finances'
                                    ? 'Keep sales, costs, and business profit in clear view.'
                                    : page === 'Settings'
                                      ? 'Make this oven work for your business.'
                                      : page === 'Reports'
                                        ? 'Turn your business records into useful answers.'
                                        : 'Create labels with your branding and the product details you can verify.'}
                </p>
              </div>
              {printedReport && ready && (
                <OvenReportAction
                  key={printedReport}
                  kind={printedReport}
                  today={ovenToday(state.settings[0])}
                  query={['inventory', 'margins'].includes(printedReport) ? search : ''}
                  low={printedReport === 'inventory' && filter === 'Low stock'}
                  category={['inventory', 'margins'].includes(printedReport) ? route.tab : ''}
                  stockFilter={printedReport === 'inventory' ? filter : ''}
                  productCategory={printedReport === 'margins' ? productCategoryFilter : ''}
                  scope={state.settings[0]?.labelEditorScope}
                />
              )}
            </div>
          )}
          {page === 'Events' && (
            <WorkspaceTabs label="Events sections" value={sub === 'Booth Layouts' ? 'Booth Layouts' : eventsPlanner ? 'Planner' : 'Calendar'}
              tabs={['Calendar', 'Planner', 'Booth Layouts'].map((value) => ({ value, label: value }))}
              onChange={(value) => { setEventsPlanner(value === 'Planner'); go('Events', value === 'Booth Layouts' ? value : sub === 'Booth Layouts' ? 'Month' : sub) }}>
              {sub === 'Booth Layouts' ? (
                <BoothPlanner state={state} />
              ) : eventsPlanner ? planner : (
                <EventsWorkspace
                  state={state}
                  role={role}
                  view={sub}
                  busy={busy}
                  mutate={mutate}
                  openRecord={open}
                  requestedEvent={plannerEvent}
                  onRequestedEventHandled={() => setPlannerEvent(undefined)}
                  createRequested={eventCreateRequest}
                  onCreateRequestHandled={() => setEventCreateRequest(false)}
                  onDirty={(dirty) => {
                    workflowDirty.current = dirty
                  }}
                />
              )}
            </WorkspaceTabs>
          )}
          <PageOverviewOutlet />
          {route.section === 'Inventory' && route.tab === 'Overview' && <p className="form-hint">Business-wide pantry stock: ingredients, materials, packaging, and supplies. Finished sellable stock is shown in its own workspace.</p>}
          {route.section === 'Inventory' && (
            <PantrySummary
              ingredients={ingredients.filter((i) =>
                route.tab === 'Craft Materials'
                  ? i.usedAs === 'material'
                  : route.tab === 'Ingredients'
                    ? i.usedAs === 'ingredient'
                    : route.tab === 'Packaging'
                      ? i.usedAs === 'packaging'
                      : route.tab === 'Supplies'
                        ? i.usedAs === 'supply'
                        : true,
              )}
            />
          )}
          <SectionWorkspace
            enabled={
              !!sectionTabs[route.section]?.length &&
              !['Events', 'Labels', 'Settings'].includes(route.section)
            }
          >
            {route.section === 'Purchasing' && (
              <FinanceNavigation
                active={route.tab}
                workspace={state}
                onNavigate={(tab) => go('Purchasing', tab)}
                purchasing
              />
            )}
            {route.section === 'Finance' &&
              ['Owner', 'Manager', 'Read-only Accountant'].includes(role) && (
                <FinanceNavigation
                  active={route.tab}
                  workspace={state}
                  onNavigate={(tab) =>
                    go(tab === 'Receipt inbox' ? 'Finances' : 'Finance', tab)
                  }
                />
              )}
            {!!sectionTabs[route.section]?.length &&
              !['Events', 'Finance', 'Purchasing', 'Labels', 'Settings'].includes(
                route.section,
              ) && (
                <SectionNavigation name={route.section} active={route.tab}>
                  {sectionTabs[route.section].map((tab) => (
                    <a
                      key={tab}
                      href={destinationHash(destination(route.section, tab))}
                      className={route.tab === tab ? 'active' : ''}
                      aria-current={route.tab === tab ? 'page' : undefined}
                      onClick={(event) => {
                        if (
                          !event.metaKey &&
                          !event.ctrlKey &&
                          !event.shiftKey
                        ) {
                          event.preventDefault()
                          go(route.section, tab)
                        }
                      }}
                    >
                      {tab}
                    </a>
                  ))}
                </SectionNavigation>
              )}
            <SectionContent
              enabled={
                !!sectionTabs[route.section]?.length &&
                !['Events', 'Labels', 'Settings'].includes(route.section)
              }
            >
              <PageActionsOutlet />
              <div className="heading-actions">
                {page === 'Finances' &&
                  !['Finance', 'Purchasing'].includes(route.section) && (
                    <Btn
                      secondary
                      onClick={() => go('Finances', 'Receipt inbox')}
                    >
                      <Receipt size={17} />
                      Upload receipt
                    </Btn>
                  )}
                {!(
                  ['Finance', 'Purchasing'].includes(route.section) &&
                  pageAction?.[1] === 'transaction'
                ) &&
                  route.section !== 'Inventory' &&
                  page !== 'Dashboard' &&
                  page !== 'Recipes' &&
                  page !== 'Settings' &&
                  (page !== 'Products & Pricing' || sub === 'Baskets') &&
                  page !== 'Labels' &&
                  !(page === 'Products & Pricing' && sub === 'Categories') &&
                  sub !== 'Finished Goods' &&
                  pageAction && (
                    <Btn
                      onClick={() =>
                        pageAction[1] === 'print'
                          ? window.print()
                          : pageAction[1] === 'export'
                            ? exportData('sales')
                            : open(pageAction[1])
                      }
                    >
                      <Plus size={18} />
                      {pageAction[0]}
                    </Btn>
                  )}
              </div>

              {page === 'Dashboard' && (
                <WorkspaceDashboard
                  workspace={state}
                  financialReady={ready}
                  canWrite={['Owner', 'Manager'].includes(role)}
                  today={ovenToday(business)}
                  businessName={business.name}
                  firstName={demo || role === 'Owner' ? business.owner?.trim().split(/\s+/)[0] : undefined}
                  onNewEvent={() => openDashboardCreate('dashboard-event')}
                  go={go}
                  open={open}
                />
              )}
              {route.section === 'Inventory' &&
                !['All items', 'Receiving'].includes(sub) && (
                  <InventoryTools
                    workspace={state}
                    role={role}
                    open={open}
                    mutate={mutate}
                    refresh={load}
                  >
                    {({ actions }) => (
                      <div className="inventory-filter-actions">{actions}</div>
                    )}
                  </InventoryTools>
                )}
              {page === 'Pantry' && (
                <>
                  {route.tab === 'Overview' && ingredients.some((i) => !['ingredient', 'material', 'packaging', 'supply'].includes(i.usedAs)) && <p className="info-banner" role="status">Some pantry records have no supported item type. They remain available in this business-wide view for review; no module has been assigned automatically.</p>}
                  {sub === 'Counts' ? (
                    <InventoryCounts
                      workspace={state}
                      onWorkspace={setState}
                      role={role}
                      ready={ready}
                      open={open}
                      refresh={load}
                    />
                  ) : sub === 'Finished Goods' ? (
                    <FinishedInventory
                      workspace={state}
                      open={open}
                      role={role}
                      search={search}
                    />
                  ) : sub === 'Inventory ledger' ? (
                    <DataTable
                      rows={state.ledger.map(inventoryMovementView)}
                      columns={[
                        ['name', 'Item'],
                        ['quantity', 'Change'],
                        ['unit', 'Unit'],
                        ['type', 'Movement'],
                        ['reason', 'Reason'],
                        ['actor', 'Who'],
                        ['occurredAt', 'When'],
                        ['sourceId', 'Source'],
                      ]}
                    />
                  ) : sub === 'All items' || sub === 'Receiving' ? (
                    <>
                      <InventoryTools
                        workspace={state}
                        role={role}
                        open={open}
                        mutate={mutate}
                        refresh={load}
                      >
                        {({ actions, labelSelection }) => (
                          <PantryInventory
                            canReconcile={ready && ['Owner', 'Manager', 'Production Staff'].includes(role)}
                            canPrepStock={ready && ['Owner', 'Manager'].includes(role)}
                            canManageCategories={
                              ready && ['Owner', 'Manager'].includes(role)
                            }
                            onCategorySettings={categorySettings}
                            workspace={state}
                            actions={actions}
                            labelSelection={labelSelection}
                            ingredients={
                              route.tab === 'Craft Materials'
                                ? ingredients.filter(
                                    (i) => i.usedAs === 'material',
                                  )
                                : route.tab === 'Ingredients'
                                  ? ingredients.filter(
                                      (i) =>
                                        i.usedAs === 'ingredient',
                                    )
                                  : route.tab === 'Packaging'
                                    ? ingredients.filter(
                                        (i) => i.usedAs === 'packaging',
                                      )
                                    : route.tab === 'Supplies'
                                      ? ingredients.filter(
                                          (i) => i.usedAs === 'supply',
                                        )
                                      : ingredients
                            }
                            typeFilter={route.filter}
                            assets={state.graphic_assets}
                            savedView={business.currentPantryView}
                            onView={(view) => {
                              if (ready)
                                void mutate('pantryView', 'settings', {
                                  view,
                                }).catch((e) => toast.error(customerMessage(e)))
                            }}
                            savedSort={business.currentPantrySort}
                            onSort={(sort) => {
                              if (ready)
                                void mutate(
                                  'pantrySort',
                                  'settings',
                                  sort,
                                ).catch((e) => toast.error(customerMessage(e)))
                            }}
                            filter={filter}
                            setFilter={setFilter}
                            search={search}
                            setSearch={setSearch}
                            open={open}
                          />
                        )}
                      </InventoryTools>
                    </>
                  ) : sub === 'Vendors' ? (
                    <>
                      <div className="toolbar">
                        <h2>Your trusted suppliers</h2>
                        <Btn onClick={() => open('vendor')}>
                          <Plus size={15} />
                          Add vendor
                        </Btn>
                      </div>
                      <div className="card-grid">
                        {state.vendors.map((v) => (
                          <section className="panel vendor-card" key={v.id}>
                            <Building2 size={25} />
                            <h2>{v.name}</h2>
                            <p>{v.email || 'No contact email added'}</p>
                            <Badge>{v.terms}</Badge>
                            <Btn
                              secondary
                              small
                              onClick={() => open('vendor', v)}
                            >
                              Edit details
                            </Btn>
                          </section>
                        ))}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="toolbar">
                        <p>Plan restocks and track incoming purchases.</p>
                        <Btn onClick={() => open('order')}>
                          <Plus size={16} />
                          Create purchase order
                        </Btn>
                      </div>
                      <DataTable
                        rows={state.orders}
                        columns={[
                          ['name', 'Order'],
                          ['vendor', 'Vendor'],
                          ['date', 'Expected'],
                          ['amount', 'Total'],
                          ['status', 'Status'],
                        ]}
                        onRow={(o) => open('order', o)}
                      />
                    </>
                  )}
                </>
              )}
              {page === 'Recipes' && (
                <div className="catalog-page">
                  <WorkspaceTabs label="Recipe type filter" value={recipeTypeFilter}
                    tabs={recipeTypeFilters.map((tab) => ({ ...tab, count: tab.value === 'all' ? recipes.length : undefined }))}
                    onChange={setRecipeTypeFilter}>
                  {!!prepFlagConflicts.length && (
                    <details className="recipe-type-review">
                      <summary>{prepFlagConflicts.length} recipe type {prepFlagConflicts.length === 1 ? 'needs' : 'need'} review</summary>
                      <p>These recipes are marked as regular recipes but have prepared stock or component links. Their types and links are unchanged.</p>
                      <ul>{prepFlagConflicts.map((r) => (
                        <li key={r.id}><button type="button" className="text-button" onClick={() => open('recipe-detail', r)}>{r.name}</button></li>
                      ))}</ul>
                    </details>
                  )}
                  <div className="catalog-toolbar">
                    <CatalogViewToggle
                      label="Recipes display"
                      view={recipesView}
                      onView={setRecipesView}
                    />
                    <CatalogSearch label="Search recipes"
                          placeholder="Find recipes…"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                    />
                      <select
                        aria-label="Filter by recipe category"
                        value={recipeCategoryFilter}
                        onChange={(e) =>
                          setRecipeCategoryFilter(e.target.value)
                        }
                      >
                        <option value="all">All categories</option>
                        <option value="uncategorized">Uncategorized</option>
                        {recipeCategoryOptions.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                            {c.active ? '' : ' (archived)'}
                          </option>
                        ))}
                      </select>
                    <Btn onClick={() => open('recipe', undefined, false, false)}><Plus size={16} /> Create recipe</Btn>
                    <button className="btn secondary recipe-import-trigger" type="button" onClick={() => open('recipe-import')}>
                      <Upload size={16} aria-hidden="true" /> Import recipe
                    </button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild><button className="btn secondary" type="button" aria-label="More recipe actions">More <ChevronDown size={16} /></button></DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="workspace-menu">
                        <DropdownMenuItem onSelect={() => open('recipe', undefined, false, true)}>Create compound/prep recipe</DropdownMenuItem>
                        <DropdownMenuItem className="recipe-import-menu-item" onSelect={() => open('recipe-import')}>Import recipe</DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => exportData('recipes')}>Export recipes</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <SectionCategoryTools
                      workspace={state}
                      scope="recipes"
                      canManage={ready && ['Owner', 'Manager'].includes(role)}
                      onSettings={categorySettings}
                      compact
                    />
                    <small className="catalog-count" aria-live="polite">{visibleRecipes.length} {visibleRecipes.length === 1 ? 'result' : 'results'}</small>
                  </div>
                  {visibleRecipes.length === 0 ? <p className="empty-state" role="status">{recipeEmptyMessage}</p> : recipesView === 'table' ? (
                    <div
                      className="catalog-table-region"
                      role="region"
                      aria-label="Recipes table"
                      tabIndex={0}
                    >
                      <table>
                        <thead>
                          <tr>
                            {[
                              'Photo',
                              'Recipe / prep name',
                              'Type',
                              'Category',
                              'Yield',
                              'Time',
                              'Batch cost',
                              'Cost per unit',
                              'Actions',
                            ].map((label) => (
                              <th scope="col" key={label}>
                                {label}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {visibleRecipes.map((r) => {
                            let cost: number | undefined
                            let warning = ''
                            try {
                              cost = recipeCost(r, ingredients)
                            } catch (e) {
                              warning = (e as Error).message
                            }
                            return (
                              <tr key={r.id}>
                                <td>
                                  <PantryPhoto
                                    item={r}
                                    assets={state.graphic_assets || []}
                                    kind="recipe"
                                    className="table-thumbnail"
                                    recipeCategories={recipeCategoryOptions}
                                  />
                                </td>
                                <td>
                                  <button
                                    className="text-button"
                                    title={r.name}
                                    onClick={() => open('recipe-detail', r)}
                                  >
                                    {r.name}
                                  </button>
                                </td>
                                <td><RecipeTypeBadge recipe={r} /></td>
                                <td>
                                  {recipeCategoryLabel(
                                    r,
                                    recipeCategoryOptions,
                                  )}
                                </td>
                                <td>
                                  {r.yield} {r.yieldUnit}
                                </td>
                                <td>
                                  {r.laborMinutes == null
                                    ? '—'
                                    : `${r.laborMinutes} min`}
                                </td>
                                <td>
                                  {cost === undefined
                                    ? warning.startsWith('Cost incomplete')
                                      ? warning
                                      : 'Review units'
                                    : money(cost)}
                                </td>
                                <td>
                                  {cost === undefined
                                    ? '—'
                                    : money(cost / r.yield)}
                                </td>
                                <td>
                                  <ItemRecordActions table="recipes" item={r} view={() => open('recipe-detail', r)} edit={() => open('recipe', r)} />
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="recipe-grid">
                      {visibleRecipes.map((r) => {
                        let cost = 0,
                          warning = ''
                        try {
                          cost = recipeCost(r, ingredients)
                        } catch (e) {
                          warning = (e as Error).message
                        }
                        return (
                          <article className="panel recipe-card" key={r.id}>
                            <button type="button" className="recipe-card-open" aria-label={`View ${r.name}`} onClick={() => open('recipe-detail', r)}>
                            <div className="recipe-card-body">
                              <div className="recipe-card-title">
                                <h2>{r.name}</h2>
                                <ArrowUpRight size={17} />
                              </div>
                              <div className="recipe-card-type"><RecipeTypeBadge recipe={r} />
                                {r.compound === true && <small>Used in {componentUsage.get(r.id)?.length || 0} {(componentUsage.get(r.id)?.length || 0) === 1 ? 'recipe' : 'recipes'}</small>}
                              </div>
                              <div className="recipe-meta">
                                <span>
                                  <CookingPot size={14} />
                                  {r.yield} {r.yieldUnit}
                                </span>
                                <span>
                                  <Clock3 size={14} />
                                  {r.laborMinutes} min
                                </span>
                              </div>
                              <div className="recipe-cost">
                                <span>
                                  <small>TOTAL BATCH COST</small>
                                  <strong>
                                    {warning
                                      ? warning.startsWith('Cost incomplete')
                                        ? warning
                                        : 'Review units'
                                      : money(cost)}
                                  </strong>
                                </span>
                                <span>
                                  <small>
                                    PER{' '}
                                    {r.yieldUnit === 'loaves'
                                      ? 'LOAF'
                                      : r.yieldUnit.toUpperCase()}
                                  </small>
                                  <strong>
                                    {warning ? '—' : money(cost / r.yield)}
                                  </strong>
                                </span>
                              </div>
                            </div>
                            </button>
                            <ItemRecordActions table="recipes" item={r} view={() => open('recipe-detail', r)} edit={() => open('recipe', r)} />
                          </article>
                        )
                      })}
                    </div>
                  )}
                  </WorkspaceTabs>
                </div>
              )}
              {page === 'Products & Pricing' && (
                <div
                  className={
                    sub === 'All Products' ? 'catalog-page' : undefined
                  }
                >
                  {sub === 'Categories' ? (
                    <ProductCategoryManager
                      canManage={ready && ['Owner', 'Manager'].includes(role)}
                      onConfig={(patch) =>
                        setState((w) => ({
                          ...w,
                          settings: w.settings.map((s, i) =>
                            i === 0 ? { ...s, ...patch } : s,
                          ),
                        }))
                      }
                    />
                  ) : sub === 'All Products' ? (
                    <>
                      <ProductSummaries products={products} />
                      <div className="catalog-toolbar products-toolbar">
                        <CatalogViewToggle
                          label="Products display"
                          view={productsView}
                          onView={setProductsView}
                        />
                        <div
                          className="inventory-tool-actions inventory-primary-actions"
                          role="group"
                          aria-label="Product actions"
                        >

                          {['Owner', 'Manager'].includes(role) && (
                            <DropdownMenu>
                              <ActionTip label="Create product">
                                <DropdownMenuTrigger asChild>
                                  <button
                                    className="btn secondary catalog-primary responsive-action"
                                    aria-label="Create product"
                                  >
                                    <Plus size={21} /><span className="responsive-action-label">Create product</span>
                                  </button>
                                </DropdownMenuTrigger>
                              </ActionTip>
                              <DropdownMenuContent
                                align="end"
                                className="workspace-menu"
                              >
                                <DropdownMenuItem onSelect={() => open('kit')}>
                                  <Gift size={16} />
                                  Create basket
                                </DropdownMenuItem>
                                <DropdownMenuItem onSelect={() => open('mixed-pack')}>
                                  <CookingPot size={16} />
                                  Multiple products / flavors in one package
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onSelect={() => open('product')}
                                >
                                  <CookingPot size={16} />
                                  Create food product
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onSelect={() => open('trade-product')}
                                >
                                  <Scissors size={16} />
                                  Create handmade product
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onSelect={() => open('trade-product-resale')}
                                >
                                  <Store size={16} />
                                  Create resale product
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </div>
                        <CatalogSearch label="Search products"
                            placeholder="Find a product…"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                        <SectionCategoryTools
                          compact
                          filterScopes={[
                            'food-products',
                            'handmade-products',
                            'resale-products',
                            'kits',
                          ]}
                          workspace={state}
                          scope="food-products"
                          canManage={
                            ready && ['Owner', 'Manager'].includes(role)
                          }
                          onSettings={categorySettings}
                          value={productCategoryFilter}
                          onFilter={setProductCategoryFilter}
                        />
                        <ProductSortControl value={productSort} onChange={setProductSort} />
                          <CatalogAction
                            label="Export products"
                            onClick={exportCatalogProducts}
                          >
                            <Download size={21} />
                          </CatalogAction>

                        <Badge>{visibleProducts.length === products.length ? `${products.length} products` : `${visibleProducts.length} of ${products.length} products`}</Badge>
                      </div>
                      <ProductCards
                        view={productsView}
                        products={visibleProducts}
                        workspace={state}
                        open={open}
                      />
                    </>
                  ) : (
                    <>
                      <div className="info-banner">
                        <Tag size={20} />
                        <div>
                          <strong>A price that works as hard as you do.</strong>
                          <p>
                            Recipe + packaging + labor + overhead = your real
                            cost. Sales tax stays separate.
                          </p>
                        </div>
                      </div>
                      <div className="toolbar catalog-toolbar">
                        <CatalogSearch label="Search products"
                            placeholder="Find a product…"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                        <PageActions>
                          {' '}
                          <Btn secondary onClick={exportCatalogProducts}>
                            <Download size={16} />
                            Export products
                          </Btn>
                        </PageActions>
                      </div>
                      <PageActions>
                        {' '}
                        {sub !== 'Baskets' &&
                          ['Owner', 'Manager'].includes(role) && (
                            <div className="toolbar">
                              <button
                                className="btn secondary"
                                onClick={() => open('kit')}
                              >
                                Create basket
                              </button>
                              <button className="btn secondary" onClick={() => open('mixed-pack')}>
                                Create mixed pack
                              </button>
                              <button
                                className="btn secondary"
                                onClick={() => open('product')}
                              >
                                Create food product
                              </button>
                              <button
                                className="btn secondary"
                                onClick={() => open('trade-product')}
                              >
                                Create handmade product
                              </button>
                              <button
                                className="btn secondary"
                                onClick={() => open('trade-product-resale')}
                              >
                                Create resale product
                              </button>
                            </div>
                          )}
                      </PageActions>
                      <SectionCategoryTools
                        workspace={state}
                        scope={
                          sub === 'Handmade'
                            ? 'handmade-products'
                            : sub === 'Resale'
                              ? 'resale-products'
                              : sub === 'Baskets'
                                ? 'kits'
                                : 'food-products'
                        }
                        canManage={ready && ['Owner', 'Manager'].includes(role)}
                        onSettings={categorySettings}
                        value={productCategoryFilter}
                        onFilter={setProductCategoryFilter}
                      />
                      <ProductCards
                        products={filtered(products)
                          .filter(
                            (p) =>
                              productCategoryFilter === 'all' ||
                              (productCategoryFilter === 'uncategorized'
                                ? !p.productCategoryId
                                : p.productCategoryId ===
                                  productCategoryFilter),
                          )
                          .filter((p) =>
                            sub === 'Baskets'
                              ? workflowOf(p) === 'kit' && !isMixedPack(p)
                              : !['Food', 'Handmade', 'Resale'].includes(sub) ||
                                workflowOf(p) === sub.toLowerCase() || (sub === 'Food' && isMixedPack(p)),
                          )}
                        workspace={state}
                        open={open}
                      />
                    </>
                  )}
                </div>
              )}
              {page === 'Resale' && <ResaleWorkspace workspace={state} role={role} tab={route.tab} open={open} onSettings={categorySettings} />}
              {page === 'Handmade' && (
                <HandmadeWorkspace
                  workspace={state}
                  role={role}
                  mutate={mutate}
                  open={open}
                  tab={route.tab}
                  onDirtyChange={(dirty) => {
                    workflowDirty.current = dirty
                  }}
                  onWorkspace={setState}
                />
              )}
              {page === 'Production' && (
                <>
                  {sub === 'Grocery & Prep' ? (
                    <GroceryPrepList state={state} ready={ready} role={role} />
                  ) : sub === 'Waste / adjustments' ? (
                    <>
                      <div className="info-banner">
                        <Leaf size={20} />
                        <div>
                          <strong>Small changes, clearly recorded.</strong>
                          <p>
                            Record spoilage, waste, and corrections with a
                            reason for your ledger.
                          </p>
                        </div>
                        <Btn secondary onClick={() => open('adjust-picker')}>
                          Record adjustment
                        </Btn>
                      </div>
                      <DataTable
                        rows={state.ledger
                          .filter((l) =>
                            ['waste', 'spoilage', 'adjustment'].includes(
                              l.type,
                            ),
                          )
                          .map(inventoryMovementView)}
                        columns={[
                          ['name', 'Item'],
                          ['quantity', 'Change'],
                          ['unit', 'Unit'],
                          ['reason', 'Reason'],
                          ['date', 'Date'],
                        ]}
                      />
                    </>
                  ) : (
                    <>
                      <div className="button-row" aria-label="Production view">
                        <button className="btn secondary" aria-pressed={!productionPlanner} onClick={() => setProductionPlanner(false)}>Board</button>
                        <button className="btn secondary" aria-pressed={productionPlanner} onClick={() => setProductionPlanner(true)}>Planner</button>
                      </div>
                      {productionPlanner ? planner : (
                      <ProductionKanban
                        state={state}
                        busy={busy}
                        canPlan={ready && ['Owner', 'Manager'].includes(role)}
                        canComplete={ready && ['Owner', 'Manager', 'Production Staff'].includes(role)}
                        mutate={mutate}
                        openMarketEditor={eventId => {
                          open('batch')
                          setDraft(previous => ({ ...previous, initialPlanType: 'market', initialEventId: eventId }))
                        }}
                        openRecord={(kind, item) => open(kind, item, false, false, false, true)}
                        addToShoppingList={async (runId, items) => {
                          const response = await fetch('/api/workspace?groceryList=1', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'runShortages', runId, items }) })
                          const result = await response.json()
                          if (!response.ok) throw new Error(result.error || 'Could not update the shopping list.')
                        }}
                        printLabels={(items) => {
                          const first = state.products.find((p) => p.id === items[0]?.productId)
                          if (!first) return
                          setPreviewLabelId('')
                          setPreviewQueue({ items, index: 0 })
                          setPreviewProduct(first)
                        }}
                        more={[
                          { label: 'Plan with the full form', action: () => open('batch') },
                          { label: 'Plan compound prep', action: () => open('prep-batch') },
                          { label: 'Grocery & Prep lists', action: () => go('Production', 'Grocery & Prep') },
                          { label: 'Record waste or adjustment', action: () => open('adjust-picker') },
                        ]}
                      />
                      )}
                      <details hidden={productionPlanner} className="production-board-more"><summary>All runs (classic board)</summary>
                      <ProductionBoard state={state} busy={busy}
                        mutate={mutate}
                        reconcile={open}
                        resolve={(run) => { open('production', run, false, false, false, true); setDraft((value) => ({ ...value, productionShortages: true })) }}
                        plan={(eventId) => { open('batch'); if (eventId) setDraft((previous) => ({ ...previous, initialEventId: eventId })) }}
                        planComponent={(product) => open('batch', product)}
                        canStart={ready && ['Owner', 'Manager'].includes(role)}
                        canComplete={ready && ['Owner', 'Manager', 'Production Staff'].includes(role)}
                        open={(run, destination) => open(run.productionVersion || run.status === 'completed' ? 'batch-detail' : ['scheduled', 'planned'].includes(run.status) ? 'production' : 'complete', run, false, false, destination === 'Completed', true)} />
                      </details>
                      <details hidden={productionPlanner} className="production-board-more"><summary>Batch history and compound prep</summary><div className="production-layout">
                        <section className="panel">
                          <div className="panel-heading">
                            <div>
                              <h2>
                                {sub === 'Batch runs'
                                  ? 'Your batch history'
                                  : 'On the kitchen calendar'}
                              </h2>
                              <p>Plan thoughtfully. Bake confidently.</p>
                            </div>
                            <Btn
                              secondary
                              small
                              onClick={() => open('prep-batch')}
                            >
                              Plan compound prep
                            </Btn>
                          </div>
                          {batches
                            .filter(
                              (b) =>
                                state.recipes.find((r) => r.id === b.recipeId)
                                  ?.workflow !== 'handmade',
                            )
                            .filter((b) =>
                              sub === 'Batch runs'
                                ? true
                                : !['completed', 'canceled'].includes(b.status),
                            )
                            .map((b) => (
                              <div className="batch-row" key={b.id}>
                                <div className="batch-date">
                                  <small>
                                    {new Date(
                                      b.date + 'T12:00:00',
                                    ).toLocaleDateString('en-US', {
                                      month: 'short',
                                    })}
                                  </small>
                                  <strong>{b.date.slice(-2)}</strong>
                                </div>
                                <div className="batch-info">
                                  <h3>{b.name}</h3>
                                  <p>
                                    {b.productionVersion
                                      ? `${b.lines?.length ? `${b.lines.length} products · ` : ''}${b.actualYield || b.quantity} selling packages / finished units`
                                      : `${b.count} batches · ${b.actualYield || b.yield}`}{' '}
                                    {!b.productionVersion &&
                                      recipes.find((r) => r.id === b.recipeId)
                                        ?.yieldUnit}
                                  </p>
                                  <small>
                                    {b.note ||
                                      (b.historicalCost &&
                                        `Historical cost locked: ${money(b.historicalCost)}`)}
                                  </small>
                                </div>
                                <Badge
                                  tone={
                                    b.status === 'in_progress'
                                      ? 'amber'
                                      : 'green'
                                  }
                                >
                                  {b.productionVersion &&
                                  b.status === 'completed'
                                    ? 'Finalized'
                                    : b.productionVersion &&
                                        b.status === 'scheduled'
                                      ? 'In progress'
                                      : b.status.replaceAll('_', ' ')}
                                </Badge>
                                <Btn
                                  secondary
                                  small
                                  onClick={() =>
                                    open(
                                      ['completed', 'canceled'].includes(
                                        b.status,
                                      )
                                        ? 'batch-detail'
                                        : 'complete',
                                      b,
                                    )
                                  }
                                >
                                  {['completed', 'canceled'].includes(b.status)
                                    ? 'View run'
                                    : b.productionVersion
                                      ? b.status === 'draft'
                                        ? 'Review draft'
                                        : b.kind === 'assembly'
                                          ? 'Assemble'
                                          : 'Produce'
                                      : 'Complete batch'}
                                  <ChevronRight size={14} />
                                </Btn>
                              </div>
                            ))}
                        </section>
                        <section className="panel shortage-panel">
                          <div className="panel-heading">
                            <div>
                              <h2>Before you start</h2>
                              <p>Stock check for upcoming batches</p>
                            </div>
                            <Package size={19} />
                          </div>
                          {batches
                            .filter(
                              (b) =>
                                b.productionVersion && b.status === 'scheduled',
                            )
                            .map((b) => (
                              <div className="shortage-row" key={b.id}>
                                <span>
                                  <strong>{b.name}</strong>
                                  <small>
                                    {b.quantity} selling packages · requirements
                                    pinned
                                  </small>
                                </span>
                                <Btn
                                  small
                                  secondary
                                  onClick={() => open('production', b)}
                                >
                                  Review stock
                                </Btn>
                              </div>
                            ))}
                          {(() => {
                            const requirements = new Map<string, number>()
                            for (const b of batches.filter(
                              (b) =>
                                !b.productionVersion &&
                                !['completed', 'canceled'].includes(b.status),
                            )) {
                              const r = recipes.find((r) => r.id === b.recipeId)
                              for (const l of r?.lines || []) {
                                const i = ingredients.find(
                                  (i) => i.id === l.ingredientId,
                                )!
                                try {
                                  requirements.set(
                                    i.id,
                                    (requirements.get(i.id) || 0) +
                                      convert(
                                        l.quantity * b.count,
                                        l.unit,
                                        i.unit,
                                        i.conversions,
                                      ),
                                  )
                                } catch {}
                              }
                            }
                            return [...requirements].map(([id, q]) => {
                              const i = ingredients.find((i) => i.id === id)!
                              const short = q > i.quantity
                              return (
                                <div className="shortage-row" key={id}>
                                  <span>
                                    <strong>{i.name}</strong>
                                    <small>
                                      Need {q.toFixed(2)} {i.unit} · Have{' '}
                                      {inventoryQuantity(i.quantity)}
                                    </small>
                                  </span>
                                  {short ? (
                                    <Badge tone="amber">
                                      Short {inventoryQuantity(q - i.quantity)}
                                    </Badge>
                                  ) : (
                                    <CircleCheck
                                      size={18}
                                      className="positive"
                                    />
                                  )}
                                </div>
                              )
                            })
                          })()}
                          <Btn
                            secondary
                            onClick={() => {
                              go('Pantry')
                              setFilter('Low stock')
                            }}
                          >
                            View pantry <ArrowRight size={15} />
                          </Btn>
                        </section>
                      </div></details>
                    </>
                  )}
                </>
              )}
              {page === 'Labels' && sub === 'Assortments' && (
                <AssortmentLabels
                  key={`${assortmentContext?.productId || ''}:${assortmentContext?.batchId || ''}`}
                  context={assortmentContext}
                  workspace={state}
                  canManage={ready && ['Owner', 'Manager'].includes(role)}
                  save={(data) => mutate('assortmentLabel', 'label_print_jobs', data)}
                  onReviewAllergens={mutate}
                />
              )}
              {page === 'Labels' && sub !== 'Assortments' && (
                <LabelStudio
                  onOpenSource={open}
                  onReviewProductIngredients={openIngredientReview}
                  onReviewAllergens={mutate}
                  initialProductId={labelProduct}
                  initialLabelId={labelDesign}
                  initialCreateRequest={labelCreateRequest}
                  onCreateRequestHandled={() => setLabelCreateRequest(0)}
                  initialSection={sub}
                  initialAssortmentRunId={assortmentRunId}
                  onSectionChange={(section) => go('Labels', section)}
                  onDirtyChange={(dirty) => {
                    labelUnsaved.current = dirty
                  }}
                  workspace={state}
                  onWorkspace={setState}
                  ready={ready}
                  role={role}
                />
              )}
              {route.section === 'Finance' && ['Owner', 'Manager', 'Read-only Accountant'].includes(role) && <LeftoversReport state={state} />}
              {['Finance', 'Purchasing'].includes(route.section) && (
                <FinanceWorkspace
                  workspace={state}
                  onWorkspace={(workspace) => {
                    setState(workspace)
                    setReceiptRevision((n) => n + 1)
                  }}
                  section="Upload receipt"
                  ready={ready}
                  role={role}
                  initialEntry={financeReceiptEntry}
                  onEntryOpened={() => setFinanceReceiptEntry('')}
                  onCreatePantryItem={(kind) => open(kind)}
                />
              )}
              {['Finance', 'Purchasing'].includes(route.section) && (
                <LinkedPurchaseRecords
                  workspace={state}
                  role={role}
                  onReceipt={(id) => setFinanceReceiptEntry('receipt:' + id)}
                />
              )}
              <PageActions>
                {' '}
                {route.section === 'Purchasing' &&
                  ['Owner', 'Manager'].includes(role) && (
                    <div className="book-actions button-row">
                      <Btn
                        disabled={!ready}
                        onClick={() => setFinanceReceiptEntry('receiptUpload')}
                      >
                        Upload receipt
                      </Btn>
                      <Btn
                        secondary
                        disabled={!ready}
                        onClick={() => setFinanceReceiptEntry('purchaseManual')}
                      >
                        Record purchase
                      </Btn>
                    </div>
                  )}
              </PageActions>
              {page === 'Finances' && (
                <>
                  {[
                    'Overview',
                    'Register',
                    'Accounts',
                    'Bills',
                    'Invoices',
                    'Mileage',
                    'Bookkeeping reports',
                    'Settings / Categories',
                  ].includes(sub) ? (
                    <Checkbook
                      key={sub}
                      initialTab={
                        sub === 'Bookkeeping reports' ? 'Reports' : sub
                      }
                      workspace={state}
                      onWorkspace={setState}
                      ready={ready}
                      role={role}
                      onSectionChange={(section) => go('Finances', section)}
                      onReceipts={() => go('Finances', 'Receipt inbox')}
                      onViewReceipt={(id) =>
                        setFinanceReceiptEntry('receipt:' + id)
                      }
                      onUploadReceipt={() =>
                        setFinanceReceiptEntry('receiptUpload')
                      }
                      onRecordTransaction={() =>
                        setFinanceReceiptEntry('transaction')
                      }
                      receiptRevision={receiptRevision}
                      onLegacySale={() => {
                        setFinanceEntry('sale')
                        go('Finances', 'Advanced')
                      }}
                    />
                  ) : [
                      'Receipt inbox',
                      'Money activity',
                      'Consignment',
                    ].includes(sub) ? (
                    <>
                      <FinanceWorkspace
                        workspace={state}
                        onWorkspace={(workspace) => {
                          setState(workspace)
                          setError('')
                        }}
                        section={sub}
                        onNavigate={(section) =>
                          section === 'Reports'
                            ? go('Reports')
                            : go('Finances', section)
                        }
                        ready={ready}
                        loadError={error}
                        role={role}
                        initialEntry={financeEntry}
                        onEntryOpened={() => setFinanceEntry('')}
                        onCreatePantryItem={(kind) => open(kind)}
                      />
                      {sub === 'Receipt inbox' && (
                        <PurchaseStockReceipts
                          correctDate={(data) =>
                            mutate('receivedDateCorrection', 'ledger', data)
                          }
                          workspace={state}
                          role={role}
                          open={open}
                        />
                      )}
                    </>
                  ) : sub === 'Sales' || sub === 'Expenses' ? (
                    <>
                      <div className="toolbar">
                        <h2>
                          {sub === 'Sales'
                            ? 'Every sale, accounted for.'
                            : 'The cost of doing good business.'}
                        </h2>
                        <div className="button-row">
                          <Btn
                            secondary
                            onClick={() => exportData(sub.toLowerCase())}
                          >
                            <Download size={16} />
                            Export
                          </Btn>
                          <Btn
                            onClick={() =>
                              open(sub === 'Sales' ? 'sale' : 'expense')
                            }
                          >
                            <Plus size={16} />
                            Record {sub === 'Sales' ? 'sale' : 'expense'}
                          </Btn>
                        </div>
                      </div>
                      {sub === 'Sales' && <SquareSalesImport workspace={state} onWorkspace={setState} ready={ready} role={role} demo={demo} />}
                      {state.sales.some(s => s.externalSource === 'square') && <p className="warning-text">Square imports are reporting only. Historical imported costs are unavailable; profit totals exclude those costs and are incomplete. Unmatched sales remain included in revenue. Tips and service charges are separate from product revenue.</p>}
                      <DataTable
                        rows={state[sub.toLowerCase()]}
                        columns={
                          sub === 'Sales'
                            ? [
                                ['name', 'Description'],
                                ['date', 'Date'],
                                ['channel', 'Channel'],
                                ['amount', 'Net sales'],
                                ['tax', 'Tax collected'],
                                ['fees', 'Fees'],
                              ]
                            : [
                                ['name', 'Expense'],
                                ['date', 'Date'],
                                ['category', 'Category'],
                                ['amount', 'Amount'],
                                ['inventory', 'Inventory purchase'],
                              ]
                        }
                        onRow={(i) =>
                          open(sub === 'Sales' ? 'sale-detail' : 'expense', i)
                        }
                      />
                    </>
                  ) : sub === 'Tax center' ? (
                    <TaxCenter
                      workspace={state}
                      configure={() => go('Settings', 'Taxes')}
                      exportData={exportData}
                    />
                  ) : sub === 'Integrations' ? (
                    <section className="panel settings-panel">
                      <h2>Sales exports</h2>
                      <p>
                        Export your recorded manual sales for reconciliation.
                      </p>
                      <Btn secondary onClick={() => exportData('sales')}>
                        <Download size={16} />
                        Export manual sales
                      </Btn>
                    </section>
                  ) : sub === 'Chart of accounts' ? (
                    <>
                      <div className="toolbar">
                        <h2>Your accounting foundation</h2>
                        <Btn onClick={() => open('journal')}>
                          <Plus size={16} />
                          Post balanced entry
                        </Btn>
                      </div>
                      <DataTable
                        rows={[
                          { id: '1000', name: 'Cash', type: 'Asset' },
                          { id: '1200', name: 'Inventory', type: 'Asset' },
                          {
                            id: '2100',
                            name: 'Sales tax payable',
                            type: 'Liability',
                          },
                          { id: '3000', name: 'Owner equity', type: 'Equity' },
                          { id: '4000', name: 'Product sales', type: 'Income' },
                          {
                            id: '5000',
                            name: 'Cost of goods sold',
                            type: 'Cost of goods sold',
                          },
                          {
                            id: '6000',
                            name: 'Operating expenses',
                            type: 'Expense',
                          },
                        ]}
                        columns={[
                          ['id', 'Account'],
                          ['name', 'Name'],
                          ['type', 'Type'],
                        ]}
                      />
                      <h2 className="spaced-title">Posted journal entries</h2>
                      <DataTable
                        rows={state.journals || []}
                        columns={[
                          ['name', 'Memo'],
                          ['date', 'Date'],
                          ['status', 'Status'],
                        ]}
                      />
                    </>
                  ) : (
                    <>
                      {state.sales.some(s => s.externalSource === 'square') && <p className="warning-text">Imported Square sales have no historical cost snapshots. COGS and profit figures exclude those costs and are incomplete; do not interpret them as confirmed profit.</p>}
                      <PageOverview>
                        <section className="stat-grid">
                          <Stat
                            title="Sales · excluding tax"
                            value={money(totalSales)}
                            icon={<Wallet size={18} />}
                            foot="All recorded October sales"
                            trend="Revenue"
                          />
                          <Stat
                            title={state.sales.some(s=>s.externalSource==='square') ? 'COGS · imported costs unavailable' : 'Estimated COGS'}
                            value={money(cogs)}
                            icon={<CookingPot size={18} />}
                            foot="Historical when available"
                            trend="Cost of sales"
                          />
                          <Stat
                            title="Operating expenses"
                            value={money(operating + fees + consignmentFees)}
                            icon={<Receipt size={18} />}
                            foot="Excludes inventory purchases"
                            trend="Expenses"
                          />
                          <Stat
                            title={state.sales.some(s=>s.externalSource==='square') ? 'Net profit · incomplete imported costs' : 'Estimated net profit'}
                            value={money(netProfit)}
                            icon={<TrendingUp size={18} />}
                            foot={`${(totalSales + commissionIncome > 0 ? (netProfit / (totalSales + commissionIncome)) * 100 : 0).toFixed(1)}% net margin`}
                            trend="After expenses"
                          />
                        </section>
                      </PageOverview>
                      <div className="finance-grid">
                        <section className="panel">
                          <div className="panel-heading">
                            <div>
                              <h2>
                                {sub === 'Cash flow'
                                  ? 'Cash-flow summary'
                                  : 'Profit & loss'}
                              </h2>
                              <p>October 1–31, 2026 · USD · estimated</p>
                            </div>
                            <Btn
                              secondary
                              small
                              onClick={() =>
                                exportData(
                                  sub === 'Cash flow'
                                    ? 'cash-flow'
                                    : 'profit-and-loss',
                                  reportRows(
                                    sub === 'Cash flow'
                                      ? 'Cash-flow summary'
                                      : 'Profit & loss',
                                    state,
                                  ),
                                )
                              }
                            >
                              <Download size={14} />
                              Export
                            </Btn>
                          </div>
                          {(sub === 'Cash flow'
                            ? [
                                ['Sales receipts', totalSales],
                                [
                                  'Sales tax held',
                                  state.sales.reduce(
                                    (s, i) => s + (i.tax || 0),
                                    0,
                                  ),
                                ],
                                [
                                  'Cash paid for purchases & expenses',
                                  -totalExpense,
                                ],
                                ['Payment processing fees', -fees],
                                [
                                  'Net cash movement',
                                  totalSales +
                                    state.sales.reduce(
                                      (s, i) => s + (i.tax || 0),
                                      0,
                                    ) -
                                    totalExpense -
                                    fees,
                                ],
                              ]
                            : [
                                ['Net product sales', totalSales],
                                [
                                  'Consignment commission income',
                                  commissionIncome,
                                ],
                                ['Cost of goods sold', -cogs],
                                [
                                  'Gross profit',
                                  grossProfit + commissionIncome,
                                ],
                                ['Operating expenses', -operating],
                                [
                                  'Payment processing fees',
                                  -fees - consignmentFees,
                                ],
                                ['Estimated net profit', netProfit],
                              ]
                          ).map(([label, value], index) => (
                            <div
                              className={`financial-line ${index === 2 || index === 5 ? 'total' : ''}`}
                              key={String(label)}
                            >
                              <span>{label}</span>
                              <strong>{money(Number(value))}</strong>
                            </div>
                          ))}
                          <p className="panel-note">
                            Estimates combine saved sales costs and current
                            costs where historical sales snapshots are
                            unavailable. Inventory purchases are tracked
                            separately from operating expenses.
                          </p>
                        </section>
                        <section className="panel">
                          <div className="panel-heading">
                            <div>
                              <h2>Where your sales happen</h2>
                              <p>Revenue by sales channel</p>
                            </div>
                          </div>
                          {[
                            'Farmers market',
                            'Pre-order',
                            'Wholesale',
                            'Custom order',
                          ].map((channel, index) => {
                            const amount = state.sales
                              .filter((s) => s.channel === channel)
                              .reduce((s, i) => s + i.amount, 0)
                            return (
                              <div className="channel-row" key={channel}>
                                <div>
                                  <span>{channel}</span>
                                  <strong>{money(amount)}</strong>
                                </div>
                                <span className={`channel-bar bar-${index}`}>
                                  <i
                                    style={{
                                      width: `${(amount / totalSales) * 100}%`,
                                    }}
                                  />
                                </span>
                              </div>
                            )
                          })}
                          <div className="panel-note">
                            Sales tax collected{' '}
                            <strong>
                              {money(
                                state.sales.reduce(
                                  (s, i) => s + (i.tax || 0),
                                  0,
                                ),
                              )}
                            </strong>
                            <p>
                              Tracked as a liability, separate from revenue.
                            </p>
                          </div>
                        </section>
                      </div>
                      <p className="table-note">
                        Cottage Pantry supports recordkeeping. It does not
                        replace a licensed CPA or tax professional.
                      </p>
                    </>
                  )}
                </>
              )}
              {page === 'Reports' && (
                <>
                  <div className="info-banner">
                    <ChartNoAxesCombined size={22} />
                    <div>
                      <strong>A clear view of what’s working.</strong>
                      <p>
                        Explore your operational and financial records. Export
                        CSV files for a closer look.
                      </p>
                    </div>
                  </div>
                  <div className="report-grid">
                    {[
                      {
                        name: 'Profit & loss',
                        desc: 'Revenue, costs, and estimated bottom line.',
                        table: 'sales',
                        section: 'Profit & loss',
                      },
                      {
                        name: 'Cash-flow summary',
                        desc: 'Cash coming in and going out.',
                        table: 'expenses',
                        section: 'Cash flow',
                      },
                      {
                        name: 'Sales by product',
                        desc: 'See which products earn their shelf space.',
                        table: 'sales',
                      },
                      {
                        name: 'Sales by channel',
                        desc: 'Markets, pre-orders, and wholesale.',
                        table: 'sales',
                      },
                      {
                        name: 'Sales tax collected',
                        desc: 'Tax held separately from revenue.',
                        table: 'sales',
                        section: 'Tax center',
                      },
                      {
                        name: 'Expense categories',
                        desc: 'Where your business dollars go.',
                        table: 'expenses',
                      },
                      {
                        name: 'Inventory valuation',
                        desc: 'On-hand quantities at current unit costs.',
                        table: 'ingredients',
                      },
                      {
                        name: 'Product profitability',
                        desc: 'Recipe cost, retail price, and margin.',
                        table: 'products',
                      },
                      {
                        name: 'Batch cost variance',
                        desc: 'Planned production and locked actual costs.',
                        table: 'batches',
                      },
                      {
                        name: 'Low stock & reorders',
                        desc: 'Your pantry’s next shopping list.',
                        table: 'ingredients',
                      },
                      {
                        name: 'Waste & spoilage',
                        desc: 'Track waste and stock adjustments.',
                        table: 'ledger',
                      },
                      {
                        name: 'Ingredient purchase history',
                        desc: 'Purchase receipts and historical costs.',
                        table: 'ledger',
                      },
                    ].map((r) => (
                      <section key={r.name} className="panel report-card">
                        <ChartNoAxesCombined size={23} />
                        <h2>{r.name}</h2>
                        <p>{r.desc}</p>
                        <div>
                          <button
                            className="text-button"
                            onClick={() =>
                              r.section
                                ? go('Finances', r.section)
                                : open('report', { id: r.table, name: r.name })
                            }
                          >
                            View report <ArrowRight size={14} />
                          </button>
                          <button
                            className="icon-button"
                            aria-label={'Export ' + r.name}
                            onClick={() =>
                              exportData(r.name, reportRows(r.name, state))
                            }
                          >
                            <Download size={17} />
                          </button>
                        </div>
                      </section>
                    ))}
                  </div>
                </>
              )}
              {page === 'Baking Converter' && <BakingConverter ready={ready} canSave={ready && ['Owner', 'Manager'].includes(role)} ingredients={state.ingredients || []} />}
              {page === 'Settings' && (
                <SettingsWorkspace
                  onWorkspace={setState}
                  assistantIntegration={ready && !demo && (
                    <RemoteAssistantConnection
                      requestId={parseWorkspaceHash(typeof window === 'undefined' ? '' : window.location.hash).query.get('assistant') || ''}
                      scope={state.settings[0]?.labelEditorScope || ''}
                      onWorkspace={setState}
                    />
                  )}
                  squareIntegration={<SquareIntegration allowed={ready && role === 'Owner' && !demo} onWorkspace={setState} />}
                  openTaxReports={() => go('Finances', 'Tax center')}
                  isOwner={ready && role === 'Owner'}
                  workspace={state}
                  section={sub}
                  go={(section) => go('Settings', section)}
                  open={open}
                  appearance={appearance}
                  preview={(next) => {
                    setAppearancePreview(next)
                    cacheAppearance(next)
                    setStartupAppearance(next)
                    if (ready && ['Owner', 'Manager'].includes(role))
                      void persistAppearance(next)
                  }}
                  busy={busy}
                  canSave={ready && ['Owner', 'Manager'].includes(role)}
                  saveAppearance={async () => {
                    if (await persistAppearance(appearance))
                      setAppearancePreview(null)
                  }}
                  saveBusiness={(item) => mutate('save', 'settings', item)}
                  priceTaxRequest={(action, data) => mutate(action, 'settings', data)}
                  onCategoryConfig={(patch) =>
                    setState((w) => ({
                      ...w,
                      settings: w.settings.map((s, i) =>
                        i === 0 ? { ...s, ...patch } : s,
                      ),
                    }))
                  }
                  exportData={(type, template) => {
                    if (template) {
                      const fields: Record<string, string[]> = {
                        ingredients: [
                          'name',
                          'usedAs',
                          'category',
                          'purchaseQuantity',
                          'purchaseUnit',
                          'packagePrice',
                          'unit',
                          'threshold',
                          'vendor',
                        ],
                        recipes: [
                          'name',
                          'category',
                          'yield',
                          'yieldUnit',
                          'laborMinutes',
                          'laborRate',
                          'overhead',
                          'lines',
                        ],
                        products: [
                          'name',
                          'recipeId',
                          'unitsPerPackage',
                          'price',
                          'wholesale',
                          'targetMargin',
                          'packagingLines',
                        ],
                        sales: [
                          'name',
                          'date',
                          'productId',
                          'quantity',
                          'unitPrice',
                          'fees',
                        ],
                        expenses: [
                          'name',
                          'date',
                          'category',
                          'amount',
                          'vendor',
                        ],
                      }
                      exportData(type + '-template', [
                        Object.fromEntries(
                          (fields[type] || ['name']).map((key) => [key, '']),
                        ) as Item,
                      ])
                    } else exportData(type)
                  }}
                  backup={() => {
                    const url = URL.createObjectURL(
                      new Blob([JSON.stringify(state, null, 2)], {
                        type: 'application/json',
                      }),
                    )
                    const a = document.createElement('a')
                    a.href = url
                    a.download =
                      'cottage-pantry-backup-' + ovenToday(business) + '.json'
                    a.click()
                    URL.revokeObjectURL(url)
                  }}
                />
              )}
            </SectionContent>
          </SectionWorkspace>
        </ApplicationPage>
      </div>
      {page === 'Dashboard' && <footer className="dashboard-help-footer">
        <a href="/help" className="btn secondary"><CircleHelp size={18} aria-hidden="true" /> Help</a>
      </footer>}
      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        {navigation.slice(0, 4).map(({ name, icon: Icon }) => (
          <button
            key={name}
            className={activeNavigation === name ? 'active' : ''}
            aria-current={activeNavigation === name ? 'page' : undefined}
            onClick={() => go(name)}
          >
            <Icon size={22} />
            <span>{name}</span>
          </button>
        ))}
        <button onClick={() => setMobile(true)} aria-label="More navigation">
          <Menu size={22} />
          <span>More</span>
        </button>
        {page === 'Dashboard' && <button type="button" onClick={(event) => openHelp(event.currentTarget)}><CircleHelp size={22} aria-hidden="true" /><span>Help</span></button>}
      </nav>
      {modal === 'add-item' && (
        <AddItemDialog
          workspace={state}
          initialType={selected?.initialType || ''}
          initialValues={selected?.initialDraft}
          onWorkspace={setState}
          close={() => setModal(null)}
          onDirty={(dirty) => {
            workflowDirty.current = dirty
          }}
          onExisting={(item) => open('receive', item)}
          onReceive={(item) => {
            setModal(null)
            open('receive', item)
          }}
          onView={(item, table) => {
            setModal(null)
            open(
              table === 'products' ? 'product-detail' : 'ingredient-detail',
              item,
            )
          }}
          save={(table, data) => mutate('save', table, data)}
        />
      )}
      {(modal === 'fabric-detail' || inventoryDetailReturn.current?.kind === 'fabric-detail') && selected && (
        <FabricDialog key={`fabric-detail-${selected.id}`} kind="fabric-detail" item={state.ingredients.find(i => i.id === selected.id) || selected} workspace={state} role={role} mutate={mutate} onEdit={() => open('fabric-edit', selected)} onStock={kind => open(kind, selected)} onWorkspace={setState} close={() => setModal(null)} onDirty={() => {}} />
      )}
      {modal?.startsWith('fabric-') && modal !== 'fabric-detail' && selected && (
        <FabricDialog
          key={`${modal}-${selected.id}`}
          kind={modal}
          item={state.ingredients.find((i) => i.id === selected.id) || selected}
          workspace={state}
          role={role}
          mutate={mutate}
          onEdit={() => open('fabric-edit', selected)}
          onWorkspace={setState}
          close={() => setModal(null)}
          onDirty={(dirty) => {
            workflowDirty.current = dirty
          }}
        />
      )}
      {kitEditorOpen && (
        <KitEditor
          key={selected?.id || 'new'}
          kind="kit"
          mixedPack={modal === 'mixed-pack'}
          item={selected}
          workspace={state}
          role={role}
          mutate={mutate}
          onWorkspace={setState}
          close={() => {
            if (kitEditorReturn) {
              const kit = state.products.find((p) => p.id === kitEditorReturn)
              setSelected(kit || null)
              setModal(kit ? 'product-detail' : null)
              setKitEditorReturn(null)
            } else setModal(null)
          }}
          onSaved={(id) => {
            setSelected({ id, name: '', workflow: 'kit' })
            setKitEditorReturn(null)
            setModal('product-detail')
          }}
          onDirty={(dirty) => {
            workflowDirty.current = dirty
          }}
          openProduct={(p) => open('product-detail', p)}
        />
      )}
      {modal?.startsWith('trade-') && (
        <ProductWorkflowDialog
          key={`${modal}-${selected?.id || 'new'}`}
          kind={modal}
          item={selected}
          workspace={state}
          role={role}
          mutate={mutate}
          onWorkspace={setState}
          onStockAction={(kind, product) => open(kind, product)}
          close={() => setModal(null)}
          onDirty={(dirty) => {
            workflowDirty.current = dirty
          }}
        />
      )}
      {managingRecipeCategories && (
        <RecipeCategoryManager
          workspace={state}
          close={() => setManagingRecipeCategories(false)}
          onSettings={(patch) =>
            setState((w) => ({
              ...w,
              settings: w.settings.map((s, i) =>
                i === 0 ? { ...s, ...patch } : s,
              ),
            }))
          }
        />
      )}
      {modal === 'recipe-import' && (
        <RecipeImport
          workspace={state}
          canEdit={ready && ['Owner', 'Manager'].includes(role)}
          close={() => setModal(null)}
          onWorkspace={setState}
          openRecipe={(recipe) => open('recipe-detail', recipe)}
          onConversion={async (data) => {
            await mutate('conversion', 'ingredients', data)
          }}
        />
      )}
      {labelPrinting && shelfItem && (
        <ShelfLabels
          items={[ingredients.find((i) => i.id === shelfItem.id) || shelfItem]}
          profiles={business.currentShelfMediaProfiles || []}
          onSave={(profile) => mutate('shelfMedia', 'settings', { profile })}
          onClose={() => setShelfItem(null)}
        />
      )}
      {barcodeEntryOpen && (
        <BarcodeScanner
          onCode={(raw, format) => {
            change('barcode', raw)
            if (format) change('barcodeFormat', format)
            setBarcodeEntryOpen(false)
          }}
          onClose={() => setBarcodeEntryOpen(false)}
        />
      )}
      {modal === 'stock-prep' && selected && ready && ['Owner', 'Manager'].includes(role) && (
        <StockPrepPanel
          key={selected.id}
          ingredient={ingredients.find((item) => item.id === selected.id) || selected}
          workspace={state}
          canEdit
          save={(action, data) => mutate(action, 'ingredients', data)}
          onStandaloneClose={() => setModal(null)}
        />
      )}
      {(modal === 'ingredient-detail' || (inventoryDetailReturn.current?.kind === 'ingredient-detail' && ['receive', 'adjust'].includes(modal || ''))) && selected && (
        <IngredientDetail
          key={selected.id}
          initialEditing={selected.startEditing === true}
          initialReviewSection={selected.reviewSetup}
          isOwner={role === 'Owner'}
          ingredient={ingredients.find((i) => i.id === selected.id) || selected}
          workspace={state}
          canEdit={ready && ['Owner', 'Manager'].includes(role)}
          close={() => setModal(null)}
          open={open}
          save={(action, data) => mutate(action, 'ingredients', data)}
          onWorkspace={setState}
        />
      )}
      <Dialog
        open={logoutOpen}
        onOpenChange={(value) => {
          if (!value && !logoutBusy) setLogoutOpen(false)
        }}
      >
        <DialogContent className="app-dialog logout-dialog">
          <DialogTitle>{demo ? 'Leave demo workspace?' : 'Log out of Cottage Pantry?'}</DialogTitle>
          <DialogDescription>
            {demo ? 'Leaving ends access to this demo session. Your real account session stays unchanged.' : 'Sign out on this device. You can sign in again with your saved password.'}
          </DialogDescription>
          <FormErrorNotice message={logoutError} />
          <div className="button-row">
            <Btn secondary disabled={logoutBusy} onClick={() => setLogoutOpen(false)}>
              Cancel
            </Btn>
            <Btn
              disabled={logoutBusy}
              onClick={async () => {
                if (logoutBusy) return
                setLogoutBusy(true)
                setLogoutError('')
                try {
                  if (!await flushBoothSaves()) {
                    setLogoutError('Your floor plan has not reached the server. Reconnect or retry saving before logging out.')
                    setLogoutBusy(false)
                    return
                  }
                  if (demo) {
                    const response = await fetch('/api/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'exit' }) })
                    if (!response.ok) throw new Error('Unable to leave demo')
                    sessionDiagnostic('demo_exit', response.status)
                    window.location.replace('/login')
                  } else {
                    await signOutIdentity()
                    setLogoutOpen(false)
                    setLogoutBusy(false)
                  }
                } catch {
                  setLogoutError('Log out could not complete. Please retry.')
                  setLogoutBusy(false)
                }
              }}
            >
              {logoutBusy ? 'Please wait…' : demo ? 'Leave demo' : 'Log out'}
            </Btn>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog
        open={
          !!modal &&
          !kitEditorOpen &&
          modal !== 'signin' &&
          !modal.startsWith('trade-') &&
          !modal.startsWith('fabric-') &&
          !['ingredient-detail', 'stock-prep', 'recipe-import', 'add-item'].includes(
            modal,
          )
        }
        onOpenChange={(v) => {
          if (!v) {
            if (
              modal === 'production' &&
              formDirty &&
              !(draft.productionBoard && selected?.productionVersion === 2) &&
              !window.confirm(
                'Discard unsaved production changes? Save this run to continue editing later.',
              )
            )
              return
            if (modal === 'production') basketReturn.current = null
            const kit =
              modal === 'product-detail' && selected?.workflow !== 'kit'
                ? state.products.find((p) => p.id === kitContext)
                : undefined
            if (kit) {
              setSelected(kit)
              setKitContext(null)
            } else setModal(null)
          }
        }}
      >
        <DialogContent
          onCloseAutoFocus={(event) => {
            const trigger = helpTrigger.current
            if (!trigger) return
            helpTrigger.current = null
            event.preventDefault()
            trigger.focus()
          }}
          showCloseButton={modal !== 'product-detail'}
          ingredient={modal === 'ingredient'}
          presentation={modal === 'ingredient' ? 'detail' : 'modal'}
          className={`app-dialog ${['product', 'recipe'].includes(modal || '') ? 'food-product-dialog' : ''} ${['recipe', 'recipe-detail', 'product', 'product-detail', 'report', 'production', 'event-source'].includes(modal || '') ? 'wide-dialog' : ''} ${modal === 'recipe-detail' ? 'recipe-detail-shell' : modal === 'product-detail' ? 'item-detail-dialog' : modal === 'settings' ? 'business-details-dialog' : ''}`}
        >
          {modal === 'product-detail' && selected ? (
            <ItemDetailHeader name={selected.name} close>
              {selected.category ||
                (selected.workflow === 'resale'
                  ? 'Resale product'
                  : selected.workflow === 'kit'
                    ? isMixedPack(selected) ? 'Mixed pack' : 'Product basket'
                    : selected.workflow === 'handmade'
                      ? 'Handmade product'
                      : selected.unpackagedOutput ? 'Unpackaged production output' : 'Food product')}
            </ItemDetailHeader>
          ) : (
            <DialogHeader>
              {productDetailReturn &&
                ['recipe-detail', 'batch'].includes(modal || '') && (
                  <button
                    type="button"
                    className="text-button"
                    onClick={returnToProductDetails}
                  >
                    Back to product details
                  </button>
                )}
              {modal !== 'product' && <div className="eyebrow">COTTAGE PANTRY · YOUR OVEN</div>}
              <DialogTitle>
                {(
                  {
                    'event-source': 'Linked financial record',
                    ingredient: packagingDraft
                      ? 'Add packaging'
                      : 'Add ingredient',
                    receive: 'Receive inventory',
                    adjust: 'Record a stock adjustment',
                    recipe: recipes.some((r) => r.id === draft.id)
                      ? 'Edit Recipe'
                      : 'Create a recipe',
                    product: products.some((p) => p.id === draft.id)
                      ? 'Edit Product'
                      : 'Create Product',
                    production: selected?.productionVersion
                      ? selected.name
                      : 'Production run',
                    batch: 'Plan compound prep',
                    complete: 'Finish this batch',
                    sale: 'Record a sale',
                    expense: 'Record an expense',
                    vendor: 'Vendor details',
                    order: 'Purchase order',
                    settings: 'Your business details',
                    signin: 'Your account',
                    quick: 'Quick Add',
                    help: 'Help & support',
                    notifications: 'Needs attention',
                    'allergen-review': 'Allergen review',
                    workspace: 'Your oven',
                    journal: 'Post a balanced entry',
                    import: 'Bring your records along',
                    search: 'Find your way around',
                    activity: 'The latest in your kitchen',
                    'receive-picker': 'What’s arriving?',
                    'adjust-picker': 'Choose an item to adjust',
                  } as Record<string, string>
                )[modal || ''] ||
                  selected?.name ||
                  'Oven'}
              </DialogTitle>
              <DialogDescription>
                {modal === 'recipe-detail'
                  ? selected?.description ||
                    'Recipe details, costing and linked products.'
                  : ['receive', 'ingredient'].includes(modal || '')
                    ? `${modal === 'ingredient' && packagingDraft ? 'Packaging details. ' : ''}Tell us how you bought it. We’ll take care of the unit math.`
                    : modal === 'signin'
                      ? 'Manage your existing oven session.'
                      : modal === 'production'
                        ? 'Plan work, record actual output, and review inventory before posting.'
                      : 'Everything you need to keep your business in good order.'}
              </DialogDescription>
            </DialogHeader>
          )}
          {[
            'ingredient',
            'receive',
            'adjust',
            'recipe',
            'product',
            'batch',
            'complete',
            'sale',
            'expense',
            'vendor',
            'order',
            'settings',
            'signin',
            'journal',
            'import',
          ].includes(modal || '') ? (
            <SubmissionForm
              onSubmit={submit}
              onChangeCapture={() => setFormDirty(true)}
              onInvalidCapture={(e) => {
                // Fields on inactive product tabs are still validated: open
                // the tab that holds the first invalid field and show it.
                if (modal === 'settings') {
                  let parent = (e.target as HTMLElement).parentElement
                  while (parent && parent !== e.currentTarget) {
                    if (parent instanceof HTMLDetailsElement) parent.open = true
                    parent = parent.parentElement
                  }
                  return
                }
                if (modal !== 'product') return
                const target = e.target as HTMLInputElement
                const first = Array.from(e.currentTarget.elements).find(
                  (el) =>
                    'validity' in el &&
                    !(el as HTMLInputElement).validity.valid,
                )
                if (first !== target) return
                const tab = target
                  .closest('[data-product-tab]')
                  ?.getAttribute('data-product-tab')
                if (!tab || tab === productTab) return
                e.preventDefault()
                setProductTab(tab)
                requestAnimationFrame(() => target.focus())
              }}
              noValidate={modal === 'ingredient'}
              className={`editor-form editor-${modal}`}
            >
              <ProductFormBody enabled={['product', 'recipe'].includes(modal || '')}>
              {modal === 'import' && (
                <>
                  <Field label="Record type">
                    {select('importTable', [
                      'ingredients',
                      'recipes',
                      'products',
                      'sales',
                      'expenses',
                    ])}
                  </Field>
                  <Field
                    label="CSV file"
                    hint="Use an exported CSV as your template. Up to 500 rows; the entire import is transactional."
                  >
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      required
                      onChange={async (e) => {
                        try {
                          const file = e.target.files?.[0]
                          if (file) {
                            if (file.size > 2000000)
                              throw new Error('Choose a CSV smaller than 2 MB.')
                            const rows = parseCsv(await file.text())
                            change('importRows', rows)
                            setFormError('')
                          }
                        } catch (error) {
                          setFormError((error as Error).message)
                        }
                      }}
                    />
                  </Field>
                  <Field label="Import / adjustment reason">
                    <input
                      required
                      value={draft.importReason || ''}
                      onChange={(e) => change('importReason', e.target.value)}
                      placeholder="e.g. Opening balances from October stock count"
                    />
                  </Field>
                  <div className="calculation-box">
                    <strong>
                      {draft.importRows?.length || 0} rows ready to import
                    </strong>
                    <p>
                      Stock differences create ledger entries. Cross-oven
                      references and unsupported units are rejected.
                    </p>
                  </div>
                  <Btn
                    secondary
                    onClick={() =>
                      exportData(draft.importTable || 'ingredients')
                    }
                  >
                    Download current CSV template
                  </Btn>
                </>
              )}
              {modal === 'ingredient' && (
                <IngredientFormBody enabled>
                  <div className="ingredient-flow">
                    <div className="product-link-panel ingredient-import-tools">
                      <ProductLinkImport
                        populateDraft={foodProduct(draft)}
                        vendors={state.vendors}
                        settings={business}
                        draft={draft}
                        apply={(patch) => {
                          for (const key of ['purchaseUnit', 'unit'])
                            if (Object.hasOwn(patch, key))
                              deliberateUnits.current.add(key)
                          setFormDirty(true)
                          setDraft((old: any) => ({ ...old, ...patch }))
                        }}
                        onWorkspace={setState}
                        onVendorsChange={(vendors) =>
                          setState((old) => ({ ...old, vendors }))
                        }
                        onBusyChange={setIngredientImportBusy}
                      />
                    </div>
                    <InventoryProductFields value={draft} change={change} />
                    <div className="form-grid">
                      <Field label="Received date">
                        {input('receivedDate', 'date')}
                      </Field>
                      <Field label="Purchase date (optional)">
                        {input('purchaseDate', 'date')}
                      </Field>
                    </div>
                    {draft.productCheckedAt && (
                      <Field label="Packages actually received">
                        {input('receivedPackages', 'number')}
                      </Field>
                    )}
                    <section className="form-step ingredient-basics">
                      <h3>1 · Basics</h3>
                      <Field
                        label={
                          packagingDraft
                            ? 'Packaging name'
                            : 'Ingredient / item name'
                        }
                      >
                        {input(
                          'name',
                          'text',
                          packagingDraft
                            ? 'e.g. Bread bags'
                            : 'e.g. Bread flour',
                        )}
                        {ingredientErrors.name && (
                          <small id="ingredient-error-name" role="alert">
                            {ingredientErrors.name}
                          </small>
                        )}
                      </Field>
                      <div className="form-grid">
                        <Field label="Brand">{input('brand')}</Field>
                        <Field label="Default barcode">
                          {input('barcode')}
                          <button
                            type="button"
                            className="btn secondary"
                            onClick={() => setBarcodeEntryOpen(true)}
                          >
                            Scan barcode
                          </button>
                        </Field>
                      </div>
                      {!!duplicateBarcodes(
                        ingredients,
                        String(draft.barcode || ''),
                      ).length && (
                        <p role="status" className="warning-text">
                          This barcode is already assigned to{' '}
                          {duplicateBarcodes(
                            ingredients,
                            String(draft.barcode || ''),
                          ).join(', ')}
                          . Confirm the package identity.
                        </p>
                      )}
                      <ItemPhotoField
                        value={draft as Item}
                        assets={state.graphic_assets || []}
                        disabled={busy || ingredientImportBusy}
                        canUpload={ready && ['Owner', 'Manager'].includes(role)}
                        onChange={change}
                        onWorkspace={setState}
                        onBusy={setBusy}
                        className="item-photo-control"
                        previewClassName="pantry-edit-photo"
                      />
                      <div className="form-grid">
                        <Field label="Item type">
                          {select('usedAs', [
                            'ingredient',
                            'packaging',
                            'supply',
                          ])}
                        </Field>
                        <ScopedCategorySelect
                          workspace={state}
                          scope={pantryCategoryScope(draft)}
                          item={draft as Item}
                          canManage={
                            ready && ['Owner', 'Manager'].includes(role)
                          }
                          onSettings={categorySettings}
                          onChange={change}
                        />
                      </div>
                    </section>
                    <section className="form-step ingredient-purchase">
                      <h3>2 · How you buy it</h3>
                      {packagingDraft && (
                        <p className="muted">
                          For 100 bags purchased for $12, enter quantity 100,
                          unit each, and price 12: $0.12 per bag. A case, box,
                          pack, or roll needs verified contents before
                          converting to each; add these under Advanced
                          conversions.
                        </p>
                      )}
                      <div className="form-grid three">
                        <Field
                          label={
                            packagingDraft
                              ? 'Purchase quantity'
                              : 'Package quantity'
                          }
                        >
                          {input('purchaseQuantity', 'number')}
                          {ingredientErrors.purchaseQuantity && (
                            <small
                              id="ingredient-error-purchaseQuantity"
                              role="alert"
                            >
                              {ingredientErrors.purchaseQuantity}
                            </small>
                          )}
                        </Field>
                        <Field label="Purchase unit">
                          {select('purchaseUnit', Object.keys(units))}
                          {packagingDraft && draft.purchaseUnit !== 'each' && (
                            <p className="muted">
                              Your selected unit is preserved.{' '}
                              <button
                                type="button"
                                className="text-button"
                                onClick={() => change('purchaseUnit', 'each')}
                              >
                                Change purchase unit to each
                              </button>
                            </p>
                          )}
                          {ingredientErrors.purchaseUnit && (
                            <small
                              id="ingredient-error-purchaseUnit"
                              role="alert"
                            >
                              {ingredientErrors.purchaseUnit}
                            </small>
                          )}
                        </Field>
                        <Field
                          label={
                            draft.productCheckedAt
                              ? 'Actual total purchase cost'
                              : 'Package price'
                          }
                          hint="Required: total price paid for this package. An imported online listing is only a suggestion; confirm your actual price before saving. Enter zero only for a free purchase."
                        >
                          {input('packagePrice', 'number')}
                          {ingredientErrors.packagePrice && (
                            <small
                              id="ingredient-error-packagePrice"
                              role="alert"
                            >
                              {ingredientErrors.packagePrice}
                            </small>
                          )}
                        </Field>
                      </div>
                      {draft.listedOnlinePrice != null && (
                        <label className="check-label">
                          <input
                            type="checkbox"
                            checked={draft.purchasePriceConfirmed === true}
                            onChange={(e) =>
                              change('purchasePriceConfirmed', e.target.checked)
                            }
                          />
                          I confirm the package price entered above is the
                          actual price paid. Imported listed online price:{' '}
                          {String(draft.listedOnlinePrice)}{' '}
                          {draft.currency || 'USD'}.
                        </label>
                      )}
                      <div className="form-grid">
                        <Field label="Currency">
                          <input
                            value={draft.currency || 'USD'}
                            onChange={(e) => change('currency', e.target.value)}
                          />
                        </Field>
                        {[
                          ['includesTax', 'Purchase tax'],
                          ['includesShipping', 'Shipping'],
                        ].map(([key, label]) => (
                          <Field key={key} label={label}>
                            <select
                              value={
                                draft[key] === true
                                  ? 'yes'
                                  : draft[key] === false
                                    ? 'no'
                                    : 'unknown'
                              }
                              onChange={(e) =>
                                change(
                                  key,
                                  e.target.value === 'unknown'
                                    ? null
                                    : e.target.value === 'yes',
                                )
                              }
                            >
                              <option value="unknown">Not specified</option>
                              <option value="yes">Included</option>
                              <option value="no">Excluded</option>
                            </select>
                          </Field>
                        ))}
                      </div>
                      {draft.purchaseQuantity !== '' &&
                      draft.packagePrice !== '' ? (
                        <CostExplanation
                          quantity={
                            parseQuantity(draft.purchaseQuantity) *
                            (draft.productCheckedAt
                              ? Number(draft.receivedPackages || 0)
                              : 1)
                          }
                          unit={draft.purchaseUnit}
                          price={Number(draft.packagePrice)}
                          storageUnit={draft.unit}
                          conversions={draft.conversions}
                        />
                      ) : (
                        <p className="muted">
                          Enter package quantity and package price to preview
                          the cost.
                        </p>
                      )}
                      <Field label="Vendor">
                        <select
                          value={
                            draft.vendorId ||
                            state.vendors.find((v) => v.name === draft.vendor)
                              ?.id ||
                            ''
                          }
                          onChange={(e) => {
                            change('vendorId', e.target.value || null)
                            change(
                              'vendor',
                              state.vendors.find((v) => v.id === e.target.value)
                                ?.name || '',
                            )
                          }}
                        >
                          <option value="">Not set</option>
                          {state.vendors.map((vendor) => (
                            <option value={vendor.id} key={vendor.id}>
                              {vendor.name}
                            </option>
                          ))}
                        </select>
                      </Field>
                    </section>
                    <section className="form-step ingredient-storage">
                      <h3>3 · Storage & recipe units</h3>{' '}
                      <div className="form-grid">
                        <Field label="Display stock in">
                          {select(
                            'unit',
                            Object.keys(ingredientUnits(selected?.conversions)),
                          )}
                        </Field>
                        <Field label="Low-stock threshold">
                          {input('threshold', 'number')}
                        </Field>
                      </div>
                      <Field label="Preferred recipe unit">
                        {select('recipeUnit', Object.keys(units))}
                      </Field>
                      <label className="check-label">
                        <input
                          type="checkbox"
                          checked={draft.trackInventory !== false}
                          onChange={(e) =>
                            change('trackInventory', e.target.checked)
                          }
                        />
                        Track inventory (packaging can be costed without stock
                        tracking)
                      </label>
                    </section>
                    {!packagingDraft &&
                      !['material', 'supply'].includes(draft.usedAs) && (
                        <details className="form-step">
                          <summary>
                            4 · Labels & food details (optional)
                          </summary>{' '}
                          <Field label="Ingredient statement name">
                            {input(
                              'statement',
                              'text',
                              'Exact name for your label',
                            )}
                          </Field>
                          <Field label="Subingredients (from supplier label)">
                            <textarea
                              value={draft.subingredients || ''}
                              onChange={(e) =>
                                change('subingredients', e.target.value)
                              }
                              placeholder="e.g. cream, salt"
                            />
                          </Field>
                          <Field label="Source Contains statement">
                            <textarea
                              value={draft.sourceContains || ''}
                              onChange={(e) =>
                                change('sourceContains', e.target.value)
                              }
                            />
                          </Field>
                          <Field label="Source May contain / facility statement">
                            <textarea
                              value={draft.sourceMayContain || ''}
                              onChange={(e) =>
                                change('sourceMayContain', e.target.value)
                              }
                            />
                          </Field>
                          <fieldset className="allergen-options">
                            <legend>Supplier-declared allergens</legend>
                            {allergens.map((a) => (
                              <label key={a}>
                                <input
                                  type="checkbox"
                                  checked={(draft.allergens || []).includes(a)}
                                  onChange={(e) =>
                                    change(
                                      'allergens',
                                      e.target.checked
                                        ? [...(draft.allergens || []), a]
                                        : (draft.allergens || []).filter(
                                            (v: string) => v !== a,
                                          ),
                                    )
                                  }
                                />
                                {a}
                              </label>
                            ))}
                          </fieldset>
                          <label className="check-label">
                            <input
                              type="checkbox"
                              checked={!!draft.reviewed}
                              onChange={(e) =>
                                change('reviewed', e.target.checked)
                              }
                            />
                            I reviewed the supplier’s allergen and ingredient
                            information.
                          </label>
                        </details>
                      )}
                    <details className="form-step">
                      <summary>
                        {packagingDraft ? '4' : '5'} · Advanced conversions
                      </summary>{' '}
                      <ConversionEditor
                        key={`${pantryCategoryId(draft)}:${draft.purchaseUnit}:${draft.unit}`}
                        ingredient={{
                          ...draft,
                          id: 'preview',
                          name:
                            draft.name ||
                            (packagingDraft
                              ? 'New packaging'
                              : 'New ingredient'),
                        }}
                        from={draft.purchaseUnit}
                        onSave={async (data) =>
                          change('conversions', [
                            ...(draft.conversions || []),
                            { ...data, createdAt: new Date().toISOString() },
                          ])
                        }
                      />
                    </details>
                  </div>

                </IngredientFormBody>
              )}
              {modal === 'receive' && (
                <>
                  <ProductLinkImport
                    settings={business}
                    draft={{ ...selected, ...draft }}
                    existing
                    onWorkspace={setState}
                    apply={(patch) => {
                      setFormDirty(true)
                      setDraft((d) => ({
                        ...d,
                        productDetails: { ...d.productDetails, ...patch },
                      }))
                    }}
                  />
                  <div className="form-grid">
                    <Field label="Received date">
                      {input('receivedDate', 'date')}
                    </Field>
                    <Field label="Purchase date (optional)">
                      {input('purchaseDate', 'date')}
                    </Field>
                  </div>
                  <div className="selected-item">
                    <Package size={24} />
                    <span>
                      <strong>{selected?.name}</strong>
                      <small>
                        {inventoryQuantity(selected?.quantity)} {selected?.unit}{' '}
                        currently on hand
                      </small>
                    </span>
                  </div>
                  <div className="form-grid three">
                    <Field label="Purchase quantity">
                      {input('quantity', 'number')}
                    </Field>
                    <Field label="Purchase unit">
                      {select(
                        'unit',
                        Object.keys(ingredientUnits(selected?.conversions)),
                      )}
                    </Field>
                    <Field label="Price paid ($)">
                      {input('price', 'number')}
                    </Field>
                  </div>
                  <CostExplanation
                    quantity={parseQuantity(draft.quantity)}
                    unit={draft.unit}
                    price={Number(draft.price)}
                    storageUnit={selected?.unit}
                    conversions={selected?.conversions}
                  />
                  {selected && (
                    <p className="calculation-box" aria-live="polite">
                      {stockReceiptPreview(
                        selected,
                        draft.quantity,
                        draft.unit,
                      ) ||
                        'Enter purchase quantity and unit to preview the resulting stock.'}
                    </p>
                  )}
                  <Field label="Vendor">
                    {select(
                      'vendor',
                      state.vendors.map((v) => v.name),
                    )}
                  </Field>
                  <div className="form-grid">
                    <Field label="Lot code (optional)">{input('lot')}</Field>
                    {supportsExpiry(selected) && (
                      <Field label="Expiration (optional)">
                        {input('expires', 'date')}
                      </Field>
                    )}
                  </div>
                  <Field label="Note / receipt reference">
                    {input(
                      'reason',
                      'text',
                      'e.g. 25 lb flour bag, receipt #104',
                    )}
                  </Field>
                  <div className="info-banner compact">
                    <ShieldCheck size={17} />
                    <p>
                      This receipt updates stock, calculates weighted average
                      cost, and creates a ledger entry.
                    </p>
                  </div>
                </>
              )}
              {modal === 'adjust' && selected && (
                <IngredientStockAdjustment
                  item={selected}
                  draft={draft}
                  change={change}
                />
              )}
              {modal === 'recipe' && (
                <div className="recipe-editor-layout">
                  {preparedPicker && (
                    <PreparedStockPicker items={purchasedRecipeInputs.filter((item) => !preparedPicker.ingredientId || item.id === preparedPicker.ingredientId)} lots={state.lots || []}
                      close={() => setPreparedPicker(null)}
                      select={(line) => {
                        setFormDirty(true)
                        setLines((current) => preparedPicker.replace == null
                          ? [...current.filter((entry) => entry.ingredientId || entry.prepared), line]
                          : current.map((entry, position) => position === preparedPicker.replace ? line : entry))
                        setPreparedPicker(null)
                      }} />
                  )}
                  {componentPicker && (
                    <RecipeComponentPicker
                      recipes={recipes}
                      categories={recipeCategoryOptions}
                      assets={state.graphic_assets}
                      parentId={draft.id}
                      close={() => setComponentPicker(false)}
                      select={(source) => {
                        try {
                          const stock = componentStock(source, ingredients)
                          setFormDirty(true)
                          setLines((ls) => [
                            ...ls,
                            {
                              ingredientId: stock.id,
                              componentRecipeId: source.id,
                              productionMode: 'prepared_stock',
                              quantity: 1,
                              unit: source.yieldUnit,
                            },
                          ])
                          setComponentPicker(false)
                        } catch (e) {
                          toast.error((e as Error).message)
                        }
                      }}
                    />
                  )}
                  <section className="recipe-editor-identity">
                    <Field label="Recipe name">
                      {input('name', 'text', 'e.g. Homestyle White Bread')}
                    </Field>
                    <div className="recipe-identity-fields">
                      <ScopedCategorySelect
                        workspace={state}
                        scope="recipes"
                        item={draft as Item}
                        canManage={ready && ['Owner', 'Manager'].includes(role)}
                        onSettings={categorySettings}
                        onChange={change}
                      />
                      <Field label="Description">{input('description')}</Field>
                      <RecipeBaseFields
                        recipe={{
                          ...draft,
                          id: draft.id || 'preview',
                          name: draft.name || 'Recipe',
                          lines,
                        }}
                        recipes={recipes}
                        ingredients={ingredients}
                        change={change}
                      />
                      <RecipeYieldFields
                        recipe={draft}
                        onChange={change}
                        typeLocked={
                          hasPrepLink(draft.id) &&
                          recipes.some((r) => r.id === draft.id && r.compound === true)
                        }
                        linkedOutputUnit={
                          state.ingredients.find((i) => i.compoundRecipeId === draft.id)
                            ?.unit
                        }
                      />
                    </div>
                  </section>
                  <section className="recipe-editor-components">
                    <div className="form-section-title">
                      <h3>1 · {draft.baseRecipeId ? 'Inclusions' : 'Ingredients'}</h3>
                      <div className="recipe-add-actions">
                        <button
                          type="button"
                          className="text-button"
                          disabled={!purchasedRecipeInputs.length}
                          onClick={() => {
                            const first = purchasedRecipeInputs[0]
                            if (!first) return
                            setFormDirty(true)
                            setLines((l) => [
                              ...l,
                              {
                                ingredientId: first.id,
                                quantity: 100,
                                unit: first.unit,
                              },
                            ])
                          }}
                        >
                          <Plus size={15} />
                          Add ingredient
                        </button>
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => setComponentPicker(true)}
                        >
                          <Plus size={15} />
                          Add compound / prep
                        </button>
                        <button type="button" className="text-button" onClick={() => setPreparedPicker({})}>
                          <Plus size={15} /> Add prepared stock
                        </button>
                      </div>
                    </div>
                    {!!lines.length && (
                      <div className="recipe-line-headings" aria-hidden="true">
                        <span>Ingredient</span><span>Quantity</span><span>Unit</span><span>Cost</span>
                      </div>
                    )}
                    {lines.map((line, index) => {
                      const prep = recipeIngredients.find(
                        (i) => i.id === line.ingredientId,
                      )
                      const source = recipes.find(
                        (r) =>
                          r.id === (line.componentRecipeId || prep?.compoundRecipeId),
                      )
                      return (
                        <div className="recipe-line-editor" key={index}>
                          <span className="recipe-line-mobile-heading ingredient" aria-hidden="true">Ingredient</span>
                          <span className="recipe-line-mobile-heading quantity" aria-hidden="true">Quantity</span>
                          <span className="recipe-line-mobile-heading unit" aria-hidden="true">Unit</span>
                          <span className="recipe-line-mobile-heading cost" aria-hidden="true">Cost</span>
                          {line.prepared && prep ? (
                            <div className="recipe-component-source">
                              <strong>{preparedLabel(prep, line.prepared)}</strong>
                              <small>Prepared stock only · select a matching lot during production</small>
                            </div>
                          ) : source ? (
                            <div className="recipe-component-source">
                              <strong>{source.name}</strong>
                              <RecipeTypeBadge recipe={source} />
                              <small>
                                Finished yield: {source.yield}{' '}
                                {unitLabel(source.yieldUnit)}
                              </small>
                              <small>
                                Use prepared stock · estimate follows source recipe
                              </small>
                              <a
                                className="text-button"
                                href={`/oven?recipe=${encodeURIComponent(source.id)}#Recipes`}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                Open recipe
                              </a>
                            </div>
                          ) : (
                            <div className="recipe-component-source">
                            <select
                              aria-label={`Ingredient ${index + 1}`}
                              value={line.ingredientId}
                              onChange={(e) => {
                                setFormDirty(true)
                                setLines((ls) =>
                                  ls.map((l, i) =>
                                    i === index
                                      ? { ...l, ingredientId: e.target.value }
                                      : l,
                                  ),
                                )
                              }}
                            >
                              {!line.ingredientId && <option value="">Choose an ingredient</option>}
                              {purchasedRecipeInputs.map((i) => (
                                  <option key={i.id} value={i.id}>
                                    {i.name}
                                  </option>
                                ))}
                            </select>
                            {prep && (state.lots || []).some((lot) => lot.kind === 'ingredient_prep' && lot.ingredientId === prep.id && !lot.reversedAt && lot.quantity > 0) && (
                              <button type="button" className="text-button" onClick={() => setPreparedPicker({ replace: index, ingredientId: prep.id })}>Use prepared stock instead</button>
                            )}
                            </div>
                          )}
                          {line.prepared ? (
                            <PreparedPortionQuantity line={line as Item} change={(quantity) => {
                              setFormDirty(true)
                              setLines((current) => current.map((entry, position) => position === index ? { ...entry, quantity } : entry))
                            }} />
                          ) : <><input
                            className="recipe-line-quantity"
                            type="text"
                            aria-label="Ingredient quantity"
                            min="0.000001"
                            step="any"
                            value={line.quantity}
                            onChange={(e) => {
                              setFormDirty(true)
                              setLines((ls) =>
                                ls.map((l, i) =>
                                  i === index ? { ...l, quantity: e.target.value } : l,
                                ),
                              )
                            }}
                          />
                          <select
                            className="recipe-line-unit"
                            aria-label="Recipe unit"
                            value={line.unit}
                            onChange={(e) => {
                              setFormDirty(true)
                              setLines((ls) =>
                                ls.map((l, i) =>
                                  i === index ? { ...l, unit: e.target.value } : l,
                                ),
                              )
                            }}
                          >
                            {Object.keys(
                              ingredientUnits(
                                recipeIngredients.find((i) => i.id === line.ingredientId)
                                  ?.conversions,
                              ),
                            ).map((u) => (
                              <option key={u} value={u}>
                                {unitLabel(u)}
                              </option>
                            ))}
                          </select></>}
                          <RecipeLineCost line={line} ingredients={recipeIngredients} />
                          <ItemRemoveButton
                            label="Remove ingredient"
                            onClick={() => {
                              setFormDirty(true)
                              setLines((ls) => ls.filter((_, i) => i !== index))
                            }}
                          />
                        </div>
                      )
                    })}
                  </section>
                  <ProductionSupplies recipe={{ ...draft, id: draft.id || 'supply-preview', name: draft.name || 'Recipe', baseRecipe: recipes.find(r => r.id === draft.baseRecipeId) }} items={ingredients} lots={state.lots} recipes={recipes} change={value => change('productionSupplies', value)} />
                  <section className="recipe-editor-labor">
                    <h3>2 · Labor</h3>
                    <div className="form-grid">
                      <Field
                        label="Labor (minutes)"
                        hint={
                          draft.baseRecipeId
                            ? 'Total time for this entire recipe batch, including the base.'
                            : undefined
                        }
                      >
                        {input('laborMinutes', 'number')}
                      </Field>
                      <Field label="Labor rate ($ / h)">
                        {input('laborRate', 'number')}
                      </Field>
                    </div>
                  </section>
                  <aside className="recipe-editor-summary" aria-label="Live recipe cost">
                    {' '}
                    <RecipeCalculation
                      recipe={{
                        ...draft,
                        baseRecipe: recipes.find((r) => r.id === draft.baseRecipeId),
                        id: draft.id || 'preview',
                        name: draft.name || 'Recipe',
                        lines,
                      }}
                      ingredients={recipeIngredients}
                      recipes={recipes}
                      onConversion={(data) => mutate('conversion', 'ingredients', data)}
                    />
                    <section
                      className="recipe-editor-overhead panel"
                      aria-label="Overhead & waste"
                    >
                      <h3>Overhead &amp; waste</h3>
                      <Field label="Overhead amount ($ or %)">
                        {input('overhead', 'number')}
                      </Field>
                      <div className="form-grid">
                        <Field label="Overhead calculation" hint={
                        draft.overheadMode === 'percent'
                          ? 'Percent of ingredients, packaging and labor.'
                          : draft.overheadMode === 'unit'
                            ? 'Flat amount per finished item.'
                            : 'Flat amount per batch.'
                      }>
                          {select('overheadMode', [
                            { value: 'batch', label: 'Flat amount per batch' },
                            {
                              value: 'unit',
                              label: 'Flat amount per finished item',
                            },
                            {
                              value: 'percent',
                              label: 'Percent of ingredients, packaging and labor',
                            },
                          ])}
                        </Field>
                        <Field label="Waste method">
                          {select('wasteMode', [
                            { value: 'percent', label: 'Percentage allowance' },
                            {
                              value: 'actual',
                              label: 'Actual additional waste cost',
                            },
                          ])}
                        </Field>
                        <Field label="Waste allowance (%)">
                          {input('wastePercent', 'number')}
                        </Field>
                        <Field
                          label="Additional actual waste cost ($)"
                          hint="Use only for costs outside recorded ingredient usage, to avoid counting waste twice."
                        >
                          {input('wasteCost', 'number')}
                        </Field>
                      </div>
                    </section>
                  </aside>
                  <section className="recipe-editor-notes">
                    <p className="muted recipe-packaging-note">
                      3 · Packaging is assigned to sellable products, so each package uses
                      its own bags, boxes, and labels.
                    </p>
                    <Field label="Instructions">
                      <textarea
                        rows={4}
                        value={draft.instructions || ''}
                        onChange={(e) => change('instructions', e.target.value)}
                        placeholder="Mix, rest, shape, bake…"
                      />
                    </Field>
                  </section>
                </div>
              )}
              {modal === 'product' && (
                <Tabs.Root
                  value={productTab}
                  onValueChange={setProductTab}
                  className="product-form-tabs"
                >
                  <Tabs.List
                    className="add-item-tabs product-form-tab-list"
                    aria-label="Product sections"
                  >
                    <Tabs.Trigger value="details">
                      Details & Pricing
                    </Tabs.Trigger>
                    <Tabs.Trigger value="images">Images & Labels</Tabs.Trigger>
                    <Tabs.Trigger value="ingredients">Ingredients &amp; allergens</Tabs.Trigger>
                    <Tabs.Trigger value="stock">
                      Stock & Other Details
                    </Tabs.Trigger>
                  </Tabs.List>
                  <Tabs.Content
                    value="details"
                    forceMount
                    hidden={productTab !== 'details'}
                    data-product-tab="details"
                    className="product-form-panel"
                  >
                    <Field label="Product name">
                      {input('name', 'text', 'e.g. Homestyle White Bread Loaf')}
                    </Field>
                    <ProductDescriptionField
                      key={selected?.id || 'new-product'}
                      product={{ id: selected?.id || 'new-product', name: '', ...draft, workflow: 'food' }}
                      workspace={state}
                      change={change}
                      disabled={!['Owner', 'Manager'].includes(role)}
                    />
                    <Field label="Connected recipe">
                      {select(
                        'recipeId',
                        recipes
                          .filter((r) => r.workflow !== 'handmade')
                          .map((r) => ({ value: r.id, label: r.name })),
                      )}
                    </Field>
                    {(!selected || draft.unpackagedOutput) && (
                      <label className="field">
                        <span>Unpackaged production output (not sold directly)</span>
                        <input type="checkbox" checked={draft.unpackagedOutput === true} disabled={!!selected}
                          onChange={(event) => change('unpackagedOutput', event.target.checked)} />
                        {draft.unpackagedOutput && <small>Each stock unit is one {recipes.find((recipe) => recipe.id === draft.recipeId)?.yieldUnit || 'verified recipe output unit'}. Use a whole individual-unit recipe yield and leave Packaging empty.</small>}
                      </label>
                    )}
                    <div className="product-pricing-grid">
                      <Field label="Units per package">
                        {draft.unpackagedOutput ? <input type="number" value={1} readOnly /> : input('unitsPerPackage', 'number')}
                      </Field>
                      <Field label="Retail price ($)">
                        {input('price', 'number')}
                      </Field>
                      <Field label="Wholesale price ($)">
                        {input('wholesale', 'number')}
                      </Field>
                      <ProductPriceTaxField product={draft as Item} business={business} change={change} />
                      <Field label="Target margin (%)">
                        {input('targetMargin', 'number')}
                      </Field>
                      <Field label="Target food cost (%)">
                        {input('targetFoodCost', 'number')}
                      </Field>
                    </div>
                    <ProductCategorySelector
                      product={{
                        ...draft,
                        id: draft.id || 'preview',
                        name: draft.name || 'Product',
                      }}
                      business={business}
                      canManage={ready && ['Owner', 'Manager'].includes(role)}
                      onChange={change}
                      onBusyChange={setBusy}
                      onConfig={(patch) =>
                        setState((w) => ({
                          ...w,
                          settings: w.settings.map((s, i) =>
                            i === 0 ? { ...s, ...patch } : s,
                          ),
                        }))
                      }
                      openTaxSettings={() =>
                        window.open(
                          '/oven#Settings/Taxes',
                          '_blank',
                          'noopener,noreferrer',
                        )
                      }
                    />
                    {draft.recipeId && effectiveProductionSupplies(recipes.find(r => r.id === draft.recipeId) || { id: '', name: '' }, recipes).some(line => packagingLines(draft as Item).some(pack => pack.ingredientId === line.ingredientId)) && <FormErrorNotice message="Review duplicate usage: the same inventory item appears in production supplies and product packaging. Confirm that both quantities represent separate usage." />}
                    <PackagingEditor
                      product={{
                        ...draft,
                        id: draft.id || 'preview',
                        name: draft.name || 'Product',
                      }}
                      ingredients={ingredients}
                      onUnpackedChange={(value) => change('unpacked', value)}
                      onChange={(lines) => change('packagingLines', lines)}
                    />
                  </Tabs.Content>
                  <Tabs.Content value="ingredients" className="product-form-panel">
                    <ProductIngredients
                      workspace={state}
                      product={{ ...draft, id: draft.id || 'preview', name: draft.name || 'New product' }}
                      onReviewRecipeLink={() => setProductTab('details')}
                      onIngredientOptionsChange={change}
                      isDraft
                    />
                  </Tabs.Content>
                  <Tabs.Content
                    value="images"
                    forceMount
                    hidden={productTab !== 'images'}
                    data-product-tab="images"
                    className="product-form-panel"
                  >
                    <ItemImagesPanel
                      value={{
                        ...draft,
                        id: draft.id || 'preview',
                        name: draft.name || 'Product',
                      }}
                      assets={state.graphic_assets || []}
                      canUpload={ready && ['Owner', 'Manager'].includes(role)}
                      disabled={busy}
                      onChange={change}
                      onWorkspace={setState}
                      onBusy={setBusy}
                    >
                      <ProductLabelsInfo
                        value={{
                          ...draft,
                          id: draft.id || 'preview',
                          name: draft.name || 'Product',
                        }}
                        workspace={state}
                      />
                      <section
                        className="item-images-text"
                        aria-label="Label text"
                      >
                        <h3>Label text</h3>
                        <div className="form-grid">
                          <Field label="Label main name (optional)">
                            {input('labelMainName', 'text', 'Homestyle White')}
                          </Field>
                          <Field label="Label product type (optional)">
                            {input('labelProductType', 'text', 'Bread')}
                          </Field>
                          <NetWeightField value={draft} onChange={change} />
                          <Field label="Best by (days after packing)" hint="Fills the label's Best by date at print. Blank leaves it empty.">
                            {input('bestByDays', 'number', '5')}
                          </Field>
                        </div>
                        <p className="form-hint">
                          Label Studio can bind these name parts to separate
                          text elements with independent fonts. Your full
                          product name stays unchanged.
                        </p>
                      </section>
                    </ItemImagesPanel>
                  </Tabs.Content>
                  <Tabs.Content
                    value="stock"
                    forceMount
                    hidden={productTab !== 'stock'}
                    data-product-tab="stock"
                    className="product-form-panel"
                  >
                    <section
                      className="calculation-box product-form-stock"
                      aria-label="Production and stock"
                    >
                      <h3>Production & stock</h3>
                      <p>
                        {(() => {
                          const runs = batches.filter(
                            (b) =>
                              b.status === 'completed' &&
                              !!draft.id &&
                              (b.productId === draft.id ||
                                b.lines?.some(
                                  (l: Item) => l.productId === draft.id,
                                )),
                          ).length
                          return runs
                            ? `${runs} completed production ${runs === 1 ? 'run' : 'runs'} recorded for this product.`
                            : 'No completed production runs recorded for this product yet.'
                        })()}
                      </p>
                      <p className="form-hint">
                        Food products are made through product production in
                        Production. Saving this form never adds stock, posts
                        inventory or changes historical batch costs.
                      </p>
                    </section>
                    <Field label="Storage instructions">
                      {input('storage', 'text', 'Store in a cool, dry place.')}
                    </Field>
                  </Tabs.Content>
                </Tabs.Root>
              )}
              {modal === 'product' && (
                <PricingSummary
                  workspace={state}
                  product={{
                    ...draft,
                    id: draft.id || 'preview',
                    name: draft.name || 'Product',
                  }}
                  cost={productCost({
                    ...draft,
                    id: 'preview',
                    name: 'Product',
                  })}
                  onSuggested={(price) => change('price', price)}
                />
              )}
              {modal === 'batch' && (
                <>
                  <Field label="Recipe">
                    {select(
                      'recipeId',
                      recipes
                        .filter(
                          (r) =>
                            r.compound ||
                            ingredients.some(
                              (i) => i.compoundRecipeId === r.id,
                            ),
                        )
                        .map((r) => ({ value: r.id, label: r.name })),
                    )}
                  </Field>
                  <div className="form-grid">
                    <Field label="Production date">
                      {input('date', 'date')}
                    </Field>
                    <Field label="Number of batches">
                      {input('count', 'number')}
                    </Field>
                  </div>
                  <Field label="Product for packaging and historical costs">
                    {select('productId', [
                      {
                        value: '',
                        label: 'Select product (or compound prep)',
                      },
                      ...products
                        .filter((p) => p.recipeId === draft.recipeId)
                        .map((p) => ({ value: p.id, label: p.name })),
                    ])}
                  </Field>
                  <div className="calculation-box">
                    <strong>
                      {Number(draft.count) *
                        (recipes.find((r) => r.id === draft.recipeId)?.yield ||
                          0)}{' '}
                      {recipes.find((r) => r.id === draft.recipeId)?.yieldUnit}{' '}
                      planned
                    </strong>
                    <p>
                      Inventory stays on your shelf until you complete the
                      batch.
                    </p>
                  </div>
                  <BatchCostPreview
                    recipe={recipes.find((r) => r.id === draft.recipeId)}
                    product={products.find(
                      (p) =>
                        p.id === draft.productId &&
                        p.recipeId === draft.recipeId,
                    )}
                    ingredients={ingredients}
                    multiplier={Number(draft.count || 1)}
                  />
                  <Field label="Production notes">
                    <textarea
                      value={draft.note || ''}
                      onChange={(e) => change('note', e.target.value)}
                      placeholder="Market, pre-orders, special instructions…"
                    />
                  </Field>
                </>
              )}
              {modal === 'complete' && (
                <>
                  {selected && (
                    <Btn secondary onClick={() => open('production', selected)}>
                      Review as product run
                    </Btn>
                  )}
                  <p>
                    Legacy recipe plan: completion keeps its original posting
                    policy. Reviewing as a product run replaces this uncompleted
                    plan only when you confirm the new plan.
                  </p>
                  <Field label="Sellable product">
                    {select('productId', [
                      {
                        value: '',
                        label: 'Select product (or compound prep)',
                      },
                      ...products
                        .filter((p) => p.recipeId === selected?.recipeId)
                        .map((p) => ({ value: p.id, label: p.name })),
                    ])}
                  </Field>
                  <Field
                    label="Additional actual waste cost ($)"
                    hint="Only for costs outside recorded ingredient usage."
                  >
                    {input('wasteCost', 'number')}
                  </Field>

                  <div className="selected-item">
                    <CookingPot size={25} />
                    <span>
                      <strong>{selected?.name}</strong>
                      <small>
                        {selected?.count} batches · planned yield{' '}
                        {selected?.yield}
                      </small>
                    </span>
                  </div>
                  <div className="form-grid">
                    <Field label="Actual finished yield">
                      <input
                        type="number"
                        min="0.000001"
                        step="any"
                        required
                        value={draft.actualYield ?? selected?.yield ?? ''}
                        onChange={(e) => change('actualYield', e.target.value)}
                      />
                    </Field>
                    <Field
                      label="Actual labor (minutes)"
                      hint="Total time for the entire run, including any linked base."
                    >
                      <input
                        type="number"
                        min="0"
                        required
                        value={
                          draft.laborMinutes ??
                          (recipes.find((r) => r.id === selected?.recipeId)
                            ?.laborMinutes || 0) * (selected?.count || 1)
                        }
                        onChange={(e) => change('laborMinutes', e.target.value)}
                      />
                    </Field>
                    <Field label="Waste quantity">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={draft.waste ?? 0}
                        onChange={(e) => change('waste', e.target.value)}
                      />
                    </Field>
                    <Field label="Waste reason">{input('wasteReason')}</Field>
                  </div>
                  <div className="form-section-title">
                    <h3>Actual ingredient use</h3>
                    <small>Adjust to match what you used.</small>
                  </div>
                  {legacyInputIssue && <p className="warning-text" role="alert">{legacyInputIssue}</p>}
                  {legacyInputs.map((l) => {
                    const i = ingredients.find((i) => i.id === l.ingredientId)
                    if (!i) return <p key={l.ingredientId} className="warning-text">An input linked to this run is unavailable.</p>
                    return (
                      <div key={i.id}>
                        <div className="actual-use-row">
                          <span>{i.name}</span>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            aria-label={'Actual ' + i.name}
                            value={
                              draft.usage?.[i.id] ??
                              l.quantity * (selected?.count || 1)
                            }
                            onChange={(e) =>
                              change('usage', {
                                ...draft.usage,
                                [i.id]: e.target.value,
                              })
                            }
                          />
                          <span>{l.unit}</span>
                        </div>
                        <PrepStockSourceSelect
                          ingredient={i}
                          lots={state.lots}
                          requirement={l.prepared}
                          requiredQuantity={l.prepared ? Number(draft.usage?.[i.id] ?? l.quantity * (selected?.count || 1)) : undefined}
                          value={draft.prepSources?.[i.id]}
                          change={(source) => change('prepSources', {
                            ...draft.prepSources,
                            [i.id]: source,
                          })}
                        />
                      </div>
                    )
                  })}
                  <BatchCostPreview
                    recipe={recipes.find((r) => r.id === selected?.recipeId)}
                    product={
                      products.find(
                        (p) =>
                          p.id === (draft.productId || selected?.productId),
                      ) ||
                      (products.filter((p) => p.recipeId === selected?.recipeId)
                        .length === 1 &&
                        products.find(
                          (p) => p.recipeId === selected?.recipeId,
                        )) ||
                      undefined
                    }
                    ingredients={ingredients}
                    multiplier={Number(selected?.count || 1)}
                    actualYield={Number(draft.actualYield ?? selected?.yield)}
                    laborMinutes={
                      draft.laborMinutes === undefined
                        ? undefined
                        : Number(draft.laborMinutes)
                    }
                    usage={draft.usage}
                    lots={state.lots}
                    prepSources={draft.prepSources}
                    wasteCost={
                      draft.wasteCost === undefined
                        ? undefined
                        : Number(draft.wasteCost)
                    }
                  />
                  <div className="review-note">
                    <ShieldCheck size={20} />
                    <p>
                      Completing deducts actual ingredients and product
                      packaging atomically. Costs are locked to this run.
                      Insufficient stock prevents completion.
                    </p>
                  </div>
                </>
              )}
              {modal === 'sale' && (
                <>
                  <Field label="Product">
                    {select(
                      'productId',
                      products.map((p) => ({ value: p.id, label: p.name })),
                    )}
                  </Field>
                  <div className="form-grid">
                    <Field label="Date">{input('date', 'date')}</Field>
                    <Field label="Packages sold">
                      {input('quantity', 'number')}
                    </Field>
                    <Field
                      label="Sales amount before discounts ($)"
                      hint="Enter the amount using this product’s configured tax behavior; discounts use the same basis."
                    >
                      {input('amount', 'number')}
                    </Field>
                    <Field label="Discounts ($)">
                      {input('discounts', 'number')}
                    </Field>
                    <Field label="Processing fees ($)">
                      {input('fees', 'number')}
                    </Field>
                    <Field label="Sales channel">
                      {select('channel', [
                        'Farmers market',
                        'Pre-order',
                        'Wholesale',
                        'Custom order',
                        'Online',
                        'Walk-in',
                        'Other',
                      ])}
                    </Field>
                    <Field label="Payment method">
                      {select('paymentMethod', [
                        'Card',
                        'Cash',
                        'Check',
                        'Bank transfer',
                        'Other',
                      ])}
                    </Field>
                  </div>
                  <button
                    className="text-button"
                    type="button"
                    onClick={() => {
                      const p = products.find((p) => p.id === draft.productId)
                      if (p)
                        change(
                          'amount',
                          Number(draft.quantity || 0) *
                            Number(
                              draft.channel === 'Wholesale'
                                ? p.wholesale || 0
                                : p.price || 0,
                            ),
                        )
                    }}
                  >
                    Use {draft.channel === 'Wholesale' ? 'wholesale' : 'retail'}{' '}
                    price × packages sold
                  </button>
                  <Field label="Production cost source">
                    {select('batchId', [
                      {
                        value: '',
                        label:
                          'Current cost estimate (no completed batch selected)',
                      },
                      ...batches
                        .filter(
                          (b) =>
                            b.status === 'completed' &&
                            b.productId === draft.productId,
                        )
                        .map((b) => ({
                          value: b.id,
                          label: `${b.name} · ${b.date} · ${money(b.historicalCost)}`,
                        })),
                    ])}
                  </Field>
                  <label className="check-label">
                    <input
                      type="checkbox"
                      checked={Array.isArray(draft.taxRateIds)}
                      onChange={(e) => {
                        try {
                          change(
                            'taxRateIds',
                            e.target.checked
                              ? applicableTaxes(
                                  products.find(
                                    (p) => p.id === draft.productId,
                                  ) || { id: '', name: '' },
                                  business,
                                  draft.date,
                                ).map((r) => r.id)
                              : undefined,
                          )
                        } catch (error) {
                          setError((error as Error).message)
                        }
                      }}
                    />
                    Select rates manually for this sale
                  </label>
                  {Array.isArray(draft.taxRateIds) &&
                    (business.taxRates || []).map((r: any) => (
                      <label key={r.id} className="check-label">
                        <input
                          type="checkbox"
                          checked={draft.taxRateIds.includes(r.id)}
                          onChange={(e) =>
                            change(
                              'taxRateIds',
                              e.target.checked
                                ? [...draft.taxRateIds, r.id]
                                : draft.taxRateIds.filter(
                                    (id: string) => id !== r.id,
                                  ),
                            )
                          }
                        />
                        {r.name} · {r.jurisdiction} · {r.ratePercent}%
                      </label>
                    ))}
                  <TaxPreview
                    product={saleTaxProduct(
                      products.find((p) => p.id === draft.productId) || {
                        id: '',
                        name: '',
                      },
                      draft.taxRateIds,
                    )}
                    business={business}
                    date={draft.date}
                    amount={Math.max(
                      0,
                      Number(draft.amount || 0) - Number(draft.discounts || 0),
                    )}
                  />
                  <div className="info-banner compact">
                    <Receipt size={19} />
                    <p>
                      Sales tax is recorded separately from revenue. Product
                      cost is preserved at the time of recording.
                    </p>
                  </div>
                </>
              )}
              {modal === 'expense' && (
                <>
                  <Field label="Description">
                    {input('name', 'text', 'e.g. Saturday market stall')}
                  </Field>
                  <div className="form-grid">
                    <Field label="Date">{input('date', 'date')}</Field>
                    <Field label="Amount ($)">
                      {input('amount', 'number')}
                    </Field>
                    <Field label="Category">
                      {select('category', [
                        'Ingredients',
                        'Packaging',
                        'Supplies',
                        'Labor',
                        'Market fees',
                        'Delivery',
                        'Mileage',
                        'Equipment',
                        'Software',
                        'Rent / commissary kitchen',
                        'Utilities',
                        'Advertising',
                        'Insurance',
                        'Licenses / permits',
                        'Payment processing fees',
                        'Professional services',
                        'Miscellaneous',
                      ])}
                    </Field>
                    <Field label="Vendor">
                      {select('vendor', [
                        'None',
                        ...state.vendors.map((v) => v.name),
                      ])}
                    </Field>
                    <Field label="Payment method">
                      {select('paymentMethod', [
                        'Card',
                        'Cash',
                        'Bank transfer',
                        'Check',
                      ])}
                    </Field>
                  </div>
                  <label className="check-label">
                    <input
                      type="checkbox"
                      checked={!!draft.inventory}
                      onChange={(e) => change('inventory', e.target.checked)}
                    />
                    Inventory purchase (separate from operating expenses)
                  </label>
                  <label className="check-label">
                    <input
                      type="checkbox"
                      checked={!!draft.taxDeductible}
                      onChange={(e) =>
                        change('taxDeductible', e.target.checked)
                      }
                    />
                    Flag for tax-deductibility review
                  </label>
                </>
              )}
              {modal === 'vendor' && (
                <>
                  <Field label="Vendor name">{input('name')}</Field>
                  <div className="form-grid">
                    <Field label="Contact name">{input('contact')}</Field>
                    <Field label="Email">{input('email', 'email')}</Field>
                    <Field label="Phone">{input('phone', 'tel')}</Field>
                    <Field label="Payment terms">
                      {select('terms', [
                        'Due on receipt',
                        'Net 15',
                        'Net 30',
                        'Net 60',
                      ])}
                    </Field>
                  </div>
                  <Field label="Notes">
                    <textarea
                      value={draft.notes || ''}
                      onChange={(e) => change('notes', e.target.value)}
                    />
                  </Field>
                </>
              )}
              {modal === 'order' && (
                <>
                  <Field label="Order number">
                    {input('name', 'text', 'PO-0026')}
                  </Field>
                  <Field label="Vendor">
                    {select(
                      'vendor',
                      state.vendors.map((v) => v.name),
                    )}
                  </Field>
                  <div className="form-grid">
                    <Field label="Expected date">{input('date', 'date')}</Field>
                    <Field label="Estimated total ($)">
                      {input('amount', 'number')}
                    </Field>
                  </div>
                  <Field label="Status">
                    {select('status', [
                      'draft',
                      'ordered',
                      'partially_received',
                      'received',
                      'cancelled',
                    ])}
                  </Field>
                  <p className="muted">
                    Receive individual items in Pantry to update stock and
                    create receipt transactions.
                  </p>
                </>
              )}
              {modal === 'settings' && (
                <div className="business-details-fields">
                  <Field label="Business name">{input('name')}</Field>
                  <div className="form-grid">
                    <Field label="Owner name">{input('owner')}</Field>
                    <Field label="Business email">
                      {input('email', 'email')}
                    </Field>
                  </div>
                  <Field label="Business address">{input('address')}</Field>
                  <div className="form-grid">
                    <Field label="State / jurisdiction">
                      {input('jurisdiction')}
                    </Field>
                    <Field label="Oven timezone (IANA)">
                      <input
                        value={draft.timezone || 'America/Chicago'}
                        onChange={(e) => change('timezone', e.target.value)}
                        placeholder="America/Chicago"
                      />
                    </Field>
                  </div>
                  <BusinessTaxFields
                    business={draft as Item}
                    onChange={change}
                  />
                  <details className="business-advanced">
                    <summary>Costing defaults</summary>
                    <div className="form-grid">
                      <Field label="Labor rate ($ / h)">
                        {input('laborRate', 'number')}
                      </Field>
                      <Field label="Target margin (%)">
                        {input('targetMargin', 'number')}
                      </Field>
                      <Field label="Business default overhead">
                        {input('defaultOverhead', 'number')}
                      </Field>
                      <Field label="Default overhead method">
                        {select('overheadMode', [
                          { value: 'batch', label: 'Flat per batch' },
                          { value: 'unit', label: 'Flat per finished item' },
                          {
                            value: 'percent',
                            label: 'Percent of direct costs',
                          },
                        ])}
                      </Field>
                    </div>
                  </details>
                  <details className="business-advanced">
                    <summary>Cottage-food disclaimer</summary>
                    <Field
                      label="Cottage-food disclaimer"
                      hint="Customize and review with your local authority."
                    >
                      <textarea
                        rows={3}
                        value={draft.disclaimer || ''}
                        onChange={(e) => change('disclaimer', e.target.value)}
                      />
                    </Field>
                    <p className="table-note">
                      Check your state's cottage food rules for the required
                      wording.{' '}
                      <a
                        href="https://www.usa.gov/state-governments"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Find your state agency
                      </a>
                    </p>
                  </details>
                </div>
              )}
              {modal === 'journal' && (
                <>
                  <Field label="Entry memo">
                    {input('name', 'text', 'Owner capital contribution')}
                  </Field>
                  <Field label="Amount ($)">{input('amount', 'number')}</Field>
                  <div className="calculation-box">
                    <div>
                      Debit · Cash{' '}
                      <strong>{money(Number(draft.amount))}</strong>
                    </div>
                    <div>
                      Credit · Owner equity{' '}
                      <strong>{money(Number(draft.amount))}</strong>
                    </div>
                  </div>
                  <p className="muted">
                    This balanced capital-contribution entry is immutable once
                    posted. Corrections require a new reversing entry.
                  </p>
                </>
              )}

              </ProductFormBody>
              <div className="form-footer item-dialog-actions">
                <FormErrorNotice message={formError} />
                {checkpointKind && formCheckpoint.available && <Btn secondary onClick={() => {
                  if (formDirty && !window.confirm('Replace this tab’s edits with the saved recovery draft?')) return
                  const snapshot = formCheckpoint.accept()
                  if (snapshot) { setDraft(snapshot.draft); setLines(snapshot.lines); setFormDirty(true) }
                }}>Restore recovery draft</Btn>}
                {checkpointKind && <p role="status">{checkpointMessage(formCheckpoint.status)}</p>}
                {modal === 'recipe' && selected && <ItemDeleteButton table="recipes" item={selected} draft={formDirty} />}
                {modal === 'product' && (
                  <div className="product-footer-navigation">
                    {selected && <ItemDeleteButton table="products" item={selected} draft={formDirty} />}
                    {productDetailReturn && state.products.some((p) => p.id === productDetailReturn) && (
                      <button type="button" className="text-button" onClick={returnToProductDetails}>
                        Back to product details
                      </button>
                    )}
                  </div>
                )}

                <Btn secondary onClick={() => {
                  if (!formDirty || window.confirm('Close this editor? Changes since the last recovery checkpoint may be lost.')) setModal(null)
                }}>
                  Cancel
                </Btn>
                <Btn
                  type="submit"
                  disabled={
                    busy || (modal === 'ingredient' && ingredientImportBusy)
                  }
                >
                  {busy ? (
                    <RefreshCw size={16} className="spinning" />
                  ) : (
                    <Check size={16} />
                  )}{' '}
                  {busy
                    ? 'Saving…'
                    : modal === 'complete'
                      ? 'Complete & deduct inventory'
                      : modal === 'signin'
                        ? 'Review account access'
                        : modal === 'journal'
                          ? 'Post balanced entry'
                          : modal === 'product'
                            ? products.some((p) => p.id === draft.id)
                              ? 'Save Changes'
                              : 'Create Product'
                            : 'Save ' +
                              (
                                {
                                  import: 'CSV import',
                                  ingredient: packagingDraft
                                    ? 'packaging'
                                    : 'ingredient',
                                  receive: 'receipt',
                                  adjust: 'adjustment',
                                  recipe: 'recipe',
                                  product: 'product',
                                  batch: 'batch',
                                  sale: 'sale',
                                  expense: 'expense',
                                  vendor: 'vendor',
                                  order: 'order',
                                  settings: 'settings',
                                } as Record<string, string>
                              )[modal || '']}
                </Btn>
              </div>
            </SubmissionForm>
          ) : null}
          {modal === 'event-source' && selected && (
            <div className="calculation-box">
              <h3>{selected.name}</h3>
              <p>
                Record {selected.id} · {selected.date} ·{' '}
                {selected.kind || selected.category}
              </p>
              <p>
                Amount: {money(selected.amount || 0)} ·{' '}
                {selected.kind === 'invoice'
                  ? `Paid: ${money(selected.paid || 0)}`
                  : 'Recorded expense'}
              </p>
              <p>{selected.notes || ''}</p>
              <a
                className="btn secondary"
                href={
                  selected.sourceTable === 'expenses'
                    ? '#Finance/Register'
                    : '#Finance/Invoices'
                }
                onClick={() => setModal(null)}
              >
                Open in Finance
              </a>
            </div>
          )}
          {modal === 'production' &&
            selected &&
            (state.event_batch_links || []).filter(
              (l) => l.recordId === selected.id,
            ).length > 0 && (
              <section className="calculation-box">
                <h3>Connected events</h3>
                <p>
                  Planning links do not assign this run’s full cost to each
                  event.
                </p>
                {(state.event_batch_links || [])
                  .filter((l) => l.recordId === selected.id)
                  .map((l) => (
                    <p key={l.id}>
                      <a
                        href={`#Events/List?event=${encodeURIComponent(l.eventId)}`}
                        onClick={() => setModal(null)}
                      >
                        {state.events?.find((e) => e.id === l.eventId)?.name ||
                          l.eventId}
                      </a>
                    </p>
                  ))}
              </section>
            )}
          {modal === 'production' && selected && !draft.productionShortages && (
            <button
              type="button"
              className="btn secondary"
              disabled={formDirty || busy}
              onClick={() => {
                setAssortmentRunId(selected.id)
                setModalState(null)
                go('Labels', 'Assortments')
              }}
            >
              Review assortment labels for this saved run
            </button>
          )}
          {modal === 'production' && (
            <ProductionRun
              onDirtyChange={setFormDirty}
              role={role}
              key={selected?.id || draft.productId || 'new'}
              state={state}
              run={selected || undefined}
              productId={draft.productId}
              legacyRunId={draft.legacyRunId}
              initialReview={draft.productionReview}
              initialShortages={draft.productionShortages}
              receiveShortage={(data) => mutate('receive', 'ingredients', data, true)}
              initialEventId={draft.initialEventId}
              initialPlanType={draft.initialPlanType}
              openAssortment={(productId) => openAssortment(productId, selected?.id)}
              openLinkedRun={selected ? (component) => {
                basketReturn.current = selected.id
                open('production', component, false, false, false, true)
              } : undefined}
              returnToBasket={basketReturn.current ? () => {
                const parent = state.batches.find((run) => run.id === basketReturn.current)
                basketReturn.current = null
                if (parent) open('production', parent, false, false, false, true)
              } : undefined}
              heldDraft={draft.productionBoard && selected ? heldProduction.current.get(selected) : undefined}
              holdDraft={draft.productionBoard && selected?.productionVersion === 2 ? (draft) => {
                if (draft) heldProduction.current.set(selected, draft)
                else heldProduction.current.delete(selected)
              } : undefined}
              busy={busy}
              mutate={mutate}
              edit={open}
              startComponent={(productId) => {
                setSelected(null)
                setDraft({ productId })
                setModal('production')
              }}
            />
          )}
          {modal === 'sale-detail' && selected && (
            <>
              <h3>{selected.name}</h3>
              <Btn secondary onClick={() => window.print()}>
                Print receipt / save PDF
              </Btn>
              <p>
                {selected.date} · {selected.quantity} packages ·{' '}
                {selected.refundOf ? 'Refund' : 'Recorded sale'}
              </p>
              <div className="calculation-box">
                <p>Revenue excluding tax: {money(selected.amount)}</p>
                <p>Tax liability: {money(selected.tax || 0)}</p>
                <p>
                  Customer total:{' '}
                  {money(
                    selected.customerTotal ??
                      selected.amount + (selected.tax || 0),
                  )}
                </p>
                <p>
                  Historical cost: {money(selected.historicalCogs)} ·{' '}
                  {selected.costSource || 'legacy snapshot'}
                </p>
              </div>
              <details className="calculation-box">
                <summary>View calculation · saved tax snapshot</summary>
                {(selected.taxSnapshot || []).map((r: any) => (
                  <p key={r.id}>
                    {r.name} · {r.jurisdiction} · {r.behavior}:{' '}
                    {Number(r.taxableBase).toFixed(6)} × {r.ratePercent}% ={' '}
                    {money(r.amount)}
                  </p>
                ))}
                {!selected.taxSnapshot && (
                  <p>This legacy record has no per-rate snapshot.</p>
                )}
              </details>
              {selected.stockDeducted && !selected.refundOf && (
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={draft.restock === true}
                    onChange={(event) =>
                      change('restock', event.target.checked)
                    }
                  />
                  Physically returned goods are sellable: return all items to
                  stock at the original sale cost. Leave unchecked for refund
                  without restocking.
                </label>
              )}
              {!selected.refundOf &&
                !state.sales.some((s) => s.refundOf === selected.id) && (
                  <Btn
                    secondary
                    onClick={async () => {
                      try {
                        await mutate('refund', 'sales', {
                          id: selected.id,
                          restock: draft.restock === true,
                        })
                      } catch (e) {
                        setFormError((e as Error).message)
                      }
                    }}
                  >
                    Record full refund and reverse tax
                  </Btn>
                )}
            </>
          )}
          {modal === 'recipe-detail' && selected && (
            <RecipeDetail
              key={selected.id}
              recipe={
                state.recipes.find((r) => r.id === selected.id) || selected
              }
              workspace={state}
              ready={ready}
              canEdit={ready && ['Owner', 'Manager'].includes(role)}
              open={open}
              close={() => setModal(null)}
              save={(data) => mutate('productRecipeLink', 'products', data)}
              onReviewAllergens={mutate}
            />
          )}
          {modal === 'product-detail' && selected && (
            <ItemDetailLayout
              item={selected}
              assets={state.graphic_assets || []}
              kind="product"
              footer={
                <>
                  {selected.workflow === 'handmade' ? (
                    <p className="table-note">
                      <button
                        className="text-button"
                        onClick={() => open('product', selected)}
                      >
                        Open bill of materials
                      </button>
                      {selected.bom
                        ? ` · Version ${selected.bom.version ?? 'not recorded'}`
                        : ' · Legacy design needs review'}
                    </p>
                  ) : !['kit', 'resale'].includes(selected.workflow) ? (
                    <p className="table-note product-detail-recipe">
                      Connected recipe:{' '}
                      {recipes.find((r) => r.id === selected.recipeId)?.name ||
                        'Not linked — current recipe cost unavailable'}
                      {recipes.find((r) => r.id === selected.recipeId) && (
                        <button
                          className="text-button"
                          onClick={() =>
                            open(
                              'recipe-detail',
                              recipes.find((r) => r.id === selected.recipeId)!,
                            )
                          }
                        >
                          Open recipe
                        </button>
                      )}
                    </p>
                  ) : null}
                  <div className="button-row product-detail-toolbar item-dialog-actions">
                    <ItemDeleteButton table="products" item={selected} />
                    <div className="button-row product-detail-primary-actions">
                      <Btn secondary onClick={() => setModal(null)}>
                        Close
                      </Btn>
                      {selected.workflow === 'kit' && <Btn secondary onClick={() => openAssortment(selected.id)}>Assortment labels</Btn>}
                      {selected.workflow !== 'kit' && (
                        <Btn
                          secondary
                          onClick={() => open('label-preview', selected)}
                        >
                          Preview Label
                        </Btn>
                      )}
                      {selected.workflow !== 'kit' && (
                        <Btn
                          secondary
                          onClick={() =>
                            setDetailLabelFlow({ productId: selected.id, labelId: '' })
                          }
                        >
                          Create label
                        </Btn>
                      )}
                      {selected.workflow !== 'kit' &&
                        kitContext &&
                        state.products.some((p) => p.id === kitContext) && (
                          <Btn
                            secondary
                            onClick={() => {
                              open(
                                'product-detail',
                                state.products.find((p) => p.id === kitContext)!,
                              )
                              setKitContext(null)
                            }}
                          >
                            Back to {state.products.find((p) => p.id === kitContext)!.name}
                          </Btn>
                        )}
                      {selected.workflow !== 'kit' && (
                        <Btn onClick={() => open('product', selected)}>
                          Edit Product
                        </Btn>
                      )}
                      <ItemCopyButton table="products" item={selected} />
                      {selected.workflow !== 'resale' && (
                        <Btn
                          disabled={!ready}
                          onClick={() => open('batch', selected)}
                        >
                          {selected.workflow === 'kit' ? 'Assemble' : 'Produce'}
                        </Btn>
                      )}
                    </div>
                  </div>
                </>
              }
              photoDetails={selected.workflow !== 'kit' ? (
                <ProductMarginCard
                  product={selected}
                  cost={productCost(selected, true)}
                  workspace={state}
                />
              ) : undefined}
              lowerDetails={
                <>
                  <ProductLabelCopy
                    workspace={state}
                    product={state.products.find((product) => product.id === selected.id) || selected}
                    onReview={() => openIngredientReview(selected.id)}
                  />
                  {selected.workflow === 'kit' && <>
                    <KitIncludedProducts
                      product={selected}
                      workspace={state}
                      openProduct={(product) => {
                        setKitContext(selected.id)
                        open('product-detail', product)
                      }}
                    />
                    <div className="button-row product-detail-actions">
                      <Btn
                        disabled={
                          !ready || !['Owner', 'Manager'].includes(role)
                        }
                        onClick={() => open('product', selected)}
                      >
                        {isMixedPack(selected) ? 'Edit mixed pack' : 'Edit basket'}
                      </Btn>
                    </div>
                  </>}
                </>
              }
            >
              {selected.workflow === 'kit' ? (
                <KitCostCards
                  product={selected}
                  workspace={state}
                  canEdit={ready && ['Owner', 'Manager'].includes(role)}
                  edit={() => open('product', selected)}
                  configure={(section) => {
                    setModal(null)
                    go(
                      section === 'Categories' ? 'Products' : 'Settings',
                      section,
                    )
                  }}
                />
              ) : (
                <ProductCostCards
                  product={selected}
                  cost={productCost(selected, true)}
                  workspace={state}
                  onReviewTax={
                    ready && ['Owner', 'Manager'].includes(role)
                      ? () => {
                          setModal(null)
                          go('Settings', 'Taxes')
                        }
                      : undefined
                  }
                />
              )}
            </ItemDetailLayout>
          )}
          {modal === 'batch-detail' && selected && (
            <>
              {selected.status === 'completed' && canEditPlanner && <RecordLeftovers state={state} sourceKind="run" sourceId={selected.id} mutate={mutate} />}
              {selected.costSnapshot && (
                <details className="calculation-box">
                  <summary>View calculation · historical batch cost</summary>
                  {[
                    'ingredient',
                    'packagingCost',
                    'labor',
                    'overhead',
                    'waste',
                    'total',
                  ].map((key) => (
                    <p key={key}>
                      {key}: {money(selected.costSnapshot[key])}
                    </p>
                  ))}
                  <p>
                    Actual yield {selected.costSnapshot.actualYield} · cost per
                    item {money(selected.costSnapshot.perItem)} · cost per
                    package {money(selected.costSnapshot.perPackage)}
                  </p>
                  {selected.costSnapshot.lines.map((l: any, index: number) => (
                    <p key={index}>
                      {l.name}: {l.quantity} {l.unit} ={' '}
                      {l.normalized.toFixed(6)} {l.storageUnit} × $
                      {l.unitCost.toFixed(8)} = ${l.cost.toFixed(6)}
                    </p>
                  ))}
                </details>
              )}

              <div className="detail-stats">
                <span>
                  <small>STATUS</small>
                  <strong>{selected.status.replaceAll('_', ' ')}</strong>
                </span>
                <span>
                  <small>ACTUAL YIELD</small>
                  <strong>{selected.actualYield || selected.yield}</strong>
                </span>
                <span>
                  <small>LOCKED COST</small>
                  <strong>
                    {selected.historicalCost
                      ? money(selected.historicalCost)
                      : 'Not completed'}
                  </strong>
                </span>
              </div>
              <p>{selected.note}</p>
              {selected.usage && (
                <DataTable
                  rows={selected.usage.map((u: any) => ({
                    ...u,
                    id: u.ingredientId,
                    name: ingredients.find((i) => i.id === u.ingredientId)
                      ?.name,
                  }))}
                  columns={[
                    ['name', 'Ingredient'],
                    ['quantity', 'Used'],
                    ['unit', 'Unit'],
                    ['cost', 'Locked cost'],
                  ]}
                />
              )}
              <div className="button-row">
                <Btn
                  onClick={() =>
                    open('batch', {
                      ...selected,
                      id: '',
                      date: ovenToday(business),
                      status: 'scheduled',
                      historicalCost: undefined,
                    })
                  }
                >
                  <RefreshCw size={16} />
                  Make again
                </Btn>
                {!['completed', 'canceled'].includes(selected.status) && (
                  <Btn secondary onClick={() => open('complete', selected)}>
                    Complete batch
                  </Btn>
                )}
              </div>
            </>
          )}
          {['receive-picker', 'adjust-picker'].includes(modal || '') && (
            <div className="picker-list">
              {[
                ...ingredients,
                ...products.filter((p) => p.workflow === 'resale'),
              ].map((i) => (
                <button
                  key={i.id}
                  onClick={() =>
                    open(modal === 'receive-picker' ? 'receive' : 'adjust', {
                      ...i,
                      quantity: modal === 'receive-picker' ? 25 : -1,
                      price: 10.95,
                    })
                  }
                >
                  <Package size={19} />
                  <span>
                    <strong>{i.name}</strong>
                    <small>
                      {inventoryQuantity(i.quantity)} {i.unit} on hand
                    </small>
                  </span>
                  <ChevronRight size={16} />
                </button>
              ))}
            </div>
          )}
          {modal === 'quick' && (
            <div className="quick-modal-grid">
              {fullQuickActions.map(([name, kind]) => (
                <button key={kind} onClick={() => openDashboardCreate(kind)}>
                  <Plus size={18} />
                  {name}
                  <ChevronRight size={16} />
                </button>
              ))}
            </div>
          )}
          {(modal === 'notifications' || modal === 'allergen-review') && (
            <div className="picker-list">
              {setupIssues.map((issue) => <button type="button" key={issue.key} onClick={() => open(issue.kind, issue.item)}><TriangleAlert size={18} aria-hidden="true" /><span><strong>{issue.name}</strong><small>{issue.detail}</small></span><ChevronRight size={16} aria-hidden="true" /></button>)}
              {modal === 'allergen-review' && setupIssues.length === 0 && <p>No products need allergen review.</p>}
              {modal === 'notifications' && [
                ...low.map((i) => ({
                  name: i.name,
                  detail: `Low stock · ${inventoryQuantity(i.quantity)} ${i.unit} left`,
                  id: i.id,
                })),
                ...expiring.map((i) => ({
                  name: i.name,
                  detail: `Expires ${dateLabel(i.expires)}`,
                  id: i.id + 'exp',
                })),
              ].map((n) => (
                <button
                  key={n.id}
                  onClick={() => {
                    setModal(null)
                    go('Pantry')
                  }}
                >
                  <TriangleAlert size={18} />
                  <span>
                    <strong>{n.name}</strong>
                    <small>{n.detail}</small>
                  </span>
                  <ChevronRight size={16} />
                </button>
              ))}
            </div>
          )}
          {modal === 'search' && (
            <>
              <div className="search-field">
                <Search size={18} />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search ingredients, recipes, products…"
                />
              </div>
              <div className="picker-list">
                {[
                  ...ingredients.map((i) => ({
                    ...i,
                    kind: 'ingredient-detail',
                  })),
                  ...recipes.map((i) => ({ ...i, kind: 'recipe-detail' })),
                  ...products.map((i) => ({ ...i, kind: 'product-detail' })),
                ]
                  .filter((i) =>
                    i.name.toLowerCase().includes(search.toLowerCase()),
                  )
                  .map((i) => (
                    <button key={i.id} onClick={() => open(i.kind, i)}>
                      {i.kind === 'ingredient-detail' ||
                      i.kind === 'recipe-detail' ? (
                        <PantryPhoto
                          item={i}
                          assets={state.graphic_assets}
                          kind={
                            i.kind === 'recipe-detail' ? 'recipe' : 'pantry'
                          }
                          recipeCategories={recipeCategoryOptions}
                        />
                      ) : (
                        <Search size={16} />
                      )}
                      <span>{i.name}</span>
                      <ChevronRight size={16} />
                    </button>
                  ))}
              </div>
            </>
          )}
          {modal === 'workspace' && (
            <>
              <div className="selected-item">
                <Building2 size={28} />
                <span>
                  <strong>{business.name}</strong>
                  <small>
                    {demo
                      ? 'Private browser demo · expires after 7 days'
                      : 'Authenticated business oven'}
                  </small>
                </span>
                <CircleCheck size={20} />
              </div>
              <p className="muted">
                All pantry, recipe, production, and financial records belong to
                this business. Your demo oven is separate from other visitors’
                data.
              </p>
              <Btn onClick={() => open('signin')}>
                Manage account <ArrowRight size={16} />
              </Btn>
            </>
          )}
          {modal === 'activity' && (
            <div className="activity-list">
              {[...state.activity].reverse().map((a) => (
                <div key={a.id}>
                  <CircleCheck size={19} />
                  <span>
                    <strong>{a.name}</strong>
                    <p>{a.detail}</p>
                    <small>{dateLabel(a.date)}</small>
                  </span>
                </div>
              ))}
            </div>
          )}
          {modal === 'report' && selected && (
            <>
              <div className="button-row">
                <Btn
                  secondary
                  onClick={() =>
                    exportData(selected.name, reportRows(selected.name, state))
                  }
                >
                  <Download size={16} />
                  Export CSV
                </Btn>
              </div>
              <DataTable
                rows={reportRows(selected.name, state)}
                columns={Object.keys(
                  reportRows(selected.name, state)[0] || {
                    name: '',
                    amount: 0,
                  },
                )
                  .filter((k) => k !== 'id')
                  .map((k) => [
                    k,
                    k
                      .replace(/([A-Z])/g, ' $1')
                      .replace(/^./, (c) => c.toUpperCase()),
                  ])}
              />
            </>
          )}
          {modal === 'help' && <SupportHelper />}
        </DialogContent>
      </Dialog>
      {detailLabelFlow && <ProductLabelFlow productId={detailLabelFlow.productId} labelId={detailLabelFlow.labelId} workspace={state} onWorkspace={setState} ready={ready} role={role} onReviewAllergens={mutate} onOpenSource={open} onReviewProductIngredients={openIngredientReview} close={() => setDetailLabelFlow(null)} />}
      {ingredientReviewProduct && <Dialog open onOpenChange={(visible) => { if (!visible) setIngredientReviewId('') }}>
        <DialogContent className="app-dialog wide-dialog" onCloseAutoFocus={(event) => {
          const trigger = ingredientReviewTrigger.current
          if (trigger?.isConnected) { event.preventDefault(); trigger.focus() }
        }}>
          <DialogTitle>Ingredients &amp; allergens editor</DialogTitle>
          <DialogDescription>Review the current sources for {ingredientReviewProduct.name}.</DialogDescription>
          <ProductIngredients workspace={state} product={ingredientReviewProduct}
            onReviewAllergens={ready && ['Owner', 'Manager'].includes(role) ? mutate : undefined}
            onReviewIngredient={(item) => openIngredientReviewSource('ingredient-detail', item)}
            onReviewProduct={(product) => {
              if (product.id !== ingredientReviewId) setIngredientReviewId(product.id)
              else openIngredientReviewSource(product.workflow === 'resale' ? 'trade-product-source' : 'product', product)
            }}
            onOpenLabels={detailLabelFlow || page === 'Labels' ? undefined : () => {
              setIngredientReviewId('')
              if (ingredientReviewProduct.workflow === 'kit') openAssortment(ingredientReviewProduct.id)
              else setDetailLabelFlow({ productId: ingredientReviewProduct.id, labelId: labelsForProduct(state, ingredientReviewProduct)[0]?.id || '' })
            }} />
        </DialogContent>
      </Dialog>}

      {previewProduct && (
        <LabelPreviewDialog
          key={`${previewProduct.id}:${previewLabelId}`}
          labelId={previewLabelId || undefined}
          initialCopies={previewQueue?.items.find((entry) => entry.productId === previewProduct.id)?.quantity}
          header={previewQueue && previewQueue.items.length > 1 ? (
            <nav className="label-queue" aria-label="Products from this run">
              {previewQueue.items.map((entry, index) => {
                const item = state.products.find((p) => p.id === entry.productId)
                return item ? (
                  <button key={entry.productId} type="button" className={index === previewQueue.index ? 'btn' : 'btn secondary'} aria-current={index === previewQueue.index ? 'true' : undefined} onClick={() => { setPreviewQueue({ ...previewQueue, index }); setPreviewProduct(item) }}>
                    {item.name} × {entry.quantity}
                  </button>
                ) : null
              })}
            </nav>
          ) : undefined}
          open
          product={
            state.products.find((p) => p.id === previewProduct.id) ||
            previewProduct
          }
          workspace={state}
          ready={ready}
          role={role}
          onWorkspace={setState}
          onReviewAllergens={mutate}
          onOpenChange={(next) => {
            if (!next) {
              setPreviewProduct(null)
              setPreviewQueue(null)
            }
          }}
          onEditLabel={(id) => {
            if (modal === 'product-detail') {
              setDetailLabelFlow({ productId: previewProduct.id, labelId: id })
              setPreviewProduct(null)
              return
            }
            setLabelProduct(previewProduct.id)
            setLabelDesign(id)
            setPreviewProduct(null)
            setModal(null)
            go('Labels', 'Editor')
          }}
          onCreateLabel={() => {
            if (modal === 'product-detail') {
              setDetailLabelFlow({ productId: previewProduct.id, labelId: '' })
              setPreviewProduct(null)
              return
            }
            setLabelProduct(previewProduct.id)
            setLabelDesign('')
            setLabelCreateRequest((n) => n + 1)
            setPreviewProduct(null)
            setModal(null)
            go('Labels', 'Labels')
          }}
        />
      )}
      {sessionGate && workspaceSubject && <WorkspaceSessionGate reason={sessionGate} subject={workspaceSubject} resume={resumeWorkspace} />}
      {modal === 'sale-detail' && selected && (
        <article className="sale-receipt">
          <h1>{business.name}</h1>
          <h2>{selected.refundOf ? 'Refund receipt' : 'Sales receipt'}</h2>
          <p>
            {selected.date} · {selected.id}
          </p>
          <p>
            {selected.name} · {selected.quantity} packages
          </p>
          <p>
            Entered amount {money(selected.enteredAmount ?? selected.amount)} ·{' '}
            {selected.priceTaxMode === 'includes'
              ? 'includes tax'
              : selected.priceTaxMode === 'before'
                ? 'before tax'
                : 'per-rate tax behaviors below'}
          </p>
          <p>Revenue excluding tax: {money(selected.amount)}</p>
          {(selected.taxSnapshot || []).map((r: any) => (
            <p key={r.id}>
              {r.name} · {r.jurisdiction} · {r.ratePercent}% · {r.behavior}:{' '}
              {money(r.amount)}
            </p>
          ))}
          <p>Total tax: {money(selected.tax || 0)}</p>
          <h3>
            Customer total:{' '}
            {money(
              selected.customerTotal ?? selected.amount + (selected.tax || 0),
            )}
          </h3>
        </article>
      )}
    </div>
    </ItemDeletionProvider></ItemCopyProvider>
  )
}
function Stat({
  title,
  value,
  icon,
  foot,
  trend,
}: {
  title: string
  value: string
  icon: ReactNode
  foot: string
  trend: string
}) {
  return (
    <div className="stat-card">
      <div className="stat-title">
        {title}
        <span>{icon}</span>
      </div>
      <strong className="stat-value">{value}</strong>
      <div className="stat-foot">
        <span className="stat-trend">
          {trend === 'Revenue' || trend === 'After COGS' ? (
            <ArrowUpRight size={12} />
          ) : (
            <span className="tiny-dot" />
          )}
          {trend}
        </span>
        <span>{foot}</span>
      </div>
    </div>
  )
}
function DataTable({
  rows,
  columns,
  action,
  onRow,
}: {
  rows: Item[]
  columns: string[][]
  action?: ReactNode
  onRow?: (item: Item) => void
}) {
  return (
    <section className="panel data-panel">
      {action && <div className="table-actions">{action}</div>}
      {rows.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {columns.map(([key, label]) => (
                  <th key={key}>{label}</th>
                ))}
                {onRow && <th />}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, index) => (
                <tr key={r.id || index}>
                  {columns.map(([key]) => (
                    <td
                      key={key}
                      data-label={columns.find((c) => c[0] === key)?.[1]}
                    >
                      {[
                        'amount',
                        'price',
                        'cost',
                        'historicalCost',
                        'tax',
                        'fees',
                      ].includes(key)
                        ? money(r[key] ?? 0)
                        : typeof r[key] === 'boolean'
                          ? r[key]
                            ? 'Yes'
                            : 'No'
                          : typeof r[key] === 'number'
                            ? Number(r[key].toFixed(3))
                            : String(r[key] ?? '—').replaceAll('_', ' ')}
                    </td>
                  ))}
                  {onRow && (
                    <td>
                      <button
                        className="icon-button"
                        aria-label={'View ' + r.name}
                        onClick={() => onRow(r)}
                      >
                        <ChevronRight size={15} />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty
          title="A fresh page"
          description="New records appear here as you work. Start by adding your first one."
        />
      )}
    </section>
  )
}
function CostExplanation({
  quantity,
  unit,
  price,
  storageUnit,
  conversions = [],
}: {
  quantity: number
  unit: string
  price: number
  storageUnit: string
  conversions?: any[]
}) {
  let value = 0,
    normalized = 0,
    normalizedUnit = '',
    warning = ''
  try {
    if (!(quantity > 0) || !Number.isFinite(quantity))
      throw new Error('Enter a positive package quantity.')
    value = convert(quantity, unit, storageUnit, conversions)
    normalizedUnit = baseUnit(storageUnit, conversions)
    normalized = convert(quantity, unit, normalizedUnit, conversions)
  } catch (e) {
    warning = (e as Error).message
  }
  return (
    <div className="calculation-box">
      <span className="eyebrow">NO HIDDEN MATH</span>
      {warning ? (
        <p className="warning-text">{warning}</p>
      ) : (
        <>
          <strong>
            {quantity} {unit} for {money(price)} →{' '}
            {value.toLocaleString(undefined, { maximumFractionDigits: 6 })}{' '}
            {storageUnit} → ${(price / value).toFixed(6)} per {storageUnit}
          </strong>
          {units[unit]?.category === 'weight' && (
            <p>
              {convert(quantity || 0, unit, 'oz').toLocaleString(undefined, {
                maximumFractionDigits: 4,
              })}{' '}
              oz total · $
              {((price || 0) / convert(quantity || 1, unit, 'oz')).toFixed(6)} /
              oz
            </p>
          )}
          <details>
            <summary>How was this calculated?</summary>
            <p>
              Normalized quantity:{' '}
              {normalized.toLocaleString(undefined, {
                maximumFractionDigits: 6,
              })}{' '}
              {normalizedUnit}. Base-unit cost = {price} ÷{' '}
              {normalized.toFixed(6)} = $
              {(normalized > 0 ? price / normalized : 0).toFixed(8)} /{' '}
              {normalizedUnit}.
            </p>
          </details>
        </>
      )}
    </div>
  )
}
function RecipeCalculation({
  recipe,
  ingredients,
  onConversion,
  recipes,
}: {
  recipes?: Item[]
  recipe: Item
  ingredients: Item[]
  onConversion?: (data: any) => Promise<void>
}) {
  let c: ReturnType<typeof costBreakdown> | undefined,
    warning = ''
  let calculationLines = recipe.lines || []
  try {
    calculationLines = effectiveRecipeLines(recipe, recipes)
    c = costBreakdown(recipe, ingredients, { recipes })
  } catch (e) {
    warning = (e as Error).message
  }
  return (
    <div className="recipe-calculation">
      <details className="calculation-box">
        <summary>How was this calculated? · ingredients</summary>
        {calculationLines.map((l: any, index: number) => {
          const i = ingredients.find((i) => i.id === l.ingredientId)
          let needsConversion = false
          if (i) {
            try {
              convert(parseQuantity(l.quantity), l.unit, i.unit, i.conversions)
            } catch {
              needsConversion = true
            }
          }
          return (
            <section key={index}>
              <LineCalculation line={l} ingredient={i} />
              {needsConversion && i && onConversion && (
                <ConversionEditor
                  ingredient={i}
                  from={l.unit}
                  onSave={onConversion}
                />
              )}
            </section>
          )
        })}
      </details>
      {warning && (
        <p role="alert" className="warning-text">
          Cost unavailable: {warning}. Open “How was this calculated?” above to
          add the missing conversion.
        </p>
      )}
      {c && (
        <>
          <div>
            <span>Ingredients</span>
            <strong>{money(c.ingredient)}</strong>
          </div>
          <div>
            <span>Production supplies</span>
            <strong>{money(c.suppliesCost)}</strong>
          </div>
          <div>
            <span>Packaging</span>
            <strong>{money(c.packagingCost)}</strong>
          </div>
          <div>
            <span>Labor</span>
            <strong>{money(c.labor)}</strong>
          </div>
          <div>
            <span>Overhead</span>
            <strong>{money(c.overhead)}</strong>
          </div>
          <div>
            <span>Waste allowance</span>
            <strong>{money(c.waste)}</strong>
          </div>
          <div className="total">
            <span>Total batch cost</span>
            <strong>{money(c.total)}</strong>
          </div>
          <div>
            <span>Cost per {recipe.yieldUnit || 'item'}</span>
            <strong>{money(c.perItem)}</strong>
          </div>
          <details className="calculation-box">
            <summary>View calculation · batch cost</summary>
            <p>
              Labor = {c.laborMinutes} ÷ 60 × {c.laborRate} ={' '}
              {c.labor.toFixed(6)}
            </p>
            <p>
              Overhead method: {recipe.overheadMode || 'batch'} · configured
              amount {recipe.overhead || 0} = {c.overhead.toFixed(6)}
            </p>
            <p>
              Waste ={' '}
              {recipe.wasteMode === 'actual'
                ? 'additional recorded waste cost'
                : `(ingredients + packaging + labor + overhead) × ${recipe.wastePercent || 0}%`}{' '}
              = {c.waste.toFixed(6)}
            </p>
            <p>
              Total = {c.ingredient.toFixed(6)} + {c.suppliesCost.toFixed(6)} supplies + {c.packagingCost.toFixed(6)} +{' '}
              {c.labor.toFixed(6)} + {c.overhead.toFixed(6)} +{' '}
              {c.waste.toFixed(6)} = {c.total.toFixed(6)}
            </p>
            <p>
              Cost per finished item = {c.total.toFixed(6)} ÷ {c.actualYield} ={' '}
              {c.perItem.toFixed(6)}
            </p>
          </details>
        </>
      )}
    </div>
  )
}
function PricingSummary({
  product,
  cost,
  workspace,
  onSuggested,
}: {
  product: Item
  cost: number
  workspace: Workspace
  onSuggested?: (n: number) => void
}) {
  try {
    const c = productCosting(product, workspace),
      business = workspace.settings[0]
    const p = profitability(product, cost, business)
    const wholesale = profitability(
      product,
      cost,
      business,
      Number(product.wholesale || 0),
    )
    const target = Number(product.targetMargin ?? 65)
    const share = (value: number) =>
      p.revenueExact > 0
        ? ((value / c.packages / p.revenueExact) * 100).toFixed(2) + '%'
        : '—'
    return (
      <div className="pricing-summary">
        <div className="detail-stats">
          <span>
            <small>PACKAGE COST</small>
            <strong>{money(cost)}</strong>
          </span>
          <span>
            <small>PROFIT EXCLUDING TAX</small>
            <strong>{money(p.profit)}</strong>
          </span>
          <span>
            <small>GROSS MARGIN</small>
            <strong className={p.margin < target ? 'warning-text' : 'positive'}>
              {p.margin.toFixed(2)}%
            </strong>
          </span>
        </div>
        <div className="pricing-price-row">
          <span>
            Retail price <strong>{money(Number(product.price || 0))}</strong>
          </span>
          <span className="status blue">
            {priceTaxLabel(p.snapshot)}
          </span>
        </div>
        <div
          className="cost-bar"
          role="img"
          aria-label="Cost and profit per package"
        >
          {(
            [
              ['Ingredients', c.ingredient / c.packages, 'var(--primary)'],
              ['Production supplies', c.suppliesCost / c.packages, 'var(--olive)'],
              ['Packaging', c.packagingCost / c.packages, 'var(--info)'],
              ['Labor', c.labor / c.packages, 'var(--warning)'],
              ['Overhead', c.overhead / c.packages, 'var(--muted)'],
              ['Waste', c.waste / c.packages, 'var(--danger)'],
              ['Profit', Math.max(0, p.profit), 'var(--success)'],
            ] as [string, number, string][]
          ).map(([name, value, color]) => (
            <span
              key={name}
              title={`${name}: ${money(value)}`}
              style={{
                width: `${(value / Math.max(cost, p.revenueExact, 0.000001)) * 100}%`,
                background: color,
              }}
            />
          ))}
        </div>
        <div className="cost-bar-legend">
          {[
            ['Ingredients', 'var(--primary)'],
            ['Production supplies', 'var(--olive)'],
            ['Packaging', 'var(--info)'],
            ['Labor', 'var(--warning)'],
            ['Overhead', 'var(--muted)'],
            ['Waste', 'var(--danger)'],
            ['Profit', 'var(--success)'],
          ].map(([name, color]) => (
            <span key={name}>
              <i style={{ background: color }} />
              {name}
            </span>
          ))}
        </div>
        {p.margin < target && (
          <p className="margin-callout">
            <TriangleAlert size={17} /> Margin is {p.margin.toFixed(1)}%. Your
            target is {target}%.
          </p>
        )}
        <details className="calculation-box">
          <summary>View calculation · cost per sellable package</summary>
          {(
            [
              ['Ingredients', c.ingredient],
              ['Production supplies', c.suppliesCost],
              ['Packaging', c.packagingCost],
              ['Labor', c.labor],
              ['Overhead', c.overhead],
              ['Waste allowance', c.waste],
            ] as [string, number][]
          ).map(([name, value]) => (
            <p key={name}>
              {name}: batch {money(value)} ÷ {c.packages} packages ={' '}
              <strong>{money(value / c.packages)}</strong> · {share(value)} of
              pre-tax revenue
            </p>
          ))}
          {c.supplies.some((l: Item) => c.packaging.some((p: Item) => p.ingredientId === l.ingredientId)) && <FormErrorNotice>Review duplicate usage: the same inventory item appears in production supplies and product packaging. Both quantities are charged; confirm they represent separate usage.</FormErrorNotice>}
          {c.packaging.map((l: any, index: number) => (
            <p key={index}>
              {l.name}: {l.inventoryQuantity} {l.storageUnit} × $
              {l.unitCost.toFixed(8)} = ${l.cost.toFixed(6)} per batch
            </p>
          ))}
          <p>
            Batch {money(c.total)} ÷ yield {c.actualYield} = {money(c.perItem)}{' '}
            per finished item × {c.unitsPerPackage} items ={' '}
            <strong>{money(c.perPackage)} per package</strong>.
          </p>
          <p>
            Gross profit = {p.revenueExact.toFixed(6)} pre-tax revenue −{' '}
            {cost.toFixed(6)} cost = {p.profit.toFixed(6)}. Margin = profit ÷
            pre-tax revenue × 100.
          </p>
          <p>
            Wholesale: entered {money(Number(product.wholesale || 0))} · pre-tax
            revenue {money(wholesale.revenue)} · profit{' '}
            {money(wholesale.profit)} · margin {wholesale.margin.toFixed(2)}%.
          </p>
          <p>
            Net profit also depends on period operating expenses and processing
            fees; review Finances for net profit.
          </p>
        </details>
        <div className="calculation-box">
          <strong>
            {target}% target margin → {money(p.suggested)} suggested entered
            price
          </strong>
          <p>
            Pre-tax target price = {cost.toFixed(6)} ÷ (1 − {target / 100}).
            Inclusive tax multiplier = {p.divisor.toFixed(8)}.
          </p>
          {Number(product.targetFoodCost) > 0 && (
            <p>
              Target food-cost price = ingredient cost per package{' '}
              {(c.ingredient / c.packages).toFixed(6)} ÷{' '}
              {Number(product.targetFoodCost) / 100} × inclusive multiplier ={' '}
              {money(
                (c.ingredient /
                  c.packages /
                  (Number(product.targetFoodCost) / 100)) *
                  p.divisor,
              )}
            </p>
          )}
          {onSuggested && (
            <button
              type="button"
              className="text-button"
              onClick={() => onSuggested(Math.ceil(p.suggested * 100) / 100)}
            >
              Use suggested price
            </button>
          )}
        </div>
        <TaxPreview
          product={product}
          business={business}
          amount={Number(product.price || 0)}
        />
      </div>
    )
  } catch (e) {
    return (
      <div className="pricing-summary">
        <p role="alert" className="warning-text">
          Pricing unavailable: {(e as Error).message}
        </p>
      </div>
    )
  }
}
