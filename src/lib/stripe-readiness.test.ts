// @vitest-environment node
import { PGlite } from '@electric-sql/pglite'
import { expect, it } from 'vitest'
import { stripeTestEvidence } from '../../netlify/lib/stripe-readiness'
import type { AdminClient } from '../../netlify/lib/platform-admin-core'

it('requires linked evidence, billed access, and a portal return on the same TEST workspace', async () => {
  const db = new PGlite()
  try {
    await db.exec(`
      CREATE TABLE businesses(id uuid, business_name text, identity_owner text);
      CREATE TABLE workspace_billing(business_id uuid, plan_id text, source text, status text,
        paid_from timestamptz, paid_through timestamptz, entitlement_policy text, subscription_id text,
        environment text, snapshot jsonb, last_reconciled_at timestamptz, updated_at timestamptz);
      CREATE TABLE stripe_checkouts(business_id uuid, subscription_id text, session_id text,
        environment text, status text, portal_launched_at timestamptz);
      CREATE TABLE stripe_events(id text, environment text, status text, object_id text, processed_at timestamptz);
      CREATE TABLE complimentary_grants(id int, business_id uuid, plan_id text, operation text,
        grant_source text, owner_identity text, created_at timestamptz, expires_at timestamptz);
      INSERT INTO businesses VALUES ('00000000-0000-4000-8000-000000000001','Test Oven','owner');
      INSERT INTO workspace_billing SELECT id,'cottage-kitchen','stripe_test','paid_active',
        now(),now()+interval '3 days','legacy','sub_fixture','test',
        jsonb_build_object('stripeSubscription',jsonb_build_object('paidInvoice','in_fixture')),now(),now()
      FROM businesses;
      INSERT INTO stripe_checkouts SELECT id,'sub_fixture','cs_fixture','test','complete',now()-interval '1 hour' FROM businesses;
      INSERT INTO stripe_events VALUES ('evt_fixture','test','processed','in_fixture',now());
      INSERT INTO complimentary_grants
        SELECT 1,id,'free','grant','test','owner',now(),now()+interval '1 day' FROM businesses;
    `)
    const client = db as unknown as AdminClient
    expect((await stripeTestEvidence(client)).candidates[0]).toMatchObject({
      updatedAt: expect.any(Date),
      checkout: true,
      access: false,
      portal: false,
    })
    await db.exec("UPDATE complimentary_grants SET operation='revoke'")
    expect((await stripeTestEvidence(client)).candidates[0]).toMatchObject({
      checkout: true,
      access: true,
      portal: false,
    })
    await db.exec(
      "UPDATE workspace_billing SET snapshot=snapshot || jsonb_build_object('testPortalOwnerRefresh',now())",
    )
    expect((await stripeTestEvidence(client)).ready).toBe(true)
    await db.exec("UPDATE stripe_events SET environment='live'")
    expect((await stripeTestEvidence(client)).ready).toBe(false)
  } finally {
    await db.close()
  }
})
