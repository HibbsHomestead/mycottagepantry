import { useState } from 'react'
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
  refresh: () => void
  act: (operation: string, input: AdminMetadata) => Promise<boolean | undefined>
}

export function LiveActivationReadiness({ data, busy, refresh, act }: Props) {
  const readiness = data.readiness || {}
  const live = data.rows?.find(
    (row: AdminMetadata) => row.environment === 'live',
  )
  const savedReview = live?.configuration?.activationReviewDraft
  const [draft, setDraft] = useState<Record<string, string> | null>(null)
  const [selected, setSelected] = useState('')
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
        <a
          href="https://mycottagepantry.com/oven/billing"
          target="_blank"
          rel="noreferrer"
        >
          Open owner billing
        </a>
      </div>
      <div className="readiness-row">
        <h3>Billed access · {status(evidence?.access)}</h3>
        <p>
          {evidence?.override
            ? `Manual override takes precedence: ${evidence.override}.`
            : 'A verified paid TEST tier must control access.'}
        </p>
        <a
          href={
            evidence
              ? `/admin?section=customers&id=${encodeURIComponent(evidence.businessId)}`
              : '/admin?section=customers'
          }
        >
          Manage workspace access
        </a>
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
