import { saleableLeftover } from '@/lib/leftovers'
import { OvenReportAction } from './oven-report-action'
import { FormErrorNotice } from './form-error-notice'
import { withWorkspaceIdentity } from '@/lib/identity-session'
import { useEditorLeaveGuard } from '@/lib/editor-checkpoint'
import { useWorkspaceFilter } from '@/lib/use-workspace-filter'
import { RecordLink, purchaseTransactions } from './linked-purchase-records'
import { customerMessage } from '@/lib/customer-message'
import { FinanceDashboard } from './finance-dashboard'
import { bookAccounts } from '@/lib/checkbook'
import {
  editableReceipt,
  receiptTotals,
  receiptBusinessTotal,
  receiptTaxAllocation,
  receiptLineCents,
  receiptCents,
  receiptBusinessAllocations,
  receiptAllocationIssues,
  receiptLineIssues,
} from '@/lib/receipt-totals'
import { AddItemDialog } from './add-item-dialog'
import { ovenToday, ovenTimestamp } from '@/lib/oven-dates'
import {
  inventoryGroups,
  purchasableInventory,
} from '@/lib/purchased-inventory'
import { ProductLinkImport } from './product-link-import'
import { InventoryProductFields } from './inventory-product-fields'
import { FabricFields } from './fabric-fields'
import { ReceiptDocumentPreview } from './receipt-document-preview'
import { fabricUnitOptions, isFabric, supportsExpiry } from '@/lib/fabric'
import {
  receiptReadingLabel,
  receiptFileEndpoint,
} from '../lib/receipt-document'
import { CardDisclosure } from './ui/card'
import {
  useState,
  useEffect,
  useRef,
  type Dispatch,
  type SetStateAction,
  type ReactNode,
} from 'react'
import {
  Upload,
  Camera,
  Plus,
  FileText,
  Download,
  Check,
  RotateCw,
  ZoomIn,
  ZoomOut,
  Crop,
  Users,
  Receipt,
  ArrowRight,
  X,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import {
  money,
  csv,
  ingredientUnits,
  unitLabel,
  calculateTax,
  isMixedPack,
  priceTaxLabel,
  saleTaxReviewKey,
  applicableTaxes,
  type Item,
  type Workspace,
} from '@/lib/domain'
import {
  consignmentMath,
  consignmentBalance,
  duplicateReceipts,
  expenseCategories,
} from '@/lib/finance'
import './finance-workspace.css'
const freshLine = () => ({
  allocation: 'unreviewed',
  description: '',
  quantity: null,
  unit: '',
  amount: null,
  amountMode: 'direct',
  enteredAmount: null,
  decision: '',
  category: '',
})
const names: Record<string, string> = {
  transfer: 'Transfer between business accounts',
  contribution: 'Record owner contribution',
  draw: 'Record owner draw',
  expense: 'Record an expense',
  bill: 'Record a vendor bill',
  vendorPayment: 'Record vendor payment',
  consignorSave: 'Add consignor',
  consignmentReceive: 'Receive consignment items',
  consignmentSale: 'Record consignment sale',
  consignmentPayout: 'Create payout',
  financeReverse: 'Correct a transaction',
  consignmentRefund: 'Refund consignment sale',
  simpleSale: 'Record a sale',
  financeReconcile: 'Reconcile record',
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  )
}
function exportRows(name: string, rows: Item[]) {
  const a = document.createElement('a'),
    url = URL.createObjectURL(
      new Blob([csv(rows)], { type: 'text/csv;charset=utf-8' }),
    )
  a.href = url
  a.download = name + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
function Badge({ confidence }: { confidence?: number }) {
  return (
    <span
      className={
        'badge ' +
        (confidence == null || confidence < 0.6
          ? 'warning'
          : confidence < 0.85
            ? 'warning'
            : 'success')
      }
    >
      {confidence == null
        ? 'Needs review'
        : confidence >= 0.85
          ? 'Reader confidence: high'
          : confidence >= 0.6
            ? 'Reader confidence: medium'
            : '! Needs review'}
    </span>
  )
}
export function FinanceWorkspace({
  workspace: w,
  onWorkspace,
  section,
  ready,
  loadError,
  role,
  initialEntry,
  onEntryOpened,
  onCreatePantryItem,
  onNavigate,
}: {
  workspace: Workspace
  onWorkspace: Dispatch<SetStateAction<Workspace>>
  section: string
  loadError?: string
  ready: boolean
  role: string
  initialEntry?: string
  onEntryOpened?: () => void
  onCreatePantryItem?: (kind: 'ingredient' | 'packaging') => void
  onNavigate?: (section: string) => void
}) {
  const saleProducts = w.products.filter((product) => saleableLeftover(product, ovenToday(w.settings[0])) && product.unpackagedOutput !== true &&
    (product.workflow !== 'kit' || (isMixedPack(product) && product.status === 'active' && !product.archived)))
  const [tab, setTab] = useState('Consignors'),
    [receipt, setReceipt] = useState<Item | null>(null),
    [reviewFilter, setReviewFilter] = useWorkspaceFilter(
      'receiptReview',
      '',
      section === 'Receipt inbox',
    ),
    [receiptSearch, setReceiptSearch] = useWorkspaceFilter(
      'receiptSearch',
      '',
      section === 'Receipt inbox',
    ),
    [receiptFrom, setReceiptFrom] = useWorkspaceFilter(
      'receiptFrom',
      '',
      section === 'Receipt inbox',
    ),
    [receiptTo, setReceiptTo] = useWorkspaceFilter(
      'receiptTo',
      '',
      section === 'Receipt inbox',
    ),
    [localReceiptFile, setLocalReceiptFile] = useState<File | null>(null),
    [modal, setModal] = useState(''),
    [draft, setDraft] = useState<Record<string, any>>({}),
    [review, setReview] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [message, setMessage] = useState(''),
    [statement, setStatement] = useState<Item | null>(null),
    [journal, setJournal] = useState<Item | null>(null),
    [exportType, setExportType] = useState('Current tab'),
    [picker, setPicker] = useState(false),
    [uploadOpen, setUploadOpen] = useState(false)
  const needsReviewOnly = reviewFilter === '1'
  const setNeedsReviewOnly = (value: boolean) =>
    setReviewFilter(value ? '1' : '')
  const entryDrafts = useRef<
    Record<string, { action: string; data: Record<string, any> }>
  >({})
  const activeType = useRef('')
  const saving = useRef(false)
  const backgroundDraft = useRef<Promise<Item | undefined> | null>(null)
  useEffect(() => {
    if (initialEntry) {
      if (initialEntry.startsWith('receipt:'))
        setReceipt(
          w.receipt_extractions?.find((r) => r.id === initialEntry.slice(8)) ||
            null,
        )
      else if (initialEntry === 'purchaseManual') {
        void run('receiptManual', {}, false).then((result) => {
          if (result) setReceipt(result.receipt_extractions.at(-1) || null)
        })
      } else if (initialEntry === 'receiptUpload') setUploadOpen(true)
      else if (initialEntry === 'transaction') setPicker(true)
      else if (initialEntry === 'sale')
        open('simpleSale', {
          saleLines: [
            {
              productId: saleProducts[0]?.id || '',
              quantity: 1,
              amount: saleProducts[0]?.price || 0,
              discounts: 0,
            },
          ],
          channel: 'Farmers market',
          fees: 0,
          requestId: crypto.randomUUID(),
        })
      else open('financeEntry', { kind: initialEntry })
      onEntryOpened?.()
    }
  }, [initialEntry])
  const canWrite = ready && ['Owner', 'Manager'].includes(role)
  const today = () => ovenToday(w.settings[0])
  const receipts = [...(w.receipt_extractions || [])].sort(
      (a, b) =>
        String(b.date || '').localeCompare(String(a.date || '')) ||
        String(b.createdAt || '').localeCompare(String(a.createdAt || '')),
    ),
    owners = w.consignors || [],
    items = w.consignment_items || [],
    sales = w.consignment_sales || [],
    payouts = w.consignment_payouts || [],
    transactions = w.finance_transactions || []
  const transactionReceipt = (transaction: Item) =>
    receipts.find(
      (r) =>
        r.id === transaction.receiptId ||
        r.matchedTransactionId === transaction.id,
    )
  async function request(
    action: string,
    data: Record<string, any> = {},
    publish = true,
  ) {
    const scope = w.settings[0]?.labelEditorScope
    const response = await withWorkspaceIdentity(() => fetch('/api/workspace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(scope ? { 'X-Workspace-Editor-Scope': scope } : {}) },
        body: JSON.stringify({ action, data }),
      })),
      result = response.headers
        .get('content-type')
        ?.includes('application/json')
        ? await response.json()
        : {
            error:
              'The server returned an access or error page. Sign in and retry.',
          }
    if (!response.ok || !result.workspace)
      throw new Error(result.error || 'Unable to save. Please try again.')
    if (publish) onWorkspace(result.workspace)
    return result.workspace as Workspace
  }
  async function saveBackgroundDraft(data: Item) {
    if (!canWrite || saving.current || backgroundDraft.current) return
    const before = receipts.find((item) => item.id === data.id)
    const pending = request('receiptDraft', data, false).then((result) => {
      const saved = result.receipt_extractions.find(
        (item) => item.id === data.id,
      )
      if (saved && before) {
        // Merge just this receipt. A delayed draft response must not replace
        // unrelated workspace changes or the snapshot driving the editor.
        onWorkspace((current) => {
          if (!current.receipt_extractions?.includes(before)) return current
          return {
            ...current,
            receipt_extractions: current.receipt_extractions.map((item) =>
              item === before ? saved : item,
            ),
          }
        })
      }
      return saved
    })
    backgroundDraft.current = pending
    try {
      return await pending
    } finally {
      if (backgroundDraft.current === pending) backgroundDraft.current = null
    }
  }
  async function run(
    action: string,
    data: Record<string, any> = {},
    close = true,
  ) {
    if (!canWrite || saving.current) return
    saving.current = true
    setBusy(true)
    setError('')
    setMessage('')
    try {
      // Explicit actions use the current draft and must run after an older write.
      await backgroundDraft.current?.catch(() => undefined)
      const result = await request(action, data)
      if (close) {
        delete entryDrafts.current[activeType.current]
        setModal('')
        setReceipt(null)
        setUploadOpen(false)
        setReview(false)
      }
      setMessage(
        action === 'receiptDraft'
          ? 'Draft saved. Nothing has been posted.'
          : action === 'receiptPost'
            ? 'Receipt posted.'
            : 'Saved successfully.',
      )
      return result
    } catch (e) {
      // A lost response may follow a committed transaction. Read its status before presenting a retry.
      if (['receiptPost', 'receiptMatch'].includes(action)) {
        try {
          const response = await fetch('/api/workspace', {
            credentials: 'same-origin',
          })
          if (
            response.ok &&
            response.headers.get('content-type')?.includes('application/json')
          ) {
            const refreshed = await response.json()
            const saved = refreshed.workspace?.receipt_extractions?.find(
              (item: Item) => item.id === data.id,
            )
            if (saved && ['posted', 'attached'].includes(saved.status)) {
              onWorkspace(refreshed.workspace)
              setReceipt(null)
              setMessage(
                saved.status === 'posted'
                  ? 'Receipt is confirmed. Its existing expense and stock effects were not repeated.'
                  : 'Receipt is attached to the existing purchase. No additional expense or stock was recorded.',
              )
              return refreshed.workspace as Workspace
            }
          }
        } catch {
          /* Keep the editable draft; the next confirmation is also safe to retry by receipt id. */
        }
      }
      setError(
        e instanceof Error
          ? customerMessage(e)
          : 'Unable to save. The draft is preserved. Reopen the receipt to check its status before retrying.',
      )
    } finally {
      saving.current = false
      setBusy(false)
    }
  }
  async function upload(file: File) {
    if (!canWrite || saving.current) return
    if (!/\.(pdf|png|jpe?g|heic|heif)$/i.test(file.name)) {
      setError(
        'Unsupported receipt format. Choose PDF, JPEG, PNG or HEIC/HEIF. Your current draft is unchanged.',
      )
      return
    }
    if (file.size > 4 * 1024 * 1024) {
      setError(
        'Choose a receipt up to 4 MiB. Larger originals must be split before upload.',
      )
      return
    }
    saving.current = true
    setBusy(true)
    setError('')
    setMessage('Uploading receipt…')
    setLocalReceiptFile(file)
    setReceipt({
      id: 'uploading',
      name: file.name,
      status: 'draft',
      fileHash: 'local-preview',
      previewMime: file.type,
      extractionStatus: 'manual',
      lines: [],
    })
    try {
      const body = new FormData()
      body.set('file', file)
      const response = await fetch('/api/workspace?receiptUpload=1', {
          method: 'POST',
          body,
        }),
        result = response.headers
          .get('content-type')
          ?.includes('application/json')
          ? await response.json()
          : {
              error:
                'The server returned an access or error page. Sign in and retry.',
            }
      if (!response.ok)
        throw new Error(result.error || 'Receipt upload failed.')
      const saved = result.receipt
      setReceipt(saved)
      setLocalReceiptFile(null)
      onWorkspace({
        ...w,
        receipt_extractions: [
          ...receipts.filter((r) => r.id !== saved.id),
          saved,
        ],
      })
      if (saved.extractionStatus !== 'manual') {
        setReceipt({ ...saved, extractionStatus: 'processing' })
        setMessage('Reading receipt…')
        const result = await request('receiptExtract', { id: saved.id })
        const extracted = result.receipt_extractions.find(
          (r) => r.id === saved.id,
        )
        if (!extracted)
          throw new Error(
            'The reader did not return the receipt draft. Reopen the saved original and retry.',
          )
        setReceipt(extracted)
        setMessage(receiptReadingLabel(extracted))
      } else
        setMessage(
          'Original saved. Receipt reading is unavailable; enter details manually.',
        )
    } catch (e) {
      setError(
        e instanceof Error
          ? customerMessage(e)
          : 'Receipt upload or reading failed. The saved original remains in your inbox.',
      )
      setReceipt((r) =>
        r && r.id !== 'uploading'
          ? {
              ...r,
              extractionStatus: 'failed',
              extractionMessage:
                'Reading did not finish. Retry reading or enter details manually; your original is preserved.',
            }
          : r
            ? { ...r, extractionStatus: 'upload_failed' }
            : r,
      )
    } finally {
      saving.current = false
      setBusy(false)
    }
  }
  function open(action: string, initial: Record<string, any> = {}) {
    activeType.current =
      action === 'simpleSale'
        ? 'sale'
        : action === 'financeEntry'
          ? initial.kind || ''
          : action
    setModal(action)
    setReview(false)
    setError('')
    setDraft({
      requestId: crypto.randomUUID(),
      date: today(),
      method: 'Bank transfer',
      commissionType: 'percentage',
      commissionRate: 10,
      quantity: 1,
      feeBearer: 'business',
      category: 'Miscellaneous expense',
      ...initial,
    })
  }
  const input = (
    key: string,
    label: string,
    type = 'text',
    extra: Record<string, any> = {},
  ) => (
    <Field label={label}>
      <input
        type={type}
        value={draft[key] ?? ''}
        onChange={(e) => {
          setReview(false)
          setDraft({ ...draft, [key]: e.target.value })
        }}
        {...extra}
      />
    </Field>
  )
  const select = (
    key: string,
    label: string,
    options: { id: string; name: string }[],
    change?: (value: string) => void,
  ) => (
    <Field label={label}>
      <select
        value={draft[key] || ''}
        onChange={(e) => {
          setReview(false)
          setDraft({ ...draft, [key]: e.target.value })
          change?.(e.target.value)
        }}
      >
        <option value="">Choose…</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </Field>
  )
  const chooseOwner = (id: string) => {
    const o = owners.find((o) => o.id === id)
    setDraft((d) => ({
      ...d,
      consignorId: id,
      commissionType: o?.commissionType || 'percentage',
      commissionRate: o?.commissionRate ?? 10,
      amount: consignmentBalance(w, id),
      saleIds: undefined,
    }))
  }
  let math: ReturnType<typeof consignmentMath> | undefined,
    mathError = ''
  if (modal === 'consignmentSale')
    try {
      math = consignmentMath(draft)
    } catch (e) {
      mathError = e instanceof Error ? e.message : ''
    }
  const periodSales = sales.filter(
      (s) => s.date?.slice(0, 7) === today().slice(0, 7),
    ),
    owed = owners.reduce((a, o) => a + consignmentBalance(w, o.id), 0)
  const uploadPanel = (
    <>
      <div
        className="panel action-banner finance-upload"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          if (e.dataTransfer.files[0]) void upload(e.dataTransfer.files[0])
        }}
      >
        <div className="action-banner-icon">
          <Receipt size={24} />
        </div>
        <div className="action-banner-copy">
          <h2>Keep receipts with your records.</h2>
          <p>
            Upload an original, review the extracted details, then confirm.
            Nothing posts until you approve it.
          </p>
          <small>
            JPG, PNG, HEIC or PDF · up to 4 MiB · up to 20 PDF pages · private
            originals
          </small>
          <small>
            Receipt reading uses Google via Netlify. Document contents are sent
            for processing and incur metered usage. Up to 10 readings per oven
            per day; 3 per receipt.
          </small>
        </div>
        <div className="button-row action-banner-actions">
          <label className="btn">
            <Upload size={17} /> Upload receipt
            <input
              aria-label="Upload receipt"
              type="file"
              accept=".jpg,.jpeg,.png,.heic,.heif,.pdf"
              disabled={!canWrite || busy}
              onChange={(e) => {
                if (e.target.files?.[0]) void upload(e.target.files[0])
                e.target.value = ''
              }}
              className="sr-only"
            />
          </label>
          <label className="btn secondary">
            <Camera size={17} /> Take photo
            <input
              aria-label="Take receipt photo"
              type="file"
              accept="image/*"
              capture="environment"
              disabled={!canWrite || busy}
              className="sr-only"
              onChange={(e) => {
                if (e.target.files?.[0]) void upload(e.target.files[0])
              }}
            />
          </label>
          <button
            className="btn secondary"
            disabled={!canWrite || busy}
            onClick={async () => {
              const result = await run('receiptManual', {}, false)
              if (result) setReceipt(result.receipt_extractions.at(-1) || null)
            }}
          >
            Add manually
          </button>
        </div>
      </div>
    </>
  )
  return (
    <div className="finance-workspace">
      {error && !modal && section !== 'Upload receipt' && !receipt && (
        <FormErrorNotice message={error} />
      )}
      {message && (
        <p className="finance-feedback" role="status">
          {message}
        </p>
      )}
      {section === 'Upload receipt' ? (
        <Dialog
          open={uploadOpen}
          onOpenChange={(open) => {
            if (!busy) setUploadOpen(open)
          }}
        >
          <DialogContent
            className="finance-dialog finance-upload-dialog"
            onCloseAutoFocus={(event) => {
              event.preventDefault()
              document
                .querySelector<HTMLButtonElement>('.book-actions button')
                ?.focus({ preventScroll: true })
            }}
          >
            <DialogHeader>
              <DialogTitle>Upload receipt</DialogTitle>
              <DialogDescription>
                Upload and review a receipt without leaving this page. Nothing
                posts until you confirm.
              </DialogDescription>
            </DialogHeader>
            {error && <FormErrorNotice message={error} />}
            {uploadPanel}
            <button
              className="btn secondary"
              disabled={busy}
              onClick={() => setUploadOpen(false)}
            >
              Cancel
            </button>
          </DialogContent>
        </Dialog>
      ) : section === 'Overview' ? (
        <FinanceDashboard
          workspace={w}
          ready={ready}
          loadError={loadError}
          canWrite={canWrite}
          onReceipt={(record) => setReceipt(structuredClone(record))}
          onReconcile={(record) =>
            open('financeReconcile', {
              id: record.id,
              name: record.name,
              amount: Math.abs(record.amount),
            })
          }
          onNavigate={(section) => onNavigate?.(section)}
          onAction={(kind) =>
            kind === 'sale'
              ? open('simpleSale', {
                  saleLines: [
                    {
                      productId: saleProducts[0]?.id || '',
                      quantity: 1,
                      amount: saleProducts[0]?.price || 0,
                      discounts: 0,
                    },
                  ],
                  fees: 0,
                  channel: 'Farmers market',
                })
              : open('financeEntry', { kind })
          }
        />
      ) : section === 'Receipt inbox' ? (
        <>
          <div className="panel">
            <div className="panel-heading">
              <div>
                <h2>Receipt inbox</h2>
                {ready && (
                  <OvenReportAction kind="purchases" today={ovenToday(w.settings?.[0])}
                    from={receiptFrom} to={receiptTo} scope={w.settings?.[0]?.labelEditorScope} />
                )}
                <div className="book-filters">
                  <Field label="Search receipts">
                    <input
                      value={receiptSearch}
                      onChange={(e) => setReceiptSearch(e.target.value)}
                      placeholder="Supplier or receipt reference"
                    />
                  </Field>
                  <Field label="From">
                    <input
                      type="date"
                      value={receiptFrom}
                      onChange={(e) => setReceiptFrom(e.target.value)}
                    />
                  </Field>
                  <Field label="To">
                    <input
                      type="date"
                      value={receiptTo}
                      onChange={(e) => setReceiptTo(e.target.value)}
                    />
                  </Field>
                </div>
                <p>
                  <button
                    className="btn secondary"
                    aria-pressed={needsReviewOnly}
                    onClick={() => setNeedsReviewOnly(!needsReviewOnly)}
                  >
                    {needsReviewOnly
                      ? 'Show all receipts'
                      : `Needs review (${receipts.filter((r) => r.status === 'draft').length})`}
                  </button>
                </p>
              </div>
            </div>
            {!receipts.length ? (
              <p className="finance-empty">
                Drop your first receipt above, or enter one manually.
              </p>
            ) : (
              <div className="finance-list">
                {[...receipts]
                  .filter(
                    (r) =>
                      (!needsReviewOnly || r.status === 'draft') &&
                      (!receiptFrom || r.date >= receiptFrom) &&
                      (!receiptTo || r.date <= receiptTo) &&
                      `${r.vendor || r.name} ${r.receiptNumber || ''}`
                        .toLowerCase()
                        .includes(receiptSearch.toLowerCase()),
                  )
                  .map((r) => (
                    <button
                      className="finance-list-row finance-list-row--receipt"
                      key={r.id}
                      onClick={() => {
                        setError('')
                        setReceipt(structuredClone(r))
                      }}
                    >
                      <FileText />
                      <span>
                        <strong>{r.vendor || r.name}</strong>
                        <small>
                          {r.date || 'Date needs review'} ·{' '}
                          {r.receiptNumber || receiptReadingLabel(r)}
                        </small>
                      </span>
                      <strong>
                        {receiptBusinessTotal(r) == null
                          ? 'Not extracted'
                          : money(receiptBusinessTotal(r)!)}
                      </strong>
                      <span
                        className={
                          'badge ' +
                          (r.status === 'posted' ? 'success' : 'warning')
                        }
                      >
                        {r.status === 'posted'
                          ? '✓ Posted'
                          : r.status === 'cancelled'
                            ? 'Cancelled'
                            : '! Draft'}
                      </span>
                      <ArrowRight size={17} />
                    </button>
                  ))}
              </div>
            )}
            {!!receipts.length &&
              !receipts.some(
                (r) =>
                  (!needsReviewOnly || r.status === 'draft') &&
                  (!receiptFrom || r.date >= receiptFrom) &&
                  (!receiptTo || r.date <= receiptTo) &&
                  `${r.vendor || r.name} ${r.receiptNumber || ''}`
                    .toLowerCase()
                    .includes(receiptSearch.toLowerCase()),
              ) && (
                <p className="finance-empty">
                  No receipts match these filters.
                </p>
              )}
            <p className="panel-note">
              Email forwarding is not connected. Upload files or use your phone
              camera.
            </p>
          </div>
        </>
      ) : section === 'Consignment' ? (
        <>
          <section className="stat-grid">
            {[
              [
                'Sales this month',
                periodSales.reduce((a, s) => a + s.merchandise, 0),
              ],
              [
                'Commission this month',
                periodSales.reduce((a, s) => a + s.commission, 0),
              ],
              ['Owed to consignors', owed],
              [
                'Consignors awaiting payout',
                owners.filter((o) => consignmentBalance(w, o.id) > 0).length,
              ],
            ].map(([label, value], i) => (
              <article className="stat-card" key={label}>
                <span>{label}</span>
                <strong>{i === 3 ? value : money(Number(value))}</strong>
                <small>
                  {i < 2 ? 'Current calendar month' : 'All outstanding records'}
                </small>
              </article>
            ))}
          </section>
          <div className="page-tabs">
            {[
              'Consignors',
              'Consignment items',
              'Sales',
              'Payouts',
              'Statements',
              'Settings',
            ].map((t) => (
              <button
                key={t}
                className={tab === t ? 'active' : ''}
                onClick={() => setTab(t)}
              >
                {t}
              </button>
            ))}
          </div>
          <div className="toolbar">
            <h2>{tab}</h2>
            <div className="button-row">
              <button
                className="btn secondary"
                onClick={() =>
                  exportRows(
                    'consignment-' + tab.toLowerCase(),
                    tab === 'Consignors'
                      ? owners.map((o) => ({
                          ...o,
                          balance: consignmentBalance(w, o.id),
                        }))
                      : tab === 'Consignment items'
                        ? items
                        : tab === 'Sales'
                          ? sales
                          : payouts,
                  )
                }
              >
                <Download size={16} /> Export CSV
              </button>
              {tab !== 'Settings' && (
                <button
                  className="btn"
                  disabled={!canWrite}
                  onClick={() =>
                    open(
                      tab === 'Consignors'
                        ? 'consignorSave'
                        : tab === 'Consignment items'
                          ? 'consignmentReceive'
                          : tab === 'Sales'
                            ? 'consignmentSale'
                            : 'consignmentPayout',
                    )
                  }
                >
                  <Plus size={16} />
                  {tab === 'Consignors'
                    ? 'Add consignor'
                    : tab === 'Consignment items'
                      ? 'Receive items'
                      : tab === 'Sales'
                        ? 'Record consignment sale'
                        : 'Create payout'}
                </button>
              )}
            </div>
          </div>
          <div className="panel">
            {tab === 'Consignors' ? (
              owners.length ? (
                <div className="finance-list">
                  {owners.map((o) => (
                    <div className="finance-list-row" key={o.id}>
                      <Users />
                      <span>
                        <strong>{o.name}</strong>
                        <small>
                          {o.businessName || o.email || 'Consignor'} ·{' '}
                          {o.commissionType === 'fixed'
                            ? money(o.commissionRate) + ' per item'
                            : o.commissionRate + '% commission'}
                        </small>
                      </span>
                      <strong>{money(consignmentBalance(w, o.id))} owed</strong>
                      <button
                        className="btn secondary"
                        onClick={() => open('consignorSave', o)}
                      >
                        Edit
                      </button>
                      <button
                        className="btn"
                        disabled={!canWrite || consignmentBalance(w, o.id) <= 0}
                        onClick={() =>
                          open('consignmentPayout', {
                            consignorId: o.id,
                            amount: consignmentBalance(w, o.id),
                            method: o.method || 'Bank transfer',
                          })
                        }
                      >
                        Pay consignor
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="finance-empty">
                  Add the maker who owns the goods. We calculate your commission
                  and what you owe.
                </p>
              )
            ) : tab === 'Consignment items' ? (
              items.length ? (
                <div className="finance-list">
                  {items.map((i) => (
                    <div className="finance-list-row" key={i.id}>
                      <span>
                        <strong>{i.name}</strong>
                        <small>
                          {owners.find((o) => o.id === i.consignorId)?.name} ·{' '}
                          {i.received} received · {i.sold} sold · {i.returned}{' '}
                          returned
                        </small>
                      </span>
                      <strong>{i.available} available</strong>
                      <span>{money(i.price)}</span>
                      <button
                        className="btn secondary"
                        disabled={!canWrite}
                        onClick={() =>
                          open('consignmentReceive', {
                            itemId: i.id,
                            consignorId: i.consignorId,
                            price: i.price,
                            movement: 'return',
                          })
                        }
                      >
                        Return items
                      </button>
                      <button
                        className="btn"
                        disabled={!canWrite || !i.available}
                        onClick={() => {
                          const o = owners.find((o) => o.id === i.consignorId)
                          open('consignmentSale', {
                            itemId: i.id,
                            gross: i.price,
                            commissionType: o?.commissionType,
                            commissionRate: o?.commissionRate,
                          })
                        }}
                      >
                        Record sale
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="finance-empty">
                  Receive goods without adding their value to your own inventory
                  assets.
                </p>
              )
            ) : tab === 'Sales' ? (
              sales.length ? (
                <div className="finance-list">
                  {sales.map((s) => (
                    <div className="finance-list-row" key={s.id}>
                      <span>
                        <strong>{s.name}</strong>
                        <small>
                          {s.date} · {s.quantity} sold ·{' '}
                          {owners.find((o) => o.id === s.consignorId)?.name}
                        </small>
                      </span>
                      <span>
                        Sales {money(s.merchandise)}
                        <small>
                          Commission {money(s.commission)} · tax {money(s.tax)}
                        </small>
                      </span>
                      <strong>{money(s.payable - s.paid)} remaining</strong>
                      <span
                        className={
                          'badge ' +
                          (s.status === 'paid' ? 'success' : 'warning')
                        }
                      >
                        {s.status.replace('_', ' ')}
                      </span>
                      <button
                        className="btn secondary"
                        onClick={() =>
                          setJournal(
                            w.journals?.find((j) => j.sourceId === s.id) ||
                              null,
                          )
                        }
                      >
                        View calculation
                      </button>
                      {!s.refundOf &&
                        !sales.some((r) => r.refundOf === s.id) && (
                          <button
                            className="btn secondary"
                            disabled={!canWrite}
                            onClick={() =>
                              open('consignmentRefund', {
                                id: s.id,
                                name: s.name,
                                amount: s.merchandise + s.tax,
                              })
                            }
                          >
                            Refund sale
                          </button>
                        )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="finance-empty">
                  Your consignment sales appear here. Only your retained
                  commission counts as income.
                </p>
              )
            ) : tab === 'Settings' ? (
              <>
                <h3>Consignment reports</h3>
                <div className="button-row">
                  <Field label="Report">
                    <select
                      value={exportType}
                      onChange={(e) => setExportType(e.target.value)}
                    >
                      {[
                        'Current tab',
                        'Sales by consignor',
                        'Commission income',
                        'Unpaid balances',
                        'Payout history',
                        'Sales by channel',
                      ].map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </Field>
                  <button
                    className="btn secondary"
                    onClick={() =>
                      exportRows(
                        'consignment-report',
                        exportType === 'Payout history'
                          ? payouts
                          : exportType === 'Unpaid balances'
                            ? owners.map((o) => ({
                                id: o.id,
                                name: o.name,
                                balance: consignmentBalance(w, o.id),
                              }))
                            : exportType === 'Sales by channel'
                              ? channelRows(w)
                              : owners.map((o) => ({
                                  id: o.id,
                                  name: o.name,
                                  grossSales: sales
                                    .filter((s) => s.consignorId === o.id)
                                    .reduce((a, s) => a + s.merchandise, 0),
                                  commission: sales
                                    .filter((s) => s.consignorId === o.id)
                                    .reduce((a, s) => a + s.commission, 0),
                                  owed: consignmentBalance(w, o.id),
                                })),
                      )
                    }
                  >
                    Download CSV
                  </button>
                </div>
                <h3>Clear agreements, transparent payouts</h3>
                <p>
                  Set each consignor’s default commission on their record. Each
                  sale can override it. Processing fees stay with your business
                  unless you record an explicit agreement to pass them on or
                  share them.
                </p>
                <p>
                  Consignment stock is tracked separately from your owned pantry
                  inventory. Payouts reduce the amount owed; they are not
                  operating expenses.
                </p>
              </>
            ) : payouts.length ? (
              <div className="finance-list">
                {payouts.map((p) => (
                  <div className="finance-list-row" key={p.id}>
                    <span>
                      <strong>{p.name}</strong>
                      <small>
                        {p.date} · {p.method} · {p.reference || 'No reference'}
                      </small>
                    </span>
                    <strong>{money(p.amount)}</strong>
                    <button
                      className="btn secondary"
                      onClick={() => setStatement(p)}
                    >
                      View / download statement
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="finance-empty">
                Confirmed payouts create a permanent statement for you and the
                consignor.
              </p>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="panel">
            <div className="panel-heading">
              <div>
                <h2>Balances from posted records</h2>
                <p>
                  Recorded liabilities and equity. Opening balances and all
                  business activity must be entered for a complete balance
                  sheet.
                </p>
              </div>
              <button
                className="btn secondary"
                onClick={() =>
                  exportRows('posted-account-balances', postedBalances(w))
                }
              >
                Export balances
              </button>
            </div>
            <div className="finance-form-grid">
              {postedBalances(w)
                .filter((a) =>
                  [
                    'Sales Tax Payable',
                    'Consignment Payable',
                    'Accounts payable',
                    'Owner equity',
                    'Owner draws',
                  ].includes(a.name),
                )
                .map((a) => (
                  <div className="financial-line" key={a.id}>
                    <span>{a.name}</span>
                    <strong>{money(a.balance)}</strong>
                  </div>
                ))}
            </div>
          </div>
          <div className="panel panel-body">
            <h2>Keep business money simple</h2>
            <p>
              Enter the details, review the summary, then confirm. The
              accounting happens in the background.
            </p>
            <div className="button-row">
              <button
                className="btn secondary"
                disabled={!canWrite || busy}
                onClick={() => setPicker(true)}
              >
                <Plus size={18} />
                Record a transaction
              </button>
            </div>
          </div>
          <div className="panel">
            <div className="panel-heading">
              <div>
                <h2>Activity & reconciliation</h2>
                <p>
                  Review source documents and accounting records in one place.
                </p>
              </div>
              <button
                className="btn secondary"
                onClick={() => exportRows('financial-activity', transactions)}
              >
                Export CSV
              </button>
            </div>
            {!transactions.length ? (
              <p className="finance-empty">
                Your confirmed receipts, expenses, owner activity, and vendor
                payments appear here.
              </p>
            ) : (
              <div className="finance-list">
                {[...transactions].reverse().map((t) => (
                  <div className="finance-list-row" key={t.id}>
                    <span>
                      <strong>{t.name}</strong>
                      <small>
                        {t.date} · {t.kind} ·{' '}
                        {t.reversedBy ? 'Reversed' : 'Posted'}{' '}
                        {t.kind === 'bill'
                          ? ` · ${money(t.amount - (t.paid || 0))} unpaid`
                          : ''}{' '}
                        {(w.finance_reviews || []).some(
                          (r) => r.transactionId === t.id,
                        )
                          ? ' · ✓ Reconciled'
                          : ''}
                      </small>
                    </span>
                    <strong>{money(t.amount)}</strong>
                    <button
                      className="btn secondary"
                      disabled={!canWrite}
                      onClick={() =>
                        open('financeReconcile', {
                          id: t.id,
                          name: t.name,
                          amount: Math.abs(t.amount),
                        })
                      }
                    >
                      Reconcile
                    </button>
                    {transactionReceipt(t) && (
                      <button
                        className="btn secondary"
                        onClick={() =>
                          setReceipt(structuredClone(transactionReceipt(t)!))
                        }
                      >
                        Receipt
                      </button>
                    )}
                    <button
                      className="btn secondary"
                      onClick={() =>
                        setJournal(
                          w.journals?.find(
                            (j) =>
                              j.sourceId === t.id ||
                              t.saleIds?.includes(j.sourceId),
                          ) || null,
                        )
                      }
                    >
                      Journal details
                    </button>
                    {!t.reversedBy &&
                      !['reversal', 'receipt', 'productSale'].includes(
                        t.kind,
                      ) && (
                        <button
                          className="btn secondary"
                          disabled={!canWrite}
                          onClick={() =>
                            open('financeReverse', {
                              id: t.id,
                              name: t.name,
                              amount: t.amount,
                            })
                          }
                        >
                          Correct
                        </button>
                      )}
                  </div>
                ))}
              </div>
            )}
            <CardDisclosure label="View accounting details">
              {(w.journals || []).map((j) => (
                <button
                  className="finance-list-row"
                  key={j.id}
                  onClick={() => setJournal(j)}
                >
                  <span>
                    {j.name}
                    <small>{j.date}</small>
                  </span>
                  <span>View details →</span>
                </button>
              ))}
            </CardDisclosure>
          </div>
        </>
      )}
      {section !== 'Upload receipt' && (
        <p className="finance-disclaimer">
          For recordkeeping, not legal, tax, payroll, or accounting advice.
          Consult a qualified accountant or tax professional about consignment
          agreements, sales tax, 1099 reporting, and local requirements.
        </p>
      )}
      <Dialog open={picker} onOpenChange={setPicker}>
        <DialogContent className="finance-dialog">
          <DialogHeader>
            <DialogTitle>Record a transaction</DialogTitle>
            <DialogDescription>
              What would you like to record?
            </DialogDescription>
          </DialogHeader>
          <div className="transaction-picker">
            {[
              {
                name: 'Sales & purchases',
                choices: [
                  ['sale', 'Sale / income', ''],
                  ['expense', 'Expense / purchase', ''],
                ],
              },
              {
                name: 'Bills & payments',
                choices: [
                  ['bill', 'Vendor bill', 'Record an amount you owe.'],
                  ['vendorPayment', 'Vendor payment', 'Pay an existing bill.'],
                ],
              },
              {
                name: 'Owner & account activity',
                choices: [
                  [
                    'contribution',
                    'Owner contribution',
                    'Money you put into the business.',
                  ],
                  [
                    'draw',
                    'Owner withdrawal',
                    'Money you take out of the business.',
                  ],
                  [
                    'transfer',
                    'Transfer between business accounts',
                    'Move money between your Cash and Bank account records.',
                  ],
                ],
              },
              {
                name: 'Consignment',
                choices: [
                  ['consignmentSale', 'Consignment sale', ''],
                  [
                    'consignmentPayout',
                    'Consignor payout',
                    'Record payment to someone whose items you sold.',
                  ],
                ],
              },
            ].map((group) => (
              <section key={group.name}>
                <h3>{group.name}</h3>
                {group.choices.map(([kind, label, help]) => (
                  <button
                    className="transaction-choice"
                    key={kind}
                    disabled={!canWrite || busy}
                    onClick={() => {
                      setPicker(false)
                      activeType.current = kind
                      const saved = entryDrafts.current[kind]
                      if (saved) open(saved.action, saved.data)
                      else if (kind === 'sale')
                        open('simpleSale', {
                          saleLines: [
                            {
                              productId: saleProducts[0]?.id || '',
                              quantity: 1,
                              amount: saleProducts[0]?.price || 0,
                              discounts: 0,
                            },
                          ],
                          channel: 'Farmers market',
                          fees: 0,
                        })
                      else if (
                        kind === 'consignmentSale' ||
                        kind === 'consignmentPayout'
                      )
                        open(kind)
                      else open('financeEntry', { kind })
                    }}
                  >
                    <span>
                      {label}
                      {help && <small>{help}</small>}
                    </span>
                    <ArrowRight size={18} />
                  </button>
                ))}
              </section>
            ))}
          </div>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!modal}
        onOpenChange={(v) => {
          if (!v && !busy) setModal('')
        }}
      >
        <DialogContent className="finance-dialog">
          <DialogHeader>
            <DialogTitle>
              {modal === 'financeEntry'
                ? names[draft.kind]
                : names[modal] || 'Review activity'}
            </DialogTitle>
            <DialogDescription>
              {review
                ? 'Review the amounts below. Confirm to create the permanent record.'
                : 'Enter the details. Nothing posts until you review and confirm.'}
            </DialogDescription>
          </DialogHeader>
          {[
            'simpleSale',
            'financeEntry',
            'consignmentSale',
            'consignmentPayout',
          ].includes(modal) && (
            <button
              className="btn secondary"
              disabled={busy}
              onClick={() => {
                entryDrafts.current[activeType.current || draft.kind || modal] =
                  {
                    action: modal,
                    data: structuredClone(draft),
                  }
                setModal('')
                setPicker(true)
              }}
            >
              Back to transaction types
            </button>
          )}
          <div className="finance-form-grid">
            {modal === 'simpleSale' ? (
              <>
                {input('date', 'Sale date', 'date')}
                {input('channel', 'Sales channel')}
                {input('method', 'Payment method')}
                <Field label="Money received into">
                  <select
                    value={draft.paymentAccount || 'Cash'}
                    onChange={(e) =>
                      setDraft({ ...draft, paymentAccount: e.target.value })
                    }
                  >
                    {bookAccounts(w).map((a) => (
                      <option key={a.name}>{a.name}</option>
                    ))}
                  </select>
                </Field>
                {input('customer', 'Customer (optional)')}
                {input('fees', 'Processing fees ($)', 'number', {
                  min: 0,
                  step: '.01',
                })}
                {select(
                  'receiptId',
                  'Receipt / attachment (optional)',
                  receipts,
                )}
                <div className="finance-full">
                  {(draft.saleLines || []).map((l: any, index: number) => {
                    const update = (key: string, value: any) => {
                      setReview(false)
                      setDraft({
                        ...draft,
                        saleLines: draft.saleLines.map((x: any, i: number) =>
                          i === index ? { ...x, [key]: value } : x,
                        ),
                      })
                    }
                    const product = w.products.find((p) => p.id === l.productId)
                    let tax: ReturnType<typeof calculateTax> | undefined,
                      warning = ''
                    try {
                      tax = calculateTax(
                        Number(l.amount || 0) - Number(l.discounts || 0),
                        applicableTaxes(
                          product || { id: '', name: '' },
                          w.settings[0],
                          draft.date,
                        ),
                      )
                    } catch (e) {
                      warning = e instanceof Error ? e.message : ''
                    }
                    return (
                      <div className="receipt-line" key={index}>
                        <div className="finance-form-grid">
                          <Field label="Product">
                            <select
                              value={l.productId}
                              onChange={(e) => {
                                const p = w.products.find(
                                  (p) => p.id === e.target.value,
                                )
                                setReview(false)
                                setDraft({
                                  ...draft,
                                  saleLines: draft.saleLines.map(
                                    (x: any, i: number) =>
                                      i === index
                                        ? {
                                            ...x,
                                            productId: e.target.value,
                                            amount:
                                              (p?.price || 0) *
                                              Number(x.quantity || 1),
                                          }
                                        : x,
                                  ),
                                })
                              }}
                            >
                              {!saleProducts.length && <option value="">No sellable products</option>}
                              {saleProducts.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name}
                                </option>
                              ))}
                            </select>
                          </Field>
                          <Field label="Quantity">
                            <input
                              type="number"
                              min=".000001"
                              step="any"
                              value={l.quantity ?? ''}
                              onChange={(e) => {
                                setReview(false)
                                setDraft({
                                  ...draft,
                                  saleLines: draft.saleLines.map(
                                    (x: any, i: number) =>
                                      i === index
                                        ? {
                                            ...x,
                                            quantity: e.target.value,
                                            amount:
                                              (product?.price || 0) *
                                              Number(e.target.value),
                                          }
                                        : x,
                                  ),
                                })
                              }}
                            />
                          </Field>
                          <Field label="Gross entered price ($)">
                            <input
                              type="number"
                              min="0"
                              step=".01"
                              value={l.amount ?? ''}
                              onChange={(e) => update('amount', e.target.value)}
                            />
                          </Field>
                          <Field label="Discounts ($)">
                            <input
                              type="number"
                              min="0"
                              step=".01"
                              value={l.discounts}
                              onChange={(e) =>
                                update('discounts', e.target.value)
                              }
                            />
                          </Field>
                          <Field label="Completed batch (optional)">
                            <select
                              value={l.batchId || ''}
                              onChange={(e) =>
                                update('batchId', e.target.value)
                              }
                            >
                              <option value="">Current cost estimate</option>
                              {w.batches
                                .filter(
                                  (b) =>
                                    b.status === 'completed' &&
                                    b.productId === l.productId,
                                )
                                .map((b) => (
                                  <option key={b.id} value={b.id}>
                                    {b.name}
                                  </option>
                                ))}
                            </select>
                          </Field>
                          <button
                            className="btn secondary"
                            disabled={draft.saleLines.length === 1}
                            onClick={() => {
                              setReview(false)
                              setDraft({
                                ...draft,
                                saleLines: draft.saleLines.filter(
                                  (_: any, i: number) => i !== index,
                                ),
                              })
                            }}
                          >
                            Remove product
                          </button>
                        </div>
                        {tax && (
                          <div className="finance-calculation">
                            <p>{priceTaxLabel(tax.snapshot)}</p>
                            <p>
                              Pre-tax revenue {money(tax.revenue)} · tax
                              liability {money(tax.tax)} · customer total{' '}
                              <strong>{money(tax.customerTotal)}</strong>
                            </p>
                            {tax.snapshot.map((t: any) => (
                              <p key={t.id}>
                                {t.name} · {t.behavior} · {t.ratePercent}% of{' '}
                                {money(t.taxableBase)} = {money(t.amount)}
                              </p>
                            ))}
                          </div>
                        )}
                        {warning && <p role="alert">{warning}</p>}
                      </div>
                    )
                  })}
                  <button
                    className="btn secondary"
                    onClick={() => {
                      setReview(false)
                      setDraft({
                        ...draft,
                        saleLines: [
                          ...draft.saleLines,
                          {
                            productId: saleProducts[0]?.id || '',
                            quantity: 1,
                            amount: saleProducts[0]?.price || 0,
                            discounts: 0,
                          },
                        ],
                      })
                    }}
                  >
                    Add product
                  </button>
                  <p>
                    Tax follows each product’s saved inclusive/exclusive
                    configuration. Collected tax is held as a liability.
                    Processing fees are allocated across the sale lines.
                  </p>
                </div>
              </>
            ) : modal === 'consignorSave' ? (
              <>
                {input('name', 'Consignor name')}
                {input('businessName', 'Business name (optional)')}
                {input('email', 'Email', 'email')}
                {input('phone', 'Phone')}
                {input('address', 'Mailing address')}
                {input('method', 'Preferred payout method')}
                {select('commissionType', 'Default commission', [
                  { id: 'percentage', name: 'Percentage of merchandise sales' },
                  { id: 'fixed', name: 'Fixed amount per item' },
                ])}
                {input(
                  'commissionRate',
                  draft.commissionType === 'fixed'
                    ? 'Commission per item ($)'
                    : 'Commission (%)',
                  'number',
                  { min: 0, step: '0.01' },
                )}
                {input('taxNotes', 'Tax reporting notes')}
                {input('notes', 'Notes')}
              </>
            ) : modal === 'consignmentReceive' ? (
              <>
                {select('consignorId', 'Consignor', owners)}
                {select(
                  'itemId',
                  'Existing item (or enter a new name)',
                  items.filter((i) => i.consignorId === draft.consignorId),
                )}
                {!draft.itemId && (
                  <>
                    {input('name', 'New product name')}
                    {input('sku', 'SKU')}
                    {input('description', 'Description')}
                    {input('category', 'Category')}
                  </>
                )}
                {input(
                  'quantity',
                  draft.movement === 'return'
                    ? 'Quantity to return'
                    : 'Quantity received',
                  'number',
                  { min: 1, step: 1 },
                )}
                {input('price', 'Retail price ($)', 'number', {
                  min: 0,
                  step: '.01',
                })}
                {input('date', 'Date', 'date')}
                {input('notes', 'Notes')}
              </>
            ) : modal === 'consignmentSale' ? (
              <>
                {select('itemId', 'Consignment item', items, (id) => {
                  const i = items.find((i) => i.id === id),
                    o = owners.find((o) => o.id === i?.consignorId)
                  setDraft((d) => ({
                    ...d,
                    itemId: id,
                    gross: (i?.price || 0) * Number(d.quantity || 1),
                    commissionType: o?.commissionType || 'percentage',
                    commissionRate: o?.commissionRate ?? 10,
                  }))
                })}
                {input('date', 'Sale date', 'date')}
                {input('channel', 'Market / sales channel')}
                {input('quantity', 'Quantity', 'number', { min: 1, step: 1 })}
                {input('gross', 'Gross merchandise sales ($)', 'number', {
                  min: 0,
                  step: '.01',
                })}
                {input('discounts', 'Discounts ($)', 'number', {
                  min: 0,
                  step: '.01',
                })}
                {input('refunds', 'Refunds in this sale ($)', 'number', {
                  min: 0,
                  step: '.01',
                })}
                {input('tax', 'Sales tax collected separately ($)', 'number', {
                  min: 0,
                  step: '.01',
                })}
                {input('taxNotes', 'Tax rate / jurisdiction notes')}
                {select('commissionType', 'Commission type', [
                  { id: 'percentage', name: 'Percentage' },
                  { id: 'fixed', name: 'Fixed per item' },
                ])}
                {input(
                  'commissionRate',
                  draft.commissionType === 'fixed'
                    ? 'Commission per item ($)'
                    : 'Commission (%)',
                  'number',
                  { min: 0, step: '.01' },
                )}
                <details className="finance-full">
                  <summary>Fees & approved deductions</summary>
                  <div className="finance-form-grid">
                    {input('fees', 'Processing fees ($)', 'number', {
                      min: 0,
                      step: '.01',
                    })}
                    {select('feeBearer', 'Who pays the fees?', [
                      { id: 'business', name: 'My business' },
                      { id: 'consignor', name: 'Consignor (agreed)' },
                      { id: 'shared', name: 'Shared equally (agreed)' },
                    ])}
                    {draft.feeBearer !== 'business' &&
                      input(
                        'feeAgreement',
                        'Fee agreement / approval reference',
                      )}
                    {input(
                      'deductions',
                      'Other approved deductions retained ($)',
                      'number',
                      { min: 0, step: '.01' },
                    )}
                    {Number(draft.deductions) > 0 &&
                      input(
                        'deductionApproval',
                        'Consignor approval reference',
                      )}
                  </div>
                </details>
                {math && (
                  <div className="finance-calculation finance-full">
                    <strong>
                      Commission: {money(math.merchandise)}{' '}
                      {math.commissionType === 'percentage'
                        ? `× ${math.commissionRate}%`
                        : `→ ${math.quantity} × ${money(math.commissionRate)}`}{' '}
                      = {money(math.commission)}
                    </strong>
                    <p>
                      Owed to consignor: {money(math.merchandise)} −{' '}
                      {money(math.commission)} commission −{' '}
                      {money(math.deductions)} approved deductions −{' '}
                      {money(math.consignorFee)} agreed fees ={' '}
                      <b>{money(math.payable)}</b>
                    </p>
                    <p>
                      Sales tax held separately: {money(math.tax)}. Business
                      processing fee expense: {money(math.businessFee)}.
                    </p>
                  </div>
                )}
                {mathError && <p className="finance-full">{mathError}</p>}
              </>
            ) : modal === 'financeEntry' && draft.kind === 'transfer' ? (
              <>
                {select(
                  'sourceAccount',
                  'From account',
                  [
                    { id: 'Cash', name: 'Cash on hand' },
                    { id: 'Bank account', name: 'Bank account' },
                  ].filter((a) => a.id !== draft.destinationAccount),
                )}
                {select(
                  'destinationAccount',
                  'To account',
                  [
                    { id: 'Cash', name: 'Cash on hand' },
                    { id: 'Bank account', name: 'Bank account' },
                  ].filter((a) => a.id !== draft.sourceAccount),
                )}
                {input('date', 'Transfer date', 'date')}
                {input('amount', 'Amount ($)', 'number', {
                  min: '.01',
                  step: '.01',
                })}
                {input('notes', 'Notes (optional)')}
                <p className="finance-full">
                  This records a transfer you made. It does not move money
                  through a bank.
                </p>
              </>
            ) : modal === 'consignmentPayout' ? (
              <>
                {select('consignorId', 'Consignor', owners, chooseOwner)}
                {input('amount', 'Payout amount ($)', 'number', {
                  min: '.01',
                  step: '.01',
                })}
                {input('date', 'Payout date', 'date')}
                {input('method', 'Payment method')}
                {input('reference', 'Payment reference')}
                {select(
                  'receiptId',
                  'Proof of payment (uploaded receipt)',
                  receipts,
                )}
                <div className="finance-full finance-calculation">
                  <strong>
                    Outstanding:{' '}
                    {money(consignmentBalance(w, draft.consignorId))}
                  </strong>
                  {sales
                    .filter(
                      (s) =>
                        s.consignorId === draft.consignorId &&
                        s.paid < s.payable,
                    )
                    .map((s) => (
                      <p key={s.id}>
                        <label>
                          <input
                            type="checkbox"
                            checked={
                              !draft.saleIds || draft.saleIds.includes(s.id)
                            }
                            disabled={review || busy}
                            onChange={(e) => {
                              const eligible = sales.filter(
                                (x) =>
                                  x.consignorId === draft.consignorId &&
                                  x.paid < x.payable,
                              )
                              const current =
                                draft.saleIds || eligible.map((x) => x.id)
                              const saleIds = e.target.checked
                                ? [...current, s.id]
                                : current.filter((id: string) => id !== s.id)
                              setDraft({
                                ...draft,
                                saleIds,
                                amount: eligible
                                  .filter((x) => saleIds.includes(x.id))
                                  .reduce(
                                    (sum, x) => sum + x.payable - x.paid,
                                    0,
                                  ),
                              })
                            }}
                          />{' '}
                          Include sale{' '}
                        </label>
                        {s.date} · {s.name} · {s.quantity} sold · sales{' '}
                        {money(s.merchandise)} · commission{' '}
                        {money(s.commission)} · remaining{' '}
                        {money(s.payable - s.paid)}
                      </p>
                    ))}
                  <p>
                    This records a payment you made; no money is transferred.
                    Payments cover oldest unpaid sales first. Remaining after
                    payout:{' '}
                    {money(
                      consignmentBalance(w, draft.consignorId) -
                        Number(draft.amount || 0),
                    )}
                  </p>
                </div>
              </>
            ) : modal === 'financeReconcile' ? (
              <>
                {input('date', 'Review date', 'date')}
                {input('amount', 'Verified amount ($)', 'number', {
                  min: 0,
                  step: '.01',
                })}
                {input('reference', 'Payment / statement reference checked')}
                {input('notes', 'Review notes')}
                <p className="finance-full">
                  Compare {draft.name} with your receipt or payment statement.
                  Confirmation saves a separate review record and preserves the
                  original transaction.
                </p>
              </>
            ) : modal === 'financeReverse' || modal === 'consignmentRefund' ? (
              <>
                {input('date', 'Correction date', 'date')}
                {input('reason', 'Why is this being reversed?')}
                <p className="finance-full">
                  Reverse {money(draft.amount)} for {draft.name}. The original
                  stays in the audit history. Receipt reversals remove received
                  stock at its current average cost and show any cost difference
                  as an adjustment. A consignment refund returns items and
                  reverses the original tax and commission. Record a replacement
                  afterward if needed.
                </p>
              </>
            ) : (
              <>
                {input('date', 'Date', 'date')}
                {input(
                  'name',
                  draft.kind === 'contribution' || draft.kind === 'draw'
                    ? 'Owner'
                    : 'Vendor / description',
                )}
                {input('amount', 'Amount ($)', 'number', {
                  min: '.01',
                  step: '.01',
                })}
                {input('method', 'Payment method')}
                {['expense', 'bill'].includes(draft.kind) && (
                  <>
                    {select(
                      'category',
                      'Category',
                      expenseCategories.map((c) => ({ id: c, name: c })),
                    )}
                    <Field label="Tax deductible">
                      <select
                        value={draft.deductible === false ? 'no' : 'yes'}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            deductible: e.target.value === 'yes',
                          })
                        }
                      >
                        <option value="yes">Yes</option>
                        <option value="no">No</option>
                      </select>
                    </Field>
                  </>
                )}
                {draft.kind === 'vendorPayment' &&
                  select(
                    'billId',
                    'Bill being paid',
                    transactions
                      .filter(
                        (t) =>
                          t.kind === 'bill' &&
                          !t.reversedBy &&
                          t.amount > (t.paid || 0),
                      )
                      .map((t) => ({
                        id: t.id,
                        name: `${t.name} · ${money(t.amount - (t.paid || 0))} unpaid`,
                      })),
                  )}
                {select('receiptId', 'Receipt attachment (optional)', receipts)}
                {input('notes', 'Notes')}
                {['expense', 'bill'].includes(draft.kind) && (
                  <details className="finance-full">
                    <summary>Split across categories (optional)</summary>
                    {(draft.splits || []).map((s: any, i: number) => (
                      <div className="finance-form-grid" key={i}>
                        <Field label="Split category">
                          <select
                            value={s.category}
                            onChange={(e) => {
                              setReview(false)
                              setDraft({
                                ...draft,
                                splits: draft.splits.map((x: any, j: number) =>
                                  j === i
                                    ? { ...x, category: e.target.value }
                                    : x,
                                ),
                              })
                            }}
                          >
                            {expenseCategories.map((c) => (
                              <option key={c}>{c}</option>
                            ))}
                          </select>
                        </Field>
                        <Field label="Split amount ($)">
                          <input
                            type="number"
                            min=".01"
                            step=".01"
                            value={s.amount}
                            onChange={(e) => {
                              setReview(false)
                              setDraft({
                                ...draft,
                                splits: draft.splits.map((x: any, j: number) =>
                                  j === i
                                    ? { ...x, amount: e.target.value }
                                    : x,
                                ),
                              })
                            }}
                          />
                        </Field>
                        <button
                          className="btn secondary"
                          onClick={() => {
                            setReview(false)
                            setDraft({
                              ...draft,
                              splits: draft.splits.filter(
                                (_: any, j: number) => j !== i,
                              ),
                            })
                          }}
                        >
                          Remove split
                        </button>
                      </div>
                    ))}
                    <button
                      className="btn secondary"
                      onClick={() => {
                        setReview(false)
                        setDraft({
                          ...draft,
                          splits: [
                            ...(draft.splits || []),
                            { category: draft.category, amount: 0 },
                          ],
                        })
                      }}
                    >
                      Add category split
                    </button>
                    <p>Split amounts must equal the transaction amount.</p>
                  </details>
                )}
                <p className="finance-full">
                  {draft.kind === 'contribution'
                    ? 'This adds owner equity, not sales revenue.'
                    : draft.kind === 'draw'
                      ? 'This is an owner draw, not a business expense.'
                      : draft.kind === 'vendorPayment'
                        ? 'This reduces the bill balance, without counting the expense twice.'
                        : draft.kind === 'bill'
                          ? 'This records an unpaid bill. Record a vendor payment when you pay it.'
                          : 'Operating expenses stay separate from pantry inventory and recipe costs.'}
                </p>
              </>
            )}
          </div>
          {review && (
            <div className="finance-calculation">
              <strong>Ready to confirm</strong>
              <p>
                {draft.kind === 'transfer'
                  ? `Transfer from ${draft.sourceAccount || '—'} to ${draft.destinationAccount || '—'}`
                  : draft.name ||
                    items.find((i) => i.id === draft.itemId)?.name ||
                    owners.find((o) => o.id === draft.consignorId)?.name}{' '}
                · {draft.date}{' '}
                {draft.amount ? `· ${money(Number(draft.amount))}` : ''}
              </p>
              <p>
                Confirmation saves a permanent activity record
                {[
                  'consignorSave',
                  'consignmentReceive',
                  'financeReconcile',
                ].includes(modal)
                  ? '.'
                  : ' and balanced accounting entry.'}
              </p>
            </div>
          )}
          <div className="finance-sticky-actions">
            <FormErrorNotice message={error} />
            <button
              className="btn secondary"
              disabled={busy}
              onClick={() => setModal('')}
            >
              Cancel
            </button>
            {review ? (
              <>
                <button
                  className="btn secondary"
                  disabled={busy}
                  onClick={() => setReview(false)}
                >
                  Edit details
                </button>
                <button
                  className="btn"
                  disabled={busy || !canWrite}
                  onClick={() => void run(modal, draft)}
                >
                  <Check size={17} />
                  {busy
                    ? 'Saving…'
                    : modal === 'consignmentPayout' ||
                        draft.kind === 'vendorPayment'
                      ? 'Confirm payment record'
                      : 'Confirm & post'}
                </button>
              </>
            ) : (
              <button
                className="btn"
                disabled={
                  busy || !canWrite || (modal === 'consignmentSale' && !math)
                }
                onClick={() => {
                  if (modal === 'simpleSale') {
                    try {
                      const saleLines = (draft.saleLines || []).map((line: Item) => {
                        const product = w.products.find((p) => p.id === line.productId)
                        if (!product) throw new Error('Choose a product for every sale line.')
                        const tax = calculateTax(
                          Number(line.amount || 0) - Number(line.discounts || 0),
                          applicableTaxes(product, w.settings[0], draft.date),
                        )
                        return { ...line, reviewedTax: saleTaxReviewKey(tax) }
                      })
                      setDraft({ ...draft, saleLines })
                    } catch (e) {
                      setError((e as Error).message)
                      return
                    }
                  }
                  setError('')
                  setReview(true)
                }}
              >
                Review <ArrowRight size={17} />
              </button>
            )}
          </div>
        </DialogContent>
      </Dialog>
      {receipt && (
        <ReceiptReview
          receipt={receipt}
          onPrevious={
            receipts.findIndex((r) => r.id === receipt.id) > 0
              ? () =>
                  setReceipt(
                    structuredClone(
                      receipts[
                        receipts.findIndex((r) => r.id === receipt.id) - 1
                      ],
                    ),
                  )
              : undefined
          }
          onNext={
            receipts.findIndex((r) => r.id === receipt.id) < receipts.length - 1
              ? () =>
                  setReceipt(
                    structuredClone(
                      receipts[
                        receipts.findIndex((r) => r.id === receipt.id) + 1
                      ],
                    ),
                  )
              : undefined
          }
          localFile={localReceiptFile}
          workspace={w}
          onWorkspace={onWorkspace}
          busy={busy}
          canWrite={canWrite}
          onCreatePantryItem={onCreatePantryItem}
          error={error}
          onRetryUpload={
            localReceiptFile ? () => void upload(localReceiptFile) : undefined
          }
          onClose={() => {
            if (!busy) {
              setReceipt(null)
              setUploadOpen(false)
            }
          }}
          onAutosave={saveBackgroundDraft}
          onSave={async (action, data) => {
            if (action === 'receiptExtract') {
              if (saving.current || !canWrite) return
              saving.current = true
              setBusy(true)
              setError('')
              const id = data.id
              try {
                await backgroundDraft.current?.catch(() => undefined)
                // Commit current corrections before the provider wait. Never replace them silently.
                await request('receiptDraft', data)
                setReceipt(
                  (r) => r && { ...r, ...data, extractionStatus: 'processing' },
                )
                const result = await request('receiptExtract', {
                  id,
                  preserveEdits: true,
                })
                const next = result.receipt_extractions.find((r) => r.id === id)
                if (next) setReceipt(next)
                return result
              } catch (e) {
                setError(
                  e instanceof Error
                    ? customerMessage(e)
                    : 'Reading failed. Your entries are preserved.',
                )
                setReceipt(
                  (r) => r && { ...r, ...data, extractionStatus: 'failed' },
                )
              } finally {
                saving.current = false
                setBusy(false)
              }
              return
            }
            const result = await run(
              action,
              data,
              ['receiptPost', 'receiptCancel', 'receiptMatch'].includes(action),
            )
            const next = result?.receipt_extractions.find((r) =>
              action === 'receiptCorrect'
                ? r.correctionOf === data.id
                : r.id === data.id,
            )
            if (
              next &&
              ![
                'receiptDraft',
                'receiptPost',
                'receiptCancel',
                'receiptMatch',
              ].includes(action)
            )
              setReceipt(next)
            return result
          }}
        />
      )}
      <Dialog
        open={!!statement}
        onOpenChange={(v) => {
          if (!v) setStatement(null)
        }}
      >
        <DialogContent className="finance-dialog finance-statement">
          <DialogHeader>
            <DialogTitle>Consignment payout statement</DialogTitle>
            <DialogDescription>
              Payment record and itemized payout allocation.
            </DialogDescription>
          </DialogHeader>
          {statement && (
            <>
              <div className="finance-print-document">
                <h2>{w.settings[0]?.name || 'Cottage Pantry'}</h2>
                <h3>{statement.consignorSnapshot?.name || statement.name}</h3>
                <p>
                  Payout {statement.date} · {statement.method} · Reference:{' '}
                  {statement.reference || '—'}
                </p>
                <p>
                  Period: {statement.allocations?.[0]?.date} –{' '}
                  {statement.allocations?.at(-1)?.date}
                </p>
                <div className="finance-statement-table">
                  <table>
                    <thead>
                      <tr>
                        {[
                          'Date',
                          'Item',
                          'Qty',
                          'Gross',
                          'Discounts / refunds',
                          'Commission',
                          'Deductions / fees',
                          'Paid now',
                        ].map((h) => (
                          <th key={h}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {statement.allocations?.map((s: any) => (
                        <tr key={s.id}>
                          <td>{s.date}</td>
                          <td>{s.name}</td>
                          <td>{s.quantity}</td>
                          <td>{money(s.gross)}</td>
                          <td>{money(s.discounts + s.refunds)}</td>
                          <td>
                            {money(s.commission)} (
                            {s.commissionType === 'fixed'
                              ? money(s.commissionRate) + '/item'
                              : s.commissionRate + '%'}
                            )
                          </td>
                          <td>{money(s.deductions + s.consignorFee)}</td>
                          <td>{money(s.applied)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <h3>Total payout: {money(statement.amount)}</h3>
                <p>
                  Remaining balance at payout:{' '}
                  {money(statement.remainingBalance)}
                </p>
              </div>
              <div className="button-row finance-no-print">
                <button className="btn" onClick={() => window.print()}>
                  Print / save PDF
                </button>
                <button
                  className="btn secondary"
                  onClick={() =>
                    exportRows('payout-statement', statement.allocations)
                  }
                >
                  Download CSV
                </button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!journal}
        onOpenChange={(v) => {
          if (!v) setJournal(null)
        }}
      >
        <DialogContent className="finance-dialog">
          <DialogHeader>
            <DialogTitle>{journal?.name || 'Journal details'}</DialogTitle>
            <DialogDescription>
              Accountant view · posted records are preserved. Corrections use
              separate reversing entries.
            </DialogDescription>
          </DialogHeader>
          {journal && (
            <>
              <p>
                {journal.date} · Source {journal.sourceId || journal.id}
              </p>
              <table>
                <thead>
                  <tr>
                    <th>Account</th>
                    <th>Debit</th>
                    <th>Credit</th>
                  </tr>
                </thead>
                <tbody>
                  {journal.lines?.map((l: any, i: number) => (
                    <tr key={i}>
                      <td>{l.account}</td>
                      <td>{money(l.debit)}</td>
                      <td>{money(l.credit)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
function ReceiptReview({
  receipt: initial,
  onPrevious,
  onNext,
  localFile,
  workspace: w,
  onWorkspace,
  busy,
  canWrite,
  error,
  onClose,
  onSave: saveAction,
  onAutosave,
  onRetryUpload,
}: {
  receipt: Item
  onPrevious?: () => void
  onNext?: () => void
  onRetryUpload?: () => void
  onWorkspace?: (w: Workspace) => void
  localFile?: File | null
  workspace: Workspace
  busy: boolean
  canWrite: boolean
  error: string
  onClose: () => void
  onSave: (action: string, data: any) => Promise<any>
  onAutosave: (data: Item) => Promise<Item | undefined>
  onCreatePantryItem?: (kind: 'ingredient' | 'packaging') => void
}) {
  const createdSelection = useRef<Item | null>(null)
  const [creatingLine, setCreatingLine] = useState<number | null>(null)
  const [r, setR] = useState<Item>(() => ({
      ...editableReceipt(initial),
      receivedDate: initial.receivedDate || ovenToday(w.settings[0]),
    })),
    [selectedLines, setSelectedLines] = useState<number[]>([]),
    [correctionReason, setCorrectionReason] = useState(''),
    [active, setActive] = useState(-1),
    [needsOnly] = useState(false),
    [toolsOpen, setToolsOpen] = useState(false),
    [entryColumn, setEntryColumn] = useState<'subtotal' | 'total'>('subtotal'),
    [showExcluded, setShowExcluded] = useState(false),
    [confirming, setConfirming] = useState(false),
    [previewOpen, setPreviewOpen] = useState(false),
    [zoom, setZoom] = useState(1),
    [rotation, setRotation] = useState(0),
    [crop, setCrop] = useState(false),
    [matchId, setMatchId] = useState(''),
    [itemSearch, setItemSearch] = useState<Record<number, string>>({}),
    [importBusy, setImportBusy] = useState(false)
  // Upload/extraction or an explicit receipt switch can replace the source.
  // Draft acknowledgements never pass through this rehydration path.
  const sourceVersion = `${initial.id}:${initial.updatedAt}:${initial.extractionStatus}`
  const [version, setVersion] = useState(sourceVersion)
  const draft = useRef({ saved: JSON.stringify(r), failed: '' })
  const [draftStatus, setDraftStatus] = useState({
    version,
    phase: 'idle' as 'idle' | 'saving' | 'failed',
  })
  if (sourceVersion !== version) {
    const next = {
      ...editableReceipt(initial),
      receivedDate: initial.receivedDate || ovenToday(w.settings[0]),
    }
    draft.current = {
      saved: JSON.stringify(next),
      failed: '',
    }
    setVersion(sourceVersion)
    setR(next)
  }
  const dialogRef = useRef<HTMLDivElement>(null)
  const previewReturn = useRef<{ top: number; focus: HTMLElement | null }>({
    top: 0,
    focus: null,
  })
  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const fit = () => {
      dialogRef.current?.style.setProperty(
        '--receipt-visible-height',
        `${viewport.height}px`,
      )
      dialogRef.current?.style.setProperty(
        '--receipt-viewport-top',
        `${viewport.offsetTop}px`,
      )
      const focused = document.activeElement
      if (
        focused instanceof HTMLElement &&
        focused.matches('input,select,textarea') &&
        dialogRef.current?.contains(focused)
      )
        requestAnimationFrame(() =>
          focused.scrollIntoView({ block: 'center', inline: 'nearest' }),
        )
    }
    fit()
    viewport.addEventListener('resize', fit)
    window.addEventListener('resize', fit)
    return () => {
      viewport.removeEventListener('resize', fit)
      window.removeEventListener('resize', fit)
    }
  }, [])
  const autosaveCallback = useRef(onAutosave)
  autosaveCallback.current = onAutosave
  const phase = draftStatus.version === version ? draftStatus.phase : 'idle'
  const receiptDirty = r.status === 'draft' && JSON.stringify(r) !== draft.current.saved
  useEditorLeaveGuard(receiptDirty)
  useEffect(() => {
    function retryCheckpoint() {
      if (!draft.current.failed) return
      draft.current.failed = ''
      setDraftStatus({ version, phase: 'idle' })
    }
    window.addEventListener('online', retryCheckpoint)
    window.addEventListener('cottage.workspace.reconnected', retryCheckpoint)
    return () => {
      window.removeEventListener('online', retryCheckpoint)
      window.removeEventListener('cottage.workspace.reconnected', retryCheckpoint)
    }
  }, [version])
  useEffect(() => {
    const current = draft.current
    const signature = JSON.stringify(r)
    if (
      r.status !== 'draft' ||
      busy ||
      importBusy ||
      !canWrite ||
      r.id === 'uploading' ||
      r.extractionStatus === 'processing' ||
      phase === 'saving' ||
      signature === current.saved ||
      signature === current.failed
    )
      return
    const timer = setTimeout(async () => {
      setDraftStatus({ version, phase: 'saving' })
      try {
        const saved = await autosaveCallback.current(r)
        if (draft.current !== current) return
        if (saved) {
          current.saved = signature
          current.failed = ''
        }
        setDraftStatus({ version, phase: 'idle' })
      } catch {
        if (draft.current !== current) return
        current.failed = signature
        setDraftStatus({ version, phase: 'failed' })
      }
    }, 1800)
    return () => clearTimeout(timer)
  }, [r, busy, importBusy, canWrite, phase, version])
  const onSave = async (action: string, data: Record<string, any>) => {
    const current = draft.current
    const result = await saveAction(action, data)
    if (action === 'receiptDraft' && result && draft.current === current) {
      current.saved = JSON.stringify(data)
      current.failed = ''
      setDraftStatus({ version, phase: 'idle' })
    } else if (
      action === 'receiptDraft' &&
      !result &&
      draft.current === current
    ) {
      // Leave retry to the user (or their next edit), rather than immediately
      // resending the snapshot that just failed.
      current.failed = JSON.stringify(data)
    }
    return result
  }
  const inventoryItems = purchasableInventory(w)
  const matchedItem = (l: any) =>
    inventoryItems.find(
      (x) =>
        x.id === l.itemId && x.itemTable === (l.itemTable || 'ingredients'),
    )
  const patchLine = (index: number, patch: Record<string, any>) => {
    setConfirming(false)
    setR((old) => ({
      ...old,
      lines: old.lines.map((l: any, n: number) =>
        n === index
          ? {
              ...l,
              ...(Object.keys(patch).some(
                (k) =>
                  ![
                    'stockQuantityConfirmed',
                    'quantityAllocationConfirmed',
                    'description',
                    'category',
                  ].includes(k),
              )
                ? { quantityAllocationConfirmed: false }
                : {}),
              ...patch,
            }
          : l,
      ),
    }))
  }
  const closed = r.status !== 'draft',
    lines = r.lines || [],
    duplicates = duplicateReceipts(w, {
      ...r,
      total: receiptTotals(r).total ?? r.total,
    })
  const update = (key: string, v: any) => {
    setConfirming(false)
    setR({ ...r, [key]: v })
  }
  const line = (index: number, key: string, v: any) =>
    patchLine(index, { [key]: v })
  const enterLineTotal = (index: number, value: string) => {
    const target = receiptCents(value)
    if (target == null || target < 0) return
    const trial = (cents: number) => ({
      ...r,
      lines: lines.map((l: any, i: number) =>
        i === index
          ? {
              ...l,
              amountMode: 'direct',
              enteredAmount: cents / 100,
              lineDiscount: 0,
            }
          : l,
      ),
    })
    let low = 0,
      high = Math.max(target * 2 + 10000, 10000)
    while (low < high) {
      const mid = Math.floor((low + high) / 2)
      const amount =
        receiptCents(
          receiptBusinessAllocations(trial(mid))[index]?.fullAmount,
        ) ?? 0
      if (amount < target) low = mid + 1
      else high = mid
    }
    patchLine(index, {
      amountMode: 'direct',
      enteredAmount: low / 100,
      lineDiscount: 0,
    })
  }
  const totals = receiptTotals(r)
  const allocations = receiptBusinessAllocations(r)
  const allocationErrors = receiptAllocationIssues(r)
  const taxPlan = receiptTaxAllocation(r)
  const businessSum = (key: string) =>
    allocations.reduce((n, l) => n + (receiptCents(l[key]) ?? 0), 0) / 100
  const unresolved = lines.filter(
    (l: Partial<Item>) => receiptLineIssues(l).length,
  ).length
  const amountFor = (decision: string) =>
    allocations
      .filter((l) =>
        decision === 'personal'
          ? l.allocation === 'personal' || l.allocation === 'split'
          : l.allocation !== 'personal' && l.decision === decision,
      )
      .reduce(
        (n, l) =>
          n +
          Math.round(
            (decision === 'personal' ? l.excludedAmount : l.postedAmount) * 100,
          ),
        0,
      ) / 100
  const canConfirm =
    !totals.errors.length &&
    !allocationErrors.length &&
    !unresolved &&
    (totals.difference == null || totals.difference === 0) &&
    !!r.vendor &&
    !!r.date
  const purchaseCandidates = (w.finance_transactions || []).filter(
    (t) =>
      ['expense', 'bill'].includes(t.kind) &&
      !t.reversedBy &&
      !t.receiptId &&
      t.date === r.date &&
      String(t.name).trim().toLowerCase() ===
        String(r.vendor).trim().toLowerCase() &&
      Number(t.amount) === totals.total,
  )
  const navigateReceipt = async (navigate?: () => void) => {
    if (!navigate || busy || importBusy) return
    if (
      !closed &&
      (phase !== 'idle' || JSON.stringify(r) !== draft.current.saved)
    ) {
      const saved = await onSave('receiptDraft', r)
      if (!saved) return
    }
    setActive(-1)
    setConfirming(false)
    navigate()
  }
  const shownAmount = (n: number | null) =>
    n == null ? 'Incomplete' : money(n)
  const viewReceipt = () => {
    previewReturn.current = {
      top: dialogRef.current?.scrollTop || 0,
      focus: document.activeElement as HTMLElement,
    }
    setPreviewOpen(true)
  }
  const lastSaved =
    w.receipt_extractions.find((item) => item.id === r.id)?.updatedAt ||
    r.updatedAt
  const pdf = r.previewMime === 'application/pdf',
    heic = r.previewMime === 'image/heic'
  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v) void navigateReceipt(onClose)
      }}
    >
      <DialogContent
        ref={dialogRef}
        className="receipt-review-dialog"
        aria-label={closed ? 'Receipt record' : 'Review receipt'}
        aria-labelledby={undefined}
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          const total = dialogRef.current?.querySelector<HTMLInputElement>(
            '[aria-label="Receipt total (from receipt)"]',
          )
          if (!closed && (r.printedTotal == null || r.printedTotal === ''))
            total?.focus({ preventScroll: true })
          else dialogRef.current?.focus({ preventScroll: true })
        }}
      >
        <DialogHeader>
          <DialogTitle>
            {r.vendor || (closed ? 'Receipt record' : 'Review receipt')} ·{' '}
            {r.date || 'Date needed'}
          </DialogTitle>
          <DialogDescription>
            <span className="badge">
              {closed
                ? r.status
                : canConfirm
                  ? 'Ready to post'
                  : 'Needs review'}
            </span>{' '}
            {lastSaved
              ? `Last saved ${ovenTimestamp(lastSaved, w.settings[0])}`
              : 'Unsaved draft'}
          </DialogDescription>
          <div className="receipt-header-actions">
            {purchaseTransactions(w, { ...r, receiptId: r.id }).length > 1 ? (
              <details className="receipt-finance-links">
                <summary>
                  View in Finance (
                  {purchaseTransactions(w, { ...r, receiptId: r.id }).length})
                </summary>
                {purchaseTransactions(w, { ...r, receiptId: r.id }).map((t) => (
                  <p key={t.id}>
                    <RecordLink kind="finance" id={t.id} onOpen={onClose}>
                      {t.date} · {money(t.amount)}
                    </RecordLink>
                  </p>
                ))}
              </details>
            ) : (
              <>
                {purchaseTransactions(w, { ...r, receiptId: r.id }).map((t) => (
                  <RecordLink
                    key={t.id}
                    kind="finance"
                    id={t.id}
                    onOpen={onClose}
                  >
                    View in Finance · {t.date}
                  </RecordLink>
                ))}
              </>
            )}
            <button
              className="text-button receipt-mobile-preview-toggle"
              onClick={viewReceipt}
            >
              Preview
            </button>
            <button
              className="text-button"
              onClick={() => setToolsOpen(!toolsOpen)}
            >
              Details & history
            </button>
            <button
              className="text-button"
              disabled={!onPrevious || busy}
              onClick={() => void navigateReceipt(onPrevious)}
            >
              Previous
            </button>
            <button
              className="text-button"
              disabled={!onNext || busy}
              onClick={() => void navigateReceipt(onNext)}
            >
              Next
            </button>
            {r.fileHash && r.id !== 'uploading' && (
              <a
                className="text-button"
                href={receiptFileEndpoint(r.id, true)}
                download={r.filename || 'receipt'}
              >
                Download
              </a>
            )}
            {!closed && r.fileHash && (
              <button
                className="text-button"
                disabled={busy || !canWrite}
                onClick={() => void onSave('receiptExtract', r)}
              >
                Rescan
              </button>
            )}
          </div>
        </DialogHeader>
        <div className="receipt-review-grid">
          <section className="receipt-preview">
            <div className="button-row receipt-desktop-controls">
              <button className="btn secondary" onClick={() => setZoom(1)}>
                Fit
              </button>
              <button
                className="btn secondary"
                aria-label="Zoom out"
                onClick={() => setZoom(Math.max(0.5, zoom - 0.25))}
              >
                <ZoomOut size={17} />
              </button>
              <span>{Math.round(zoom * 100)}%</span>
              <button
                className="btn secondary"
                aria-label="Zoom in"
                onClick={() => setZoom(Math.min(3, zoom + 0.25))}
              >
                <ZoomIn size={17} />
              </button>
              <button
                className="btn secondary"
                disabled={heic}
                onClick={() => setRotation(rotation + 90)}
              >
                <RotateCw size={17} />
                Rotate
              </button>
              <button
                className="btn secondary"
                disabled={pdf || heic}
                onClick={() => setCrop(!crop)}
              >
                <Crop size={17} />
                {crop ? 'Full view' : 'Crop preview'}
              </button>
            </div>
            {crop && !pdf && !heic && (
              <div className="finance-form-grid">
                {['Top', 'Right', 'Bottom', 'Left'].map((side, index) => (
                  <Field key={side} label={side + ' crop (%)'}>
                    <input
                      type="range"
                      min="0"
                      max="40"
                      value={(r.previewCrop || [8, 8, 8, 8])[index]}
                      onChange={(e) =>
                        update(
                          'previewCrop',
                          (r.previewCrop || [8, 8, 8, 8]).map(
                            (v: number, i: number) =>
                              i === index ? Number(e.target.value) : v,
                          ),
                        )
                      }
                    />
                  </Field>
                ))}
              </div>
            )}
            <div className="receipt-preview-scroll receipt-desktop-document">
              {!r.fileHash ? (
                <p>Manual receipt. No source file attached.</p>
              ) : (
                <ReceiptDocumentPreview
                  id={r.id}
                  localFile={localFile}
                  zoom={zoom}
                  rotation={rotation}
                  crop={crop ? r.previewCrop || [8, 8, 8, 8] : undefined}
                  highlight={active >= 0 ? lines[active] : undefined}
                />
              )}
            </div>
            <small className="receipt-preview-filename">
              {r.filename || 'Original receipt'}
            </small>
          </section>
          <section className="receipt-fields">
            <div className="receipt-details-panel">
              {['failed', 'not_configured', 'partial'].includes(
                r.extractionStatus,
              ) && (
                <p className="receipt-inline-notice">
                  Couldn't read this document. Enter details manually or{' '}
                  <button
                    className="text-button"
                    disabled={busy || !canWrite}
                    onClick={() => void onSave('receiptExtract', r)}
                  >
                    Retry
                  </button>
                  .
                </p>
              )}
              {r.extractionStatus === 'upload_failed' && (
                <p className="receipt-inline-notice">
                  Upload failed.{' '}
                  <button onClick={onRetryUpload} disabled={busy}>
                    Retry upload
                  </button>
                </p>
              )}
              {r.pendingExtraction && (
                <div className="finance-feedback">
                  <strong>Review replacement values</strong>
                  <p>
                    Your current entries stay in place until you explicitly
                    apply the replacement. Saving a draft first preserves your
                    corrections in history.
                  </p>
                  <p>
                    New merchant: {r.pendingExtraction.vendor || 'Unreadable'} ·
                    Date: {r.pendingExtraction.date || 'Unreadable'} · Printed
                    total:{' '}
                    {r.pendingExtraction.total == null
                      ? 'Unreadable'
                      : money(r.pendingExtraction.total)}{' '}
                    · {r.pendingExtraction.lines?.length || 0} lines. Applying
                    replaces current extracted fields; corrections remain in
                    history.
                  </p>
                  <button
                    className="btn secondary"
                    disabled={busy}
                    onClick={() =>
                      void (async () => {
                        const result = await onSave('receiptDraft', r)
                        const saved = result?.receipt_extractions.find(
                          (item: Item) => item.id === r.id,
                        )
                        if (saved)
                          await onSave('receiptApplyExtraction', {
                            id: r.id,
                            updatedAt: saved.updatedAt,
                          })
                      })()
                    }
                  >
                    Apply replacement values
                  </button>
                  <button
                    className="btn secondary"
                    disabled={busy}
                    onClick={() =>
                      void (async () => {
                        const result = await onSave('receiptDraft', r)
                        if (result)
                          await onSave('receiptDismissExtraction', {
                            id: r.id,
                          })
                      })()
                    }
                  >
                    Keep my edits
                  </button>
                </div>
              )}
              <fieldset
                disabled={closed || busy || r.id === 'uploading'}
                className="receipt-metadata"
              >
                <div className="finance-form-grid">
                  <Field label="Merchant">
                    <input
                      aria-label="Merchant"
                      value={r.vendor || ''}
                      enterKeyHint="next"
                      onChange={(e) => update('vendor', e.target.value)}
                    />
                  </Field>
                  <Field label="Receipt date">
                    <input
                      type="date"
                      value={r.date || ''}
                      onChange={(e) => update('date', e.target.value)}
                    />
                  </Field>
                  <Field label="Paid from account">
                    <select
                      value={r.paymentAccount || 'Cash'}
                      onChange={(e) => update('paymentAccount', e.target.value)}
                    >
                      {bookAccounts(w).map((a) => (
                        <option key={a.name}>{a.name}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Payment method">
                    <input
                      aria-label="Payment method"
                      value={r.method || ''}
                      onChange={(e) => update('method', e.target.value)}
                    />
                  </Field>
                  <Field label="Tax treatment">
                    <select
                      value={r.taxTreatment || ''}
                      onChange={(e) => update('taxTreatment', e.target.value)}
                    >
                      <option value="">Confirm tax treatment…</option>
                      <option value="exclusive">
                        Tax added to line amounts
                      </option>
                      <option value="inclusive">
                        Tax already included in line amounts
                      </option>
                    </select>
                  </Field>
                  <Field label="Receipt tax ($)">
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step=".01"
                      aria-label="Receipt tax ($)"
                      value={r.tax ?? ''}
                      enterKeyHint="next"
                      onChange={(e) => update('tax', e.target.value)}
                    />
                    <small>
                      Enter 0 only when confirmed. Included tax is not added
                      again.
                    </small>
                  </Field>
                </div>
                <div className="receipt-inline-adjustments">
                  {[
                    ['receiptDiscount', 'Discount'],
                    ['otherCharges', 'Shipping / fees'],
                    ['adjustment', 'Rounding'],
                  ].map(([key, label]) => (
                    <label key={key}>
                      {label}
                      <input
                        aria-label={label}
                        type="number"
                        step=".01"
                        value={r[key] ?? ''}
                        onChange={(e) => update(key, e.target.value)}
                      />
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
            <div className="receipt-lines-panel">
              <div className="receipt-compact-lines">
                <div className="receipt-table-head">
                  <span>Description / allocation</span>
                  <button
                    className="text-button"
                    title="Type in subtotal"
                    aria-pressed={entryColumn === 'subtotal'}
                    onClick={() => setEntryColumn('subtotal')}
                  >
                    Subtotal ✎
                  </button>
                  <span>Tax</span>
                  <button
                    className="text-button"
                    title="Type in total"
                    aria-pressed={entryColumn === 'total'}
                    onClick={() => setEntryColumn('total')}
                  >
                    Total ✎
                  </button>
                </div>
                <div className="receipt-table-scroll">
                  {lines.map(
                    (l: any, i: number) =>
                      (showExcluded || l.allocation !== 'personal') && (
                        <div className="receipt-compact-row" key={i}>
                          <div>
                            <input
                              aria-label={`Line ${i + 1} description`}
                              disabled={closed || busy}
                              value={l.description || ''}
                              onChange={(e) =>
                                line(i, 'description', e.target.value)
                              }
                            />
                            <div className="receipt-line-tools">
                              <select
                                aria-label={`Line ${i + 1} allocation`}
                                disabled={closed || busy}
                                value={l.allocation || 'unreviewed'}
                                onChange={(e) =>
                                  patchLine(i, {
                                    allocation: e.target.value,
                                    decision:
                                      e.target.value === 'personal'
                                        ? 'personal'
                                        : l.decision === 'inventory'
                                          ? 'inventory'
                                          : 'expense',
                                  })
                                }
                              >
                                {[
                                  'business',
                                  'personal',
                                  'split',
                                  'unreviewed',
                                ].map((v) => (
                                  <option key={v} value={v}>
                                    {v[0].toUpperCase() + v.slice(1)}
                                  </option>
                                ))}
                              </select>
                              {l.allocation === 'personal' && !closed ? (
                                <button
                                  className="text-button"
                                  onClick={() =>
                                    patchLine(i, {
                                      allocation: 'business',
                                      decision: 'expense',
                                    })
                                  }
                                >
                                  Restore
                                </button>
                              ) : (
                                <button
                                  className="text-button"
                                  onClick={() =>
                                    setActive(active === i ? -1 : i)
                                  }
                                >
                                  {l.printedQuantity
                                    ? `${l.printedQuantity} @ ${l.unitPrice ?? '—'} · `
                                    : ''}
                                  {l.decision === 'inventory'
                                    ? matchedItem(l)?.name || 'Item'
                                    : l.category || 'Category'}{' '}
                                  · Edit details
                                </button>
                              )}
                            </div>
                          </div>
                          <input
                            aria-label={`Line ${i + 1} subtotal`}
                            readOnly={entryColumn !== 'subtotal'}
                            type="number"
                            step=".01"
                            disabled={closed || busy}
                            value={
                              receiptLineCents(l) == null
                                ? ''
                                : receiptLineCents(l)! / 100
                            }
                            onChange={(e) =>
                              patchLine(i, {
                                amountMode: 'direct',
                                enteredAmount: e.target.value,
                                lineDiscount: 0,
                              })
                            }
                          />
                          <span>
                            {money(
                              (allocations[i]?.businessTax || 0) +
                                (allocations[i]?.excludedTax || 0),
                            )}
                          </span>
                          <input
                            aria-label={`Line ${i + 1} total`}
                            type="number"
                            step=".01"
                            disabled={closed || busy}
                            readOnly={entryColumn !== 'total'}
                            value={allocations[i]?.fullAmount ?? ''}
                            onChange={(e) => enterLineTotal(i, e.target.value)}
                          />
                        </div>
                      ),
                  )}
                </div>
                <div className="receipt-table-total">
                  <strong>Total</strong>
                  <strong>{shownAmount(totals.subtotal)}</strong>
                  <strong>{shownAmount(totals.tax)}</strong>
                  <strong>{shownAmount(totals.total)}</strong>
                </div>
              </div>
              {!closed && (
                <button
                  className="text-button"
                  onClick={() => update('lines', [...lines, freshLine()])}
                >
                  + Insert new line
                </button>
              )}
              <label>
                <input
                  type="checkbox"
                  checked={showExcluded}
                  onChange={(e) => setShowExcluded(e.target.checked)}
                />{' '}
                Show excluded items
              </label>
              <div className="receipt-reconciliation">
                <label>
                  Receipt total (from receipt)
                  <input
                    aria-label="Receipt total (from receipt)"
                    placeholder="Enter the total printed on the receipt"
                    required
                    type="number"
                    step=".01"
                    disabled={closed || busy}
                    value={r.printedTotal ?? ''}
                    onChange={(e) => update('printedTotal', e.target.value)}
                  />
                </label>
                <strong role="status">
                  Difference{' '}
                  {totals.difference == null ? '—' : money(totals.difference)}{' '}
                  {totals.difference === 0 ? '✓' : '⚠'}
                </strong>
                {!closed && (
                  <button
                    className="text-button"
                    disabled={totals.total == null}
                    onClick={() => update('printedTotal', totals.total)}
                  >
                    Use calculated total ({shownAmount(totals.total)})
                  </button>
                )}
              </div>
              {lines.some((l: any) =>
                ['personal', 'split'].includes(l.allocation),
              ) && (
                <div className="receipt-business-breakdown">
                  <span>
                    Original subtotal (read-only){' '}
                    {shownAmount(
                      Number(
                        r.originalReceipt?.subtotal ??
                          r.subtotal ??
                          totals.subtotal,
                      ),
                    )}
                  </span>
                  <span>
                    Less personal items: –
                    {money(
                      allocations
                        .filter((l) =>
                          ['personal', 'split'].includes(l.allocation),
                        )
                        .reduce(
                          (n, l) =>
                            n +
                            (receiptCents(l.excludedAmount) ?? 0) -
                            (receiptCents(l.excludedTax) ?? 0) -
                            ((receiptCents(l.otherChargesShare) ?? 0) -
                              (receiptCents(l.businessFees) ?? 0)),
                          0,
                        ) / 100,
                    )}
                  </span>
                  <strong>
                    Business subtotal {money(businessSum('businessSubtotal'))}
                  </strong>
                  <span>Business tax {money(businessSum('businessTax'))}</span>
                  <strong>
                    Business total {money(businessSum('postedAmount'))}
                  </strong>
                  <span>Personal total {money(amountFor('personal'))}</span>
                </div>
              )}
              {taxPlan.estimated && <small>Estimated tax allocation</small>}
              {lines.map(
                (l: any, i: number) =>
                  active === i &&
                  (showExcluded || l.allocation !== 'personal') &&
                  (!needsOnly ||
                    receiptLineIssues(l).length ||
                    active === i) && (
                    <div
                      className={
                        'receipt-line ' + (active === i ? 'selected' : '')
                      }
                      key={i}
                    >
                      {!closed && (
                        <label>
                          <input
                            type="checkbox"
                            aria-label={'Select line ' + (i + 1)}
                            checked={selectedLines.includes(i)}
                            onChange={(e) =>
                              setSelectedLines(
                                e.target.checked
                                  ? [...selectedLines, i]
                                  : selectedLines.filter((n) => n !== i),
                              )
                            }
                          />{' '}
                          Select line {i + 1}
                        </label>
                      )}
                      <button
                        className="receipt-row-summary"
                        aria-expanded={active === i}
                        aria-controls={'receipt-editor-' + i}
                        onClick={() => setActive(active === i ? -1 : i)}
                      >
                        <span>
                          <strong>{l.description || `Item ${i + 1}`}</strong>
                          <small>
                            {l.amountMode === 'quantity'
                              ? `${l.printedQuantity || '—'} × ${l.unitPrice || '—'}`
                              : l.printedQuantity
                                ? `${l.printedQuantity} ${l.printedUnit || 'purchased'}`
                                : 'Direct amount'}{' '}
                            ·{' '}
                            {l.decision === 'inventory'
                              ? matchedItem(l)?.name || 'Inventory match needed'
                              : l.decision === 'expense'
                                ? l.category || 'Choose category'
                                : l.decision === 'personal'
                                  ? 'Personal / excluded'
                                  : 'Choose use'}
                          </small>
                          <span
                            className={
                              'receipt-review-status ' +
                              (receiptLineIssues(l).length
                                ? 'needs-review'
                                : '')
                            }
                          >
                            {receiptLineIssues(l).join(' · ') ||
                              'Ready for confirmation'}
                          </span>
                        </span>
                        <span>
                          <strong>
                            {shownAmount(
                              receiptLineCents(l) == null
                                ? null
                                : receiptLineCents(l)! / 100,
                            )}
                          </strong>
                          <small>
                            {active === i ? 'Done editing' : 'Edit'}
                          </small>
                        </span>
                      </button>
                      {active === i && (
                        <div
                          id={'receipt-editor-' + i}
                          className="receipt-row-editor"
                        >
                          <div className="panel-heading">
                            <button
                              className="btn secondary"
                              onClick={() => {
                                setActive(i)
                                viewReceipt()
                              }}
                            >
                              Line {i + 1} · show on receipt
                            </button>
                            {l.confidence != null && (
                              <Badge confidence={l.confidence} />
                            )}
                            {!closed && (
                              <button
                                className="btn secondary"
                                disabled={busy}
                                onClick={() => {
                                  patchLine(i, {
                                    allocation: 'split',
                                    splitMethod: 'percent',
                                    businessPercent: '',
                                    quantityAllocationConfirmed: false,
                                  })
                                }}
                              >
                                Split line
                              </button>
                            )}
                            {!closed && (
                              <button
                                className="btn secondary"
                                aria-label={'Remove line ' + (i + 1)}
                                disabled={busy}
                                onClick={() =>
                                  patchLine(i, {
                                    allocation: 'personal',
                                    decision: 'personal',
                                  })
                                }
                              >
                                <X size={16} />
                              </button>
                            )}
                          </div>
                          <div className="finance-form-grid">
                            <Field label="Description">
                              <input
                                disabled={
                                  closed || busy || r.id === 'uploading'
                                }
                                value={l.description}
                                onChange={(e) =>
                                  line(i, 'description', e.target.value)
                                }
                              />
                            </Field>
                            <Field label="How to enter the amount">
                              <select
                                disabled={closed || busy}
                                value={l.amountMode || 'direct'}
                                onChange={(e) =>
                                  patchLine(i, {
                                    amountMode: e.target.value,
                                    enteredAmount: l.enteredAmount ?? l.amount,
                                    lineDiscount: l.lineDiscount ?? 0,
                                  })
                                }
                              >
                                <option value="direct">
                                  Direct line amount
                                </option>
                                <option value="quantity">
                                  Quantity × unit price
                                </option>
                              </select>
                            </Field>
                            {l.amountMode === 'quantity' ? (
                              <>
                                <Field label="Quantity purchased">
                                  <input
                                    type="number"
                                    inputMode="decimal"
                                    min="0"
                                    step="any"
                                    disabled={closed || busy}
                                    value={l.printedQuantity ?? ''}
                                    onChange={(e) =>
                                      line(i, 'printedQuantity', e.target.value)
                                    }
                                    enterKeyHint="next"
                                  />
                                </Field>
                                <Field label="Unit price ($)">
                                  <input
                                    type="number"
                                    inputMode="decimal"
                                    min="0"
                                    step=".01"
                                    disabled={closed || busy}
                                    value={l.unitPrice ?? ''}
                                    onChange={(e) =>
                                      line(i, 'unitPrice', e.target.value)
                                    }
                                    enterKeyHint="next"
                                  />
                                </Field>
                              </>
                            ) : (
                              <Field label="Direct line amount ($)">
                                <input
                                  aria-label="Direct line amount ($)"
                                  type="number"
                                  inputMode="decimal"
                                  min="0"
                                  step=".01"
                                  disabled={closed || busy}
                                  value={l.enteredAmount ?? l.amount ?? ''}
                                  onChange={(e) =>
                                    patchLine(i, {
                                      amountMode: 'direct',
                                      enteredAmount: e.target.value,
                                    })
                                  }
                                  enterKeyHint="next"
                                />
                                <small>
                                  The whole line amount, not a unit price.
                                </small>
                              </Field>
                            )}
                            <Field label="Additional line discount ($)">
                              <input
                                type="number"
                                inputMode="decimal"
                                min="0"
                                step=".01"
                                disabled={closed || busy}
                                value={l.lineDiscount ?? ''}
                                onChange={(e) =>
                                  patchLine(i, {
                                    amountMode: l.amountMode || 'direct',
                                    enteredAmount: l.enteredAmount ?? l.amount,
                                    lineDiscount: e.target.value,
                                  })
                                }
                                enterKeyHint="next"
                              />
                              <small>
                                Leave blank if already included in the amount.
                              </small>
                            </Field>
                            <details className="finance-full">
                              <summary>Printed package details</summary>
                              <div className="finance-form-grid">
                                <Field label="Printed purchase count">
                                  <input
                                    type="number"
                                    inputMode="decimal"
                                    step="any"
                                    disabled={closed || busy}
                                    value={l.printedQuantity ?? ''}
                                    onChange={(e) =>
                                      line(i, 'printedQuantity', e.target.value)
                                    }
                                  />
                                </Field>
                                <Field label="Purchasing package">
                                  <input
                                    disabled={closed || busy}
                                    value={l.printedUnit ?? ''}
                                    onChange={(e) =>
                                      line(i, 'printedUnit', e.target.value)
                                    }
                                  />
                                </Field>
                              </div>
                              {l.discounts != null && (
                                <p>
                                  Imported line discount already reflected:{' '}
                                  {money(Number(l.discounts))}
                                </p>
                              )}
                            </details>
                            {l.allocation === 'personal' && !closed && (
                              <button
                                className="btn secondary"
                                disabled={busy}
                                onClick={() =>
                                  patchLine(i, {
                                    allocation: 'business',
                                    decision: l.itemId
                                      ? 'inventory'
                                      : 'expense',
                                  })
                                }
                              >
                                Restore to business
                              </button>
                            )}
                            <Field label="Taxable status">
                              <select
                                disabled={closed || busy}
                                value={l.taxableStatus || 'unknown'}
                                onChange={(e) =>
                                  line(i, 'taxableStatus', e.target.value)
                                }
                              >
                                <option value="unknown">
                                  Unknown — estimated allocation
                                </option>
                                <option value="taxable">Taxable</option>
                                <option value="exempt">Tax exempt</option>
                              </select>
                            </Field>
                            <Field label="Applicable tax rate (%)">
                              <input
                                type="number"
                                min="0"
                                max="100"
                                step="any"
                                disabled={
                                  closed || busy || l.taxableStatus === 'exempt'
                                }
                                value={l.taxRate ?? ''}
                                onChange={(e) =>
                                  line(i, 'taxRate', e.target.value)
                                }
                              />
                              <small>
                                Only enter a confirmed rate for this item. Leave
                                unknown rates blank.
                              </small>
                            </Field>
                            <Field label="Actual line tax ($)">
                              <input
                                type="number"
                                min="0"
                                step=".01"
                                disabled={closed || busy}
                                value={l.lineTax ?? ''}
                                onChange={(e) =>
                                  line(i, 'lineTax', e.target.value)
                                }
                              />
                              <small>
                                Printed line tax overrides the rate; leave blank
                                if unavailable.
                              </small>
                            </Field>
                            <Field label="Allocation">
                              <select
                                disabled={closed || busy}
                                value={
                                  l.allocation ??
                                  (l.decision === 'personal'
                                    ? 'personal'
                                    : ['inventory', 'expense'].includes(
                                          l.decision,
                                        )
                                      ? 'business'
                                      : 'unreviewed')
                                }
                                onChange={(e) =>
                                  patchLine(i, {
                                    allocation: e.target.value,
                                    decision:
                                      e.target.value === 'personal'
                                        ? 'personal'
                                        : l.decision === 'inventory'
                                          ? 'inventory'
                                          : e.target.value === 'unreviewed'
                                            ? ''
                                            : 'expense',
                                    quantityAllocationConfirmed: false,
                                  })
                                }
                              >
                                <option value="unreviewed">Unreviewed</option>
                                <option value="business">Business</option>
                                <option value="personal">
                                  Personal — exclude from business
                                </option>
                                <option value="split">Split</option>
                              </select>
                            </Field>
                            {r.adjustmentAllocation === 'manual' && (
                              <Field label="Adjusted line total including actual tax / discounts / fees">
                                <input
                                  type="number"
                                  step=".01"
                                  disabled={closed || busy}
                                  value={l.adjustedAmount ?? ''}
                                  onChange={(e) =>
                                    line(i, 'adjustedAmount', e.target.value)
                                  }
                                />
                              </Field>
                            )}
                            {l.allocation === 'split' && (
                              <>
                                <Field label="Financial allocation method">
                                  <select
                                    disabled={closed || busy}
                                    value={l.splitMethod || 'percent'}
                                    onChange={(e) =>
                                      line(i, 'splitMethod', e.target.value)
                                    }
                                  >
                                    <option value="percent">
                                      Business percentage
                                    </option>
                                    <option value="amount">
                                      Business amount (including allocated
                                      adjustments)
                                    </option>
                                  </select>
                                </Field>
                                <Field
                                  label={
                                    l.splitMethod === 'amount'
                                      ? 'Business amount'
                                      : 'Business percentage'
                                  }
                                >
                                  <input
                                    type="number"
                                    step=".01"
                                    disabled={closed || busy}
                                    value={
                                      (l.splitMethod === 'amount'
                                        ? l.businessAmount
                                        : l.businessPercent) ?? ''
                                    }
                                    onChange={(e) =>
                                      patchLine(i, {
                                        [l.splitMethod === 'amount'
                                          ? 'businessAmount'
                                          : 'businessPercent']: e.target.value,
                                        quantityAllocationConfirmed: false,
                                      })
                                    }
                                  />
                                </Field>
                                <p className="finance-full">
                                  Adjusted line{' '}
                                  {money(allocations[i]?.fullAmount || 0)} ×
                                  business percentage (or the entered business
                                  amount) ={' '}
                                  {money(allocations[i]?.postedAmount || 0)}{' '}
                                  business;{' '}
                                  {money(allocations[i]?.excludedAmount || 0)}{' '}
                                  excluded. Original amount and printed quantity
                                  stay intact. Stock uses only the separately
                                  confirmed business quantity below.
                                </p>
                                {l.decision === 'inventory' && (
                                  <label className="finance-full">
                                    <input
                                      type="checkbox"
                                      disabled={closed || busy}
                                      checked={!!l.quantityAllocationConfirmed}
                                      onChange={(e) =>
                                        line(
                                          i,
                                          'quantityAllocationConfirmed',
                                          e.target.checked,
                                        )
                                      }
                                    />{' '}
                                    I confirmed the business quantity and
                                    allocated cost correspond, including any
                                    package conversion. No stock quantity is
                                    inferred from the percentage.
                                  </label>
                                )}
                              </>
                            )}
                            {l.decision !== 'personal' && (
                              <Field label="Business recording">
                                <select
                                  disabled={
                                    closed || busy || r.id === 'uploading'
                                  }
                                  value={l.decision}
                                  onChange={(e) =>
                                    line(i, 'decision', e.target.value)
                                  }
                                >
                                  <option value="">Review and choose…</option>
                                  <option value="inventory">
                                    Receive / match inventory item
                                  </option>
                                  <option value="expense">
                                    Other expense · exclude from inventory
                                  </option>
                                </select>
                              </Field>
                            )}
                            {l.suggestedDecision && !closed && (
                              <p>
                                {l.suggestionSource === 'name'
                                  ? 'Suggested name match — review'
                                  : 'Previously confirmed match'}
                                :{' '}
                                {l.suggestedDecision === 'inventory'
                                  ? inventoryItems.find(
                                      (x) => x.id === l.suggestedItemId,
                                    )?.name
                                  : l.suggestedCategory}
                                .{' '}
                                <button
                                  className="btn secondary"
                                  onClick={() =>
                                    setR({
                                      ...r,
                                      lines: lines.map((x: any, j: number) =>
                                        j === i
                                          ? {
                                              ...x,
                                              decision: l.suggestedDecision,
                                              itemId: l.suggestedItemId,
                                              itemTable:
                                                l.suggestedItemTable ||
                                                'ingredients',
                                              category:
                                                l.suggestedCategory ||
                                                l.category,
                                            }
                                          : x,
                                      ),
                                    })
                                  }
                                >
                                  Use suggestion
                                </button>
                              </p>
                            )}
                            {l.decision === 'inventory' && (
                              <>
                                <Field label="Search inventory items">
                                  <input
                                    disabled={closed || busy}
                                    value={itemSearch[i] || ''}
                                    onChange={(e) =>
                                      setItemSearch((old) => ({
                                        ...old,
                                        [i]: e.target.value,
                                      }))
                                    }
                                    placeholder="Search name, variant, SKU or type"
                                  />
                                </Field>
                                <Field label="Match inventory item">
                                  <select
                                    aria-label="Match inventory item"
                                    disabled={
                                      closed || busy || r.id === 'uploading'
                                    }
                                    value={
                                      l.createNew
                                        ? 'new'
                                        : l.itemId
                                          ? `${l.itemTable || 'ingredients'}:${l.itemId}`
                                          : ''
                                    }
                                    onChange={(e) => {
                                      if (e.target.value === 'new') {
                                        setCreatingLine(i)
                                        return
                                      }
                                      const chosen = inventoryItems.find(
                                        (x) =>
                                          `${x.itemTable}:${x.id}` ===
                                          e.target.value,
                                      )
                                      patchLine(i, {
                                        createNew: e.target.value === 'new',
                                        itemCreationId: crypto.randomUUID(),
                                        itemId: chosen?.id || '',
                                        itemTable:
                                          chosen?.itemTable || 'ingredients',
                                        quantity: null,
                                        stockQuantityConfirmed: false,
                                        unit:
                                          chosen?.storageUnit ||
                                          chosen?.unit ||
                                          '',
                                        packageContentsConfirmed: false,
                                      })
                                    }}
                                  >
                                    <option value="">
                                      Choose an existing inventory item…
                                    </option>
                                    <option value="new">
                                      Create new inventory item…
                                    </option>
                                    {inventoryGroups.map(({ kind, label }) => (
                                      <optgroup key={kind} label={label}>
                                        {inventoryItems
                                          .filter(
                                            (x) =>
                                              x.inventoryKind === kind &&
                                              (x.id === l.itemId ||
                                                `${x.name} ${x.variant || ''} ${x.sku || ''} ${label}`
                                                  .toLowerCase()
                                                  .includes(
                                                    (
                                                      itemSearch[i] || ''
                                                    ).toLowerCase(),
                                                  )),
                                          )
                                          .map((x) => (
                                            <option
                                              key={`${x.itemTable}:${x.id}`}
                                              value={`${x.itemTable}:${x.id}`}
                                            >
                                              {x.name}
                                              {x.variant
                                                ? ` · ${x.variant}`
                                                : ''}
                                              {x.sku ? ` · SKU ${x.sku}` : ''} ·{' '}
                                              {label}
                                            </option>
                                          ))}
                                      </optgroup>
                                    ))}
                                    {l.itemId && !matchedItem(l) && (
                                      <option
                                        value={`${l.itemTable || 'ingredients'}:${l.itemId}`}
                                      >
                                        Saved item unavailable — reload the Oven
                                        before posting
                                      </option>
                                    )}
                                  </select>
                                </Field>
                                {!l.createNew && matchedItem(l) && !closed && (
                                  <details className="finance-full">
                                    <summary>
                                      Use saved supplier URL / update product
                                      details
                                    </summary>
                                    <ProductLinkImport
                                      settings={w.settings[0]}
                                      draft={{
                                        ...matchedItem(l),
                                        ...l.productDetails,
                                      }}
                                      existing
                                      onWorkspace={(updated) =>
                                        onWorkspace?.(updated)
                                      }
                                      onBusyChange={setImportBusy}
                                      apply={(patch) =>
                                        patchLine(i, {
                                          productDetails: {
                                            ...l.productDetails,
                                            ...patch,
                                          },
                                        })
                                      }
                                    />
                                  </details>
                                )}
                                {l.createNew && (
                                  <>
                                    <Field label="New item type">
                                      <select
                                        disabled={closed || busy}
                                        value={l.usedAs || 'ingredient'}
                                        onChange={(e) =>
                                          patchLine(i, {
                                            usedAs: e.target.value,
                                            itemTable:
                                              e.target.value === 'resale'
                                                ? 'products'
                                                : 'ingredients',
                                            unit: '',
                                            stockQuantityConfirmed: false,
                                          })
                                        }
                                      >
                                        {inventoryGroups.map(
                                          ({ kind, label }) => (
                                            <option key={kind} value={kind}>
                                              {label}
                                            </option>
                                          ),
                                        )}
                                      </select>
                                    </Field>
                                    {!closed && (
                                      <div className="finance-full">
                                        <ProductLinkImport
                                          settings={w.settings[0]}
                                          draft={{
                                            ...l,
                                            name: l.description,
                                            workflow:
                                              l.usedAs === 'resale'
                                                ? 'resale'
                                                : undefined,
                                          }}
                                          onWorkspace={(updated) =>
                                            onWorkspace?.(updated)
                                          }
                                          onBusyChange={setImportBusy}
                                          apply={(patch) => {
                                            const { name, ...details } = patch
                                            patchLine(i, {
                                              ...details,
                                              ...(name
                                                ? { description: name }
                                                : {}),
                                            })
                                          }}
                                        />
                                        <InventoryProductFields
                                          value={l}
                                          change={(key, value) =>
                                            line(i, key, value)
                                          }
                                        />
                                      </div>
                                    )}
                                    {l.usedAs === 'resale' && (
                                      <>
                                        <Field label="Internal SKU (optional)">
                                          <input
                                            value={l.sku || ''}
                                            disabled={closed || busy}
                                            onChange={(e) =>
                                              line(i, 'sku', e.target.value)
                                            }
                                          />
                                        </Field>
                                        <Field label="Retail selling price (optional; never inferred)">
                                          <input
                                            type="number"
                                            value={l.retailPrice ?? ''}
                                            disabled={closed || busy}
                                            onChange={(e) =>
                                              line(
                                                i,
                                                'retailPrice',
                                                e.target.value,
                                              )
                                            }
                                          />
                                        </Field>
                                      </>
                                    )}
                                    {l.usedAs === 'material' && (
                                      <>
                                        <Field label="Material type">
                                          <select
                                            value={l.materialType || 'other'}
                                            disabled={closed || busy}
                                            onChange={(e) =>
                                              patchLine(i, {
                                                materialType: e.target.value,
                                                fabricTracking: 'length',
                                                pieceMode: 'aggregate',
                                              })
                                            }
                                          >
                                            <option value="other">Other</option>
                                            <option value="fabric">
                                              Fabric
                                            </option>
                                            <option value="yarn">Yarn</option>
                                          </select>
                                        </Field>
                                        {l.materialType === 'fabric' && (
                                          <div className="finance-full">
                                            <FabricFields
                                              value={l}
                                              change={(key, value) =>
                                                line(i, key, value)
                                              }
                                            />
                                          </div>
                                        )}
                                      </>
                                    )}
                                    <p className="finance-full">
                                      Create an empty item and match it to this
                                      line, or create it when confirming the
                                      receipt. Other matches stay in this draft.
                                      Stock is received only on confirmation.
                                    </p>
                                    {!closed && (
                                      <button
                                        className="btn secondary"
                                        disabled={busy || importBusy}
                                        onClick={() =>
                                          void onSave('receiptCreateItem', {
                                            ...r,
                                            lineIndex: i,
                                          })
                                        }
                                      >
                                        Create item and match line
                                      </button>
                                    )}
                                  </>
                                )}
                                {(l.itemTable === 'products' ||
                                  (l.createNew && l.usedAs === 'resale')) && (
                                  <>
                                    {l.unit && l.unit !== 'each' && (
                                      <>
                                        <Field label="Items per purchase package">
                                          <input
                                            type="number"
                                            min="1"
                                            step="1"
                                            disabled={closed || busy}
                                            value={l.itemsPerUnit ?? ''}
                                            onChange={(e) =>
                                              patchLine(i, {
                                                itemsPerUnit: e.target.value,
                                                packageContentsConfirmed: false,
                                              })
                                            }
                                          />
                                        </Field>
                                        <label className="finance-full">
                                          <input
                                            type="checkbox"
                                            disabled={closed || busy}
                                            checked={
                                              l.packageContentsConfirmed ===
                                              true
                                            }
                                            onChange={(e) =>
                                              line(
                                                i,
                                                'packageContentsConfirmed',
                                                e.target.checked,
                                              )
                                            }
                                          />{' '}
                                          I confirmed the items in each purchase
                                          package.
                                        </label>
                                      </>
                                    )}
                                    <p className="finance-full" role="status">
                                      {l.quantity || '—'}{' '}
                                      {l.unit || 'purchase units'} ×{' '}
                                      {l.unit === 'each'
                                        ? 1
                                        : l.itemsPerUnit || '—'}{' '}
                                      items ={' '}
                                      {l.quantity &&
                                      (l.unit === 'each' || l.itemsPerUnit)
                                        ? Number(l.quantity) *
                                          (l.unit === 'each'
                                            ? 1
                                            : Number(l.itemsPerUnit))
                                        : '—'}{' '}
                                      sellable units. Retail selling price stays
                                      unchanged.
                                    </p>
                                  </>
                                )}
                                <Field label="Business quantity received">
                                  <input
                                    type="number"
                                    inputMode="decimal"
                                    step="any"
                                    enterKeyHint="next"
                                    value={l.quantity ?? ''}
                                    disabled={
                                      closed || busy || r.id === 'uploading'
                                    }
                                    onChange={(e) =>
                                      line(i, 'quantity', e.target.value)
                                    }
                                  />
                                </Field>
                                <Field label="Unit received">
                                  <select
                                    value={l.unit}
                                    disabled={
                                      closed || busy || r.id === 'uploading'
                                    }
                                    onChange={(e) =>
                                      line(i, 'unit', e.target.value)
                                    }
                                  >
                                    <option value="">
                                      Confirm stock unit…
                                    </option>
                                    {(l.itemTable === 'products' ||
                                    (l.createNew && l.usedAs === 'resale')
                                      ? [
                                          'each',
                                          'pack',
                                          'case',
                                          'box',
                                          'bundle',
                                        ]
                                      : isFabric(
                                            l.createNew ? l : matchedItem(l),
                                          )
                                        ? [
                                            ...fabricUnitOptions(
                                              (l.createNew ? l : matchedItem(l))
                                                ?.fabricTracking,
                                            ),
                                            ...((l.createNew
                                              ? l
                                              : matchedItem(l)
                                            )?.fabricTracking === 'length'
                                              ? ['bolt', 'roll']
                                              : []),
                                          ]
                                        : Object.keys(
                                            ingredientUnits(
                                              w.ingredients.find(
                                                (item) => item.id === l.itemId,
                                              )?.conversions,
                                            ),
                                          )
                                    ).map((u) => (
                                      <option key={u} value={u}>
                                        {unitLabel(u)}
                                      </option>
                                    ))}
                                  </select>
                                </Field>
                                {isFabric(l.createNew ? l : matchedItem(l)) && (
                                  <>
                                    <p className="finance-full">
                                      Fabric:{' '}
                                      {
                                        (l.createNew ? l : matchedItem(l))
                                          ?.fabricWidth
                                      }{' '}
                                      {
                                        (l.createNew ? l : matchedItem(l))
                                          ?.widthUnit
                                      }{' '}
                                      wide. Different widths or separate pieces
                                      need their own Craft Materials record
                                      before matching.
                                    </p>
                                    {['bolt', 'roll'].includes(l.unit) && (
                                      <>
                                        <Field label="Usable length per bolt / roll">
                                          <input
                                            value={l.usableLength ?? ''}
                                            disabled={closed || busy}
                                            onChange={(e) =>
                                              line(
                                                i,
                                                'usableLength',
                                                e.target.value,
                                              )
                                            }
                                          />
                                        </Field>
                                        <Field label="Usable length unit">
                                          <select
                                            value={l.usableLengthUnit || ''}
                                            disabled={closed || busy}
                                            onChange={(e) =>
                                              line(
                                                i,
                                                'usableLengthUnit',
                                                e.target.value,
                                              )
                                            }
                                          >
                                            <option value="">
                                              Confirm length unit…
                                            </option>
                                            {fabricUnitOptions('length').map(
                                              (u) => (
                                                <option key={u}>{u}</option>
                                              ),
                                            )}
                                          </select>
                                        </Field>
                                        <label className="finance-full">
                                          <input
                                            type="checkbox"
                                            disabled={closed || busy}
                                            checked={l.lengthConfirmed === true}
                                            onChange={(e) =>
                                              line(
                                                i,
                                                'lengthConfirmed',
                                                e.target.checked,
                                              )
                                            }
                                          />{' '}
                                          I confirmed the usable length per bolt
                                          / roll.
                                        </label>
                                      </>
                                    )}
                                  </>
                                )}
                                <Field label="Lot (optional)">
                                  <input
                                    value={l.lot || ''}
                                    disabled={
                                      closed || busy || r.id === 'uploading'
                                    }
                                    onChange={(e) =>
                                      line(i, 'lot', e.target.value)
                                    }
                                  />
                                </Field>
                                {supportsExpiry(
                                  l.createNew ? l : matchedItem(l),
                                ) && (
                                  <Field label="Expiration (optional)">
                                    <input
                                      type="date"
                                      value={l.expires || ''}
                                      disabled={
                                        closed || busy || r.id === 'uploading'
                                      }
                                      onChange={(e) =>
                                        line(i, 'expires', e.target.value)
                                      }
                                    />
                                  </Field>
                                )}
                                <label className="finance-full">
                                  <input
                                    type="checkbox"
                                    disabled={
                                      closed || busy || r.id === 'uploading'
                                    }
                                    checked={!!l.stockQuantityConfirmed}
                                    onChange={(e) =>
                                      line(
                                        i,
                                        'stockQuantityConfirmed',
                                        e.target.checked,
                                      )
                                    }
                                  />{' '}
                                  I confirmed the received quantity and stock
                                  unit, including package contents where
                                  applicable.
                                </label>
                                <p className="finance-full">
                                  Use only the confirmed business quantity, not
                                  the OCR package count. Tax and charges use the
                                  visible allocation method. Current stock cost
                                  uses a weighted average; prior costs stay in
                                  history.
                                </p>
                              </>
                            )}
                            {l.decision === 'expense' && (
                              <Field label="Expense category">
                                <select
                                  value={l.category}
                                  disabled={
                                    closed || busy || r.id === 'uploading'
                                  }
                                  onChange={(e) =>
                                    line(i, 'category', e.target.value)
                                  }
                                >
                                  <option value="">Choose category…</option>
                                  {expenseCategories.map((c) => (
                                    <option key={c}>{c}</option>
                                  ))}
                                </select>
                              </Field>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ),
              )}
              {!closed && purchaseCandidates.length > 0 && (
                <div className="finance-feedback">
                  <strong>Possible existing purchase</strong>
                  <p>
                    {purchaseCandidates
                      .map((t) => `${t.name} · ${t.date} · ${money(t.amount)}`)
                      .join('; ')}
                    . Merchant, date and amount match. Review the evidence;
                    attach below if this is the same purchase.
                  </p>
                </div>
              )}
              {duplicates.length > 0 && (
                <div className="finance-feedback">
                  <strong>Possible duplicate receipt</strong>
                  {duplicates.map((d) => (
                    <p key={d.id}>
                      {d.vendor || d.name} · {d.date} · {money(d.total)} ·{' '}
                      {d.status}
                    </p>
                  ))}
                  {!closed && (
                    <label>
                      <input
                        type="checkbox"
                        checked={!!r.duplicateReviewed}
                        onChange={(e) =>
                          update('duplicateReviewed', e.target.checked)
                        }
                      />{' '}
                      I reviewed the merchant, date, amount and available
                      document evidence. This is a separate purchase.
                    </label>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
        {toolsOpen && (
          <aside
            className="receipt-tools-drawer"
            aria-label="Receipt details and history"
          >
            <button
              className="btn secondary"
              onClick={() => setToolsOpen(false)}
            >
              Back to editing
            </button>
            <details className="receipt-adjustments">
              <summary>Discounts, fees & more details</summary>
              <div className="finance-form-grid">
                {[
                  ['adjustmentReason', 'Rounding explanation', 'text'],
                  ['receivedDate', 'Inventory received date', 'date'],
                  ['receiptNumber', 'Receipt / invoice number', 'text'],
                  ['currency', 'Printed currency (ISO code, optional)', 'text'],
                ].map(([key, label, type]) => (
                  <Field key={key} label={label}>
                    <input
                      type={type}
                      inputMode={type === 'number' ? 'decimal' : undefined}
                      enterKeyHint="next"
                      step={type === 'number' ? '.01' : undefined}
                      value={r[key] ?? ''}
                      disabled={closed || busy}
                      onChange={(e) => update(key, e.target.value)}
                    />
                  </Field>
                ))}
              </div>
              <p>
                Only enter discounts and fees that are not already reflected in
                the line amounts. The original receipt total is required for
                reconciliation. Rounding is limited to five cents and requires
                an explanation.
              </p>
              {r.discounts != null && (
                <p>
                  Imported discount (already reflected):{' '}
                  {money(Number(r.discounts))}.
                </p>
              )}
            </details>{' '}
            <details>
              <summary>View calculation & history</summary>
              {r.originalReceipt && (
                <details>
                  <summary>Original receipt values before review edits</summary>
                  <p>
                    Subtotal {shownAmount(r.originalReceipt.subtotal)} ·
                    discounts{' '}
                    {shownAmount(
                      r.originalReceipt.receiptDiscount ??
                        r.originalReceipt.discounts,
                    )}{' '}
                    · tax {shownAmount(r.originalReceipt.tax)} · total{' '}
                    {shownAmount(
                      r.originalReceipt.printedTotal ?? r.originalReceipt.total,
                    )}
                  </p>
                  {r.originalReceipt.lines?.map((l: any, i: number) => (
                    <p key={i}>
                      {l.description || `Item ${i + 1}`} ·{' '}
                      {shownAmount(
                        receiptLineCents(l) == null
                          ? null
                          : receiptLineCents(l)! / 100,
                      )}
                    </p>
                  ))}
                </details>
              )}
              {r.postedLines?.map((l: any, i: number) => (
                <p key={i}>
                  {l.description}: {money(l.postedAmount)} ·{' '}
                  {l.estimatedTax
                    ? 'estimated tax allocation'
                    : 'allocated tax'}{' '}
                  {l.adjustmentAllocation === 'manual'
                    ? 'included in custom cost'
                    : money(l.taxShare || 0)}{' '}
                  · other charges{' '}
                  {l.adjustmentAllocation === 'manual'
                    ? 'included in custom cost'
                    : money(l.otherChargesShare ?? 0)}{' '}
                  {l.normalizedQuantity
                    ? `· received ${l.normalizedQuantity} base units · previous unit cost ${l.priorCost} → ${l.newCost}`
                    : ''}
                </p>
              ))}
              {r.history?.map((h: any, i: number) => (
                <p key={i}>
                  {h.action} · {h.at}
                </p>
              ))}
            </details>
            {!closed && (
              <details>
                <summary>Attach to an existing purchase instead</summary>
                <p>
                  This links the original receipt without changing inventory or
                  posting another transaction. The purchase must equal only the
                  business allocation and cannot receive new stock. Your edits
                  are saved before attachment.
                </p>
                <label>
                  Existing purchase
                  <select
                    value={matchId}
                    onChange={(e) => setMatchId(e.target.value)}
                  >
                    <option value="">Choose a purchase</option>
                    {(w.finance_transactions || [])
                      .filter(
                        (t) =>
                          ['expense', 'bill'].includes(t.kind) &&
                          !t.reversedBy &&
                          !t.receiptId,
                      )
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} · {t.date} · {money(t.amount)}
                        </option>
                      ))}
                  </select>
                </label>
                <button
                  className="btn secondary"
                  disabled={busy || !canWrite || !matchId}
                  onClick={() =>
                    void (async () => {
                      const saved = await onSave('receiptDraft', r)
                      if (saved)
                        await onSave('receiptMatch', {
                          id: r.id,
                          transactionId: matchId,
                        })
                    })()
                  }
                >
                  Confirm attachment only
                </button>
              </details>
            )}
          </aside>
        )}
        {confirming && (
          <section
            className="receipt-confirmation"
            aria-label="Confirm receipt effects"
            tabIndex={-1}
          >
            <h3>Check what happens next</h3>
            {!canConfirm && (
              <p role="alert">
                Complete the item decisions, receipt amounts, merchant and
                purchase date before posting.
              </p>
            )}
            <dl>
              <div>
                <dt>Business expense</dt>
                <dd>{money(amountFor('expense'))}</dd>
              </div>
              <div>
                <dt>Inventory acquisition (asset)</dt>
                <dd>{money(amountFor('inventory'))}</dd>
              </div>
              <div>
                <dt>Personal — excluded from business</dt>
                <dd>{money(amountFor('personal'))}</dd>
              </div>
              <div>
                <dt>Unresolved items</dt>
                <dd>{unresolved}</dd>
              </div>
            </dl>
            {allocations
              .filter(
                (l) =>
                  l.decision === 'inventory' && l.allocation !== 'personal',
              )
              .map((l, i) => (
                <p key={i}>
                  Receive {l.quantity} {l.unit} ·{' '}
                  {matchedItem(l)?.name || l.description}
                  {l.itemsPerUnit
                    ? ` · ${l.itemsPerUnit} items per package`
                    : ''}
                </p>
              ))}
            <button
              className="btn secondary"
              onClick={() => setConfirming(false)}
            >
              Back to editing
            </button>
          </section>
        )}
        <div className="finance-sticky-actions">
          <span className="receipt-footer-status" role="status">
            {closed
              ? 'Original receipt preserved'
              : r.extractionStatus === 'processing'
                ? 'Reading receipt…'
                : r.printedTotal == null || r.printedTotal === ''
                  ? 'Enter the receipt total to finish.'
                  : canConfirm
                    ? 'Ready to post.'
                    : [...totals.errors, ...allocationErrors][0] ||
                      (unresolved
                        ? 'Review line details to finish.'
                        : 'Check merchant, date and receipt total.')}
            {phase === 'saving' && ' Saving draft…'}
          </span>
          <FormErrorNotice
            reveal={!!error}
            message={
              error ||
              (phase === 'failed'
                ? 'Draft could not be saved. Your edits are still here. Use Save as draft to retry.'
                : '')
            }
          />
          <button
            className="btn secondary"
            disabled={busy}
            onClick={() => void navigateReceipt(onClose)}
          >
            Close
          </button>
          {closed && r.status === 'posted' && (
            <div>
              <Field label="Correction reason">
                <input
                  value={correctionReason}
                  onChange={(e) => setCorrectionReason(e.target.value)}
                />
              </Field>
              <button
                className="btn secondary"
                disabled={busy || !canWrite || !correctionReason.trim()}
                onClick={() =>
                  void onSave('receiptCorrect', {
                    id: r.id,
                    reason: correctionReason,
                  })
                }
              >
                Reverse business postings & reopen review
              </button>
              <p>
                Existing reversal checks apply, including available stock. The
                original posting and review remain in the audit history.
              </p>
            </div>
          )}
          {!closed && (
            <>
              <button
                className="btn secondary"
                disabled={busy || !canWrite || r.id === 'uploading'}
                onClick={() => void onSave('receiptCancel', r)}
              >
                Cancel receipt
              </button>
              <button
                className="btn secondary"
                disabled={busy || !canWrite || r.id === 'uploading'}
                onClick={() => void onSave('receiptDraft', r)}
              >
                Save as draft
              </button>
              <button
                className="btn"
                disabled={
                  busy ||
                  !canWrite ||
                  !lines.length ||
                  !canConfirm ||
                  r.id === 'uploading' ||
                  r.extractionStatus === 'processing'
                }
                onClick={() => {
                  if (importBusy) return
                  if (!confirming) {
                    setConfirming(true)
                    setActive(-1)
                    requestAnimationFrame(() => {
                      const summary =
                        dialogRef.current?.querySelector<HTMLElement>(
                          '.receipt-confirmation',
                        )
                      summary?.scrollIntoView({ block: 'start' })
                      summary?.focus({ preventScroll: true })
                    })
                  } else void onSave('receiptPost', r)
                }}
              >
                <Check size={17} />
                {busy ? 'Processing…' : confirming ? 'Confirm & post' : 'Post'}
              </button>
            </>
          )}
        </div>
      </DialogContent>
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent
          className="receipt-full-preview"
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => {
            e.preventDefault()
            requestAnimationFrame(() => {
              if (dialogRef.current)
                dialogRef.current.scrollTop = previewReturn.current.top
              previewReturn.current.focus?.focus({ preventScroll: true })
            })
          }}
        >
          <DialogHeader>
            <DialogTitle>Original receipt</DialogTitle>
            <DialogDescription>
              Inspect the saved source, then return to your edits.
            </DialogDescription>
          </DialogHeader>
          <div className="button-row">
            <button
              className="btn secondary"
              onClick={() => setZoom(Math.max(0.5, zoom - 0.25))}
            >
              Zoom out
            </button>
            <button
              className="btn secondary"
              onClick={() => setZoom(Math.min(3, zoom + 0.25))}
            >
              Zoom in
            </button>
            <button className="btn" onClick={() => setPreviewOpen(false)}>
              Back to editing
            </button>
          </div>
          {r.fileHash ? (
            <ReceiptDocumentPreview
              id={r.id}
              localFile={localFile}
              zoom={zoom}
              rotation={rotation}
              highlight={active >= 0 ? lines[active] : undefined}
            />
          ) : (
            <p>No file attached to this manual receipt.</p>
          )}
        </DialogContent>
      </Dialog>
      {creatingLine !== null && (
        <AddItemDialog
          workspace={w}
          initialName={lines[creatingLine]?.description || ''}
          receiptLine
          onWorkspace={(updated) => onWorkspace?.(updated)}
          close={() => setCreatingLine(null)}
          save={async (table, data) => {
            const response = await fetch('/api/workspace', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'save', table, data }),
            })
            const result = await response.json()
            if (!response.ok)
              throw new Error(result.error || 'Item could not be saved.')
            const saved = result.workspace?.[table]?.find(
              (i: Item) => i.id === data.id,
            )
            if (!saved)
              throw new Error(
                'The server did not confirm the saved item. Retry this form to avoid duplicates.',
              )
            createdSelection.current = saved
            onWorkspace?.(result.workspace)
          }}
          onCreated={(id, table) => {
            const item =
              createdSelection.current?.id === id
                ? createdSelection.current
                : w[table]?.find((i) => i.id === id)
            patchLine(creatingLine, {
              unit: item?.storageUnit || item?.unit || '',
              createNew: false,
              itemId: id,
              itemTable: table,
              stockQuantityConfirmed: false,
            })
            setCreatingLine(null)
          }}
        />
      )}
    </Dialog>
  )
}

function postedBalances(w: Workspace): Item[] {
  const values = new Map<string, number>()
  for (const j of w.journals || [])
    for (const l of j.lines || [])
      values.set(
        l.account,
        (values.get(l.account) || 0) +
          Number(l.debit || 0) -
          Number(l.credit || 0),
      )
  return [...values].map(([name, total]) => ({
    id: name,
    name,
    balance: [
      'Sales Tax Payable',
      'Consignment Payable',
      'Accounts payable',
      'Owner equity',
      'Sales revenue',
      'Consignment Commission Income',
    ].includes(name)
      ? -total
      : total,
  }))
}
function channelRows(w: Workspace): Item[] {
  const channels = [
    ...new Set([
      ...(w.sales || []).map((s) => s.channel || 'Unspecified'),
      ...(w.consignment_sales || []).map((s) => s.channel || 'Unspecified'),
    ]),
  ]
  return channels.map((name) => ({
    id: name,
    name,
    ownProductSales: (w.sales || [])
      .filter((s) => (s.channel || 'Unspecified') === name)
      .reduce((a, s) => a + s.amount, 0),
    consignmentMerchandiseSales: (w.consignment_sales || [])
      .filter((s) => (s.channel || 'Unspecified') === name)
      .reduce((a, s) => a + s.merchandise, 0),
    commissionIncome: (w.consignment_sales || [])
      .filter((s) => (s.channel || 'Unspecified') === name)
      .reduce((a, s) => a + s.commission, 0),
  }))
}
