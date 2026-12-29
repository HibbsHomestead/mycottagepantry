import type { AdminClient } from './platform-admin-core'
import { effectiveAccess } from './manual-access'

export async function stripeTestEvidence(c: AdminClient) {
  const { rows } = await c.query(`
    SELECT b.id AS business_id,b.business_name,b.identity_owner,
      w.plan_id,w.source,w.status,w.paid_from,w.paid_through,w.entitlement_policy,
      w.subscription_id,w.updated_at,t.session_id,t.portal_launched_at,w.snapshot->>'testPortalOwnerRefresh' AS portal_refreshed_at,
      w.snapshot->'stripeSubscription'->>'paidInvoice' AS invoice_id,event.id AS event_id,to_jsonb(grant_record) AS manual_grant
    FROM workspace_billing w
    JOIN businesses b ON b.id=w.business_id
    LEFT JOIN stripe_checkouts t ON t.business_id=b.id
      AND t.subscription_id=w.subscription_id AND t.environment='test' AND t.status='complete'
    LEFT JOIN LATERAL (
      SELECT id FROM stripe_events WHERE environment='test' AND status='processed'
        AND object_id IN (t.session_id,w.subscription_id,(w.snapshot->'stripeSubscription'->>'paidInvoice'))
      ORDER BY processed_at DESC LIMIT 1
    ) event ON true
    LEFT JOIN LATERAL (
      SELECT plan_id,operation,grant_source,owner_identity,created_at,expires_at
      FROM complimentary_grants WHERE business_id=b.id AND grant_source IS NOT NULL
      ORDER BY created_at DESC,id DESC LIMIT 1
    ) grant_record ON true
    WHERE w.environment='test' AND w.source='stripe_test' AND w.subscription_id IS NOT NULL
    ORDER BY w.last_reconciled_at DESC NULLS LAST
  `)
  const candidates = rows.map((row) => {
    const access = effectiveAccess(
      {
        environment: 'test',
        plan_id: row.plan_id,
        source: row.source,
        status: row.status,
        paid_through: row.paid_through,
        entitlement_policy: row.entitlement_policy,
      },
      row.manual_grant,
      row.identity_owner,
    )
    const missingCheckoutEvidence = [
      !row.session_id && 'linked completed checkout',
      !row.invoice_id && 'paid invoice',
      !row.event_id && 'processed Stripe event',
      !row.paid_through && 'paid-through date',
    ].filter(Boolean)
    return {
      businessId: row.business_id,
      workspace: row.business_name,
      tier: row.plan_id,
      subscription: row.subscription_id,
      invoice: row.invoice_id,
      event: row.event_id,
      paidThrough: row.paid_through,
      updatedAt: row.updated_at,
      override: access.assigned,
      checkout: missingCheckoutEvidence.length === 0,
      missingCheckoutEvidence,
      access: Boolean(
        !access.manualValid &&
        access.source === 'stripe_test' &&
        access.plan === row.plan_id &&
        access.access?.write &&
        access.access.state === 'paid_active',
      ),
      portal: Boolean(
        row.portal_launched_at &&
        Date.parse(String(row.portal_refreshed_at)) >
          Date.parse(String(row.portal_launched_at)),
      ),
    }
  })
  const ready = candidates.find(
    (item) => item.checkout && item.access && item.portal,
  )
  return {
    ready: Boolean(ready),
    candidates: ready
      ? [ready, ...candidates.filter((item) => item !== ready).slice(0, 19)]
      : candidates.slice(0, 20),
    preferred: ready?.businessId,
  }
}
