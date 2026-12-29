import { useRef, useState } from 'react'
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from './ui/dialog'
import { AdminBusinessAccess } from './admin-business-access'
import { FormErrorNotice } from './form-error-notice'
import type { AdminMetadata } from '@/lib/platform-admin-types'

const reviewFields = {
  date: 'Review date',
  account: 'Live Stripe account ID',
  statuses: 'Subscription statuses reviewed',
  unfinished: 'Unfinished checkouts',
  providers: 'Prior providers reviewed',
  findings: 'Findings and how existing billing is preserved',
}

type Props = {
  data: AdminMetadata
  busy: boolean
  refresh: () => Promise<void>
  refreshError: string
  request: (query: string) => Promise<AdminMetadata>
  act: (operation: string, input: AdminMetadata) => Promise<boolean | undefined>
}

export function LiveActivationReadiness({
  data,
  busy,
  refresh,
  refreshError,
  request,
  act,
}: Props) {
  const readiness = data.readiness || {}
  const live = data.rows?.find(
    (row: AdminMetadata) => row.environment === 'live',
  )
  const savedReview = live?.configuration?.activationReviewDraft
  const [draft, setDraft] = useState<Record<string, string> | null>(null)
  const [selected, setSelected] = useState('')
  const [accessWorkspace, setAccessWorkspace] = useState<AdminMetadata | null>(
    null,
  )
  const accessRequest = useRef(0)
  const [accessData, setAccessData] = useState<{
    detail: AdminMetadata
    requestId: number
  } | null>(null)
  const [accessError, setAccessError] = useState('')
  const [decision, setDecision] = useState(false)
  const [confirmation, setConfirmation] = useState('')
  const review = draft ?? savedReview ?? { account: live?.account_id || '' }
  const candidates = readiness.candidates || []
  const evidence =
    candidates.find((item: AdminMetadata) => item.businessId === selected) ??
    candidates.find(
      (item: AdminMetadata) => item.businessId === readiness.preferred,
    ) ??
    candidates[0]
  async function loadAccess(businessId: string) {
    const requestId = ++accessRequest.current
    setAccessData(null)
    setAccessError('')
    try {
      const detail = await request(
        `section=customers&id=${encodeURIComponent(businessId)}`,
      )
      if (requestId === accessRequest.current)
        setAccessData({ detail, requestId })
    } catch (error) {
      if (requestId === accessRequest.current)
        setAccessError((error as Error).message)
    }
  }
  const formatDate = (value: string | undefined) =>
    value ? new Date(value).toLocaleString() : 'Unavailable'
  const test = readiness.test || {}
  const testReady = test.connection && test.mappings && test.webhook
  const liveChecks = readiness.live || {}
  const liveReady =
    liveChecks.connection &&
    liveChecks.mappings &&
    liveChecks.webhook &&
    live?.configuration?.policy
  const reviewReady = Boolean(
    readiness.reviewBlocker === null && savedReview && draft === null,
  )
  const enabled =
    live?.checkout_enabled && live?.configuration?.liveCheckoutApprovedAt
  const canEnable =
    readiness.production &&
    liveReady &&
    testReady &&
    evidence?.checkout &&
    evidence?.access &&
    evidence?.portal &&
    reviewReady &&
    decision &&
    confirmation === 'ENABLE LIVE CHECKOUT' &&
    !enabled
  const status = (value: boolean | undefined) =>
    value ? 'Verified' : 'Pending'
  return (
    <section
      aria-labelledby="live-readiness-title"
      className="live-activation-readiness"
    >
      <h2 id="live-readiness-title">Live activation readiness</h2>
      <p>Live checkout is {enabled ? 'enabled' : 'disabled'}.</p>
      <div className="readiness-row">
        <h3>TEST connection, mappings and webhook</h3>
        <p>
          API {status(test.connection)} · Mappings{' '}
          {test.mappings ? 'Configured' : 'Pending'} · Webhook{' '}
          {status(test.webhook)}
        </p>
        <button type="button" disabled={busy} onClick={refresh}>
          Refresh readiness
        </button>
      </div>
      <div className="readiness-row">
        <h3>TEST checkout evidence · {status(evidence?.checkout)}</h3>
        {!!evidence?.missingCheckoutEvidence?.length && (
          <p>
            Missing for this workspace:{' '}
            {evidence.missingCheckoutEvidence.join(', ')}.
          </p>
        )}
        {candidates.length > 0 && (
          <label>
            TEST workspace
            <select
              value={evidence?.businessId ?? ''}
              onChange={(event) => setSelected(event.target.value)}
            >
              {candidates.map((item: AdminMetadata) => (
                <option key={item.businessId} value={item.businessId}>
                  {item.workspace} · {item.businessId}
                </option>
              ))}
            </select>
          </label>
        )}
        {evidence ? (
          <dl className="stripe-checklist">
            <div>
              <dt>Tier</dt>
              <dd>{evidence.tier}</dd>
            </div>
            <div>
              <dt>Subscription</dt>
              <dd>{evidence.subscription}</dd>
            </div>
            <div>
              <dt>Stripe event</dt>
              <dd>{evidence.event || 'Pending'}</dd>
            </div>
            <div>
              <dt>Paid invoice</dt>
              <dd>{evidence.invoice || 'Pending'}</dd>
            </div>
            <div>
              <dt>Paid through</dt>
              <dd>
                {evidence.paidThrough
                  ? new Date(evidence.paidThrough).toLocaleString()
                  : 'Pending'}
              </dd>
            </div>
          </dl>
        ) : (
          <p>Use a disposable Oven to start a TEST checkout.</p>
        )}
        <Dialog
          onOpenChange={(open) => {
            if (open && evidence) setSelected(evidence.businessId)
          }}
        >
          <DialogTrigger asChild>
            <button type="button" disabled={!evidence}>
              Open owner billing
            </button>
          </DialogTrigger>
          <DialogContent
            className="admin-readiness-dialog"
            showCloseButton={false}
          >
            <DialogTitle>TEST workspace billing</DialogTitle>
            <DialogDescription>
              {evidence?.workspace} · Read-only in the admin session. Only the
              workspace owner can use owner billing controls.
            </DialogDescription>
            <dl className="stripe-checklist">
              <div>
                <dt>Tier</dt>
                <dd>{evidence?.tier || 'Unavailable'}</dd>
              </div>
              <div>
                <dt>Subscription ID</dt>
                <dd>{evidence?.subscription || 'Unavailable'}</dd>
              </div>
              <div>
                <dt>Stored paid invoice ID</dt>
                <dd>{evidence?.invoice || 'Pending'}</dd>
              </div>
              <div>
                <dt>Paid through</dt>
                <dd>{formatDate(evidence?.paidThrough)}</dd>
              </div>
              <div>
                <dt>Last updated</dt>
                <dd>{formatDate(evidence?.updatedAt)}</dd>
              </div>
            </dl>
            {evidence && !evidence.invoice && (
              <p>
                Paid invoice is pending because the TEST subscription snapshot
                has no stored paid invoice ID. The snapshot does not record
                which invoice validation check failed.
              </p>
            )}
            <a
              href="https://mycottagepantry.com/oven/billing"
              target="_blank"
              rel="noreferrer"
            >
              Open owner portal controls
            </a>
            <FormErrorNotice message={refreshError} />
            <div className="admin-readiness-dialog-actions">
              <button type="button" disabled={busy} onClick={refresh}>
                Refresh readiness
              </button>
              <DialogClose asChild>
                <button type="button">Close</button>
              </DialogClose>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      <div className="readiness-row">
        <h3>Billed access · {status(evidence?.access)}</h3>
        <p>
          {evidence?.override
            ? `Manual override takes precedence: ${evidence.override}.`
            : 'A verified paid TEST tier must control access.'}
        </p>
        <Dialog
          open={Boolean(accessWorkspace)}
          onOpenChange={(open) => {
            if (open && evidence) {
              setAccessWorkspace(evidence)
              setSelected(evidence.businessId)
              void loadAccess(evidence.businessId)
            } else if (!open) {
              setAccessWorkspace(null)
              accessRequest.current++
              void refresh()
            }
          }}
        >
          <DialogTrigger asChild>
            <button type="button" disabled={!evidence}>
              Manage workspace access
            </button>
          </DialogTrigger>
          <DialogContent
            className="admin-readiness-dialog"
            showCloseButton={false}
          >
            <DialogTitle>TEST workspace access</DialogTitle>
            <DialogDescription>
              {accessWorkspace?.workspace} · {accessWorkspace?.businessId}
            </DialogDescription>
            {accessData ? (
              <AdminBusinessAccess
                data={accessData.detail}
                onApplied={async () => {
                  await refresh()
                  if (accessData.requestId === accessRequest.current)
                    await loadAccess(accessData.detail.oven.id)
                }}
              />
            ) : accessError ? (
              <FormErrorNotice message={accessError} />
            ) : (
              <p role="status">Loading workspace access…</p>
            )}
            <FormErrorNotice message={refreshError} />
            <DialogClose asChild>
              <button type="button">Close</button>
            </DialogClose>
          </DialogContent>
        </Dialog>
      </div>
      <div className="readiness-row">
        <h3>Portal return reconciliation · {status(evidence?.portal)}</h3>
        <p>
          As the owner, open the portal, return to Oven billing and refresh
          verified billing.
        </p>
        <a
          href="https://mycottagepantry.com/oven/billing"
          target="_blank"
          rel="noreferrer"
        >
          Open owner portal controls
        </a>
      </div>
      <form
        className="readiness-row"
        onSubmit={async (event) => {
          event.preventDefault()
          if (await act('review', { subscriberReview: review })) {
            setDraft(null)
            setDecision(false)
          }
        }}
      >
        <h3>
          Existing subscriber review · {reviewReady ? 'Saved' : 'Pending'}
        </h3>
        {readiness.reviewBlocker && <p>Please {readiness.reviewBlocker}.</p>}
        {Object.entries(reviewFields).map(([field, label]) => (
          <label key={field}>
            {label}
            <input
              type={field === 'date' ? 'date' : 'text'}
              value={review[field] || ''}
              maxLength={field === 'findings' ? 800 : 250}
              required
              disabled={busy}
              onChange={(event) =>
                setDraft({ ...review, [field]: event.target.value })
              }
            />
          </label>
        ))}
        <button type="submit" disabled={busy}>
          Save review and defer activation
        </button>
      </form>
      <div className="readiness-row">
        <h3>Activation decision</h3>
        <p>
          {live?.configuration?.activationDecision === 'approved'
            ? 'Approval recorded'
            : reviewReady
              ? 'Activation deferred'
              : 'Review pending'}
        </p>
        {!readiness.production && (
          <p>Activation is available only on the production deployment.</p>
        )}
        {!liveReady && (
          <p>
            Complete the Live API, mapping, webhook and policy requirements
            below.
          </p>
        )}
        <label>
          <input
            type="checkbox"
            checked={decision}
            onChange={(event) => setDecision(event.target.checked)}
          />
          I approve enabling Live checkout
        </label>
        <label>
          Type ENABLE LIVE CHECKOUT
          <input
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
          />
        </label>
        <button
          type="button"
          disabled={busy || !canEnable}
          onClick={() =>
            act('enable', {
              confirmation,
              activationDecision: 'approved',
              evidenceBusiness: evidence.businessId,
            })
          }
        >
          Enable Live checkout
        </button>
      </div>
    </section>
  )
}
