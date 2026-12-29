// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { randomBytes, createHmac } from 'node:crypto'
const state = vi.hoisted(() => ({
  queries: [] as { sql: string; params: unknown[] }[],
  settings: null as unknown,
  record: null as unknown,
}))
vi.mock('../../netlify/lib/platform-admin-core', () => ({
  AdminError: class extends Error {
    constructor(
      public status: number,
      public code: string,
      message: string,
    ) {
      super(message)
    }
  },
  adminTransaction: async (fn: (c: unknown) => Promise<unknown>) =>
    fn({
      query: async (sql: string, params: unknown[] = []) => {
        state.queries.push({ sql, params })
        if (sql.startsWith('SELECT * FROM stripe_provider_settings'))
          return { rows: [state.settings] }
        if (sql.startsWith('SELECT * FROM stripe_events'))
          return { rows: [state.record] }
        return { rows: [] }
      },
    }),
}))
import webhook from '../../netlify/functions/stripe-webhook.mts'
import { sealStripe } from '../../netlify/lib/stripe-provider'
const root = randomBytes(32).toString('hex'),
  signing = randomBytes(32).toString('hex')
beforeEach(() => {
  vi.stubGlobal('Netlify', { env: { get: () => root } })
  state.queries = []
  state.settings = {
    validated_at: new Date().toISOString(),
    ciphertext: sealStripe({ key: 'sk_test_fixture', signing }, 'test'),
  }
  state.record = {
    id: 'evt_fixture',
    kind: 'invoice.paid',
    environment: 'test',
    status: 'pending',
  }
})
afterEach(() => vi.unstubAllGlobals())
function request(body: string, signature?: string) {
  const t = Math.floor(Date.now() / 1000)
  return new Request('https://mycottagepantry.com/api/stripe/test/webhook', {
    method: 'POST',
    headers: {
      'stripe-signature':
        signature ??
        `t=${t},v1=${createHmac('sha256', signing)
          .update(t + '.' + body)
          .digest('hex')}`,
    },
    body,
  })
}
it('rejects invalid signatures and live/test mismatch before recording events', async () => {
  expect((await webhook(request('{}', 't=0,v1=invalid'))).status).toBe(400)
  expect(
    (
      await webhook(
        request(
          JSON.stringify({
            id: 'evt_fixture',
            type: 'invoice.paid',
            livemode: true,
          }),
        ),
      )
    ).status,
  ).toBe(400)
  expect(state.queries.some((q) => q.sql.startsWith('INSERT'))).toBe(false)
})
it('acknowledges duplicate processed events without reprocessing or fetching provider data', async () => {
  state.record = {
    id: 'evt_fixture',
    environment: 'test',
    kind: 'invoice.paid',
    status: 'processed',
  }
  const fetcher = vi.fn()
  vi.stubGlobal('fetch', fetcher)
  expect(
    (
      await webhook(
        request(
          JSON.stringify({
            id: 'evt_fixture',
            type: 'invoice.paid',
            livemode: false,
          }),
        ),
      )
    ).status,
  ).toBe(200)
  expect(fetcher).not.toHaveBeenCalled()
})
it('retains signed delivery evidence and a sanitized retriable processing error', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(new Response('{}', { status: 503 })),
  )
  expect(
    (
      await webhook(
        request(
          JSON.stringify({
            id: 'evt_fixture',
            type: 'invoice.paid',
            livemode: false,
          }),
        ),
      )
    ).status,
  ).toBe(503)
  expect(
    state.queries.some((q) =>
      q.sql.startsWith(
        'UPDATE stripe_provider_settings SET webhook_verified_at',
      ),
    ),
  ).toBe(true)
  expect(
    state.queries.some(
      (q) => q.sql === 'ROLLBACK TO SAVEPOINT stripe_processing',
    ),
  ).toBe(true)
  expect(
    state.queries.some((q) =>
      q.sql.includes("error_code='RECONCILIATION_REQUIRED'"),
    ),
  ).toBe(true)
  expect(JSON.stringify(state.queries)).not.toContain(signing)
})

it('logs only the environment and fixed reason for each rejected delivery', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const body = JSON.stringify({
    id: 'evt_fixture',
    type: 'invoice.paid',
    livemode: false,
  })
  try {
    const responses = [
      await webhook(request(body, 't=0,v1=invalid')),
      await webhook(request('{}')),
    ]
    state.record = null
    responses.push(await webhook(request(body)))
    state.settings = {
      validated_at: new Date().toISOString(),
      ciphertext: sealStripe({ key: 'sk_test_fixture', signing: '' }, 'test'),
    }
    responses.push(await webhook(request(body)))

    for (const response of responses) {
      expect(response.status).toBe(400)
      expect(await response.json()).toEqual({ status: 'invalid' })
    }
    expect(warn.mock.calls).toEqual(
      [
        'signature_verification_failed',
        'event_envelope_invalid',
        'event_record_missing',
        'signing_secret_missing',
      ].map((reason) => ['Stripe webhook rejected', 'test', reason]),
    )
  } finally {
    warn.mockRestore()
  }
})

it.each(['customer.subscription.created', 'invoice.paid'])(
  'acknowledges an unlinked %s for manual review without granting access',
  async (kind) => {
    state.record = {
      id: 'evt_fixture',
      kind,
      environment: 'test',
      status: 'pending',
    }
    const data = {
      object: kind.startsWith('invoice')
        ? {
            id: 'in_fixture',
            parent: { subscription_details: { subscription: 'sub_fixture' } },
          }
        : { id: 'sub_fixture', metadata: {} },
    }
    const fetcher = vi.fn(async (url: string) =>
      url.endsWith('/events/evt_fixture')
        ? Response.json({
            id: 'evt_fixture',
            type: kind,
            livemode: false,
            data,
          })
        : Response.json({ data: [], has_more: false }),
    )
    vi.stubGlobal('fetch', fetcher)
    const body = JSON.stringify({
      id: 'evt_fixture',
      type: kind,
      livemode: false,
      data,
    })
    const response = await webhook(request(body))
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      status: 'review_required',
      code: 'UNLINKED_SUBSCRIPTION',
    })
    expect(
      state.queries.some((q) =>
        q.sql.includes("error_code='UNLINKED_SUBSCRIPTION'"),
      ),
    ).toBe(true)
    expect(
      state.queries.some((q) => q.sql.includes('UPDATE workspace_billing')),
    ).toBe(false)
    expect(fetcher).toHaveBeenCalledTimes(2)
    state.record = {
      id: 'evt_fixture',
      kind,
      environment: 'test',
      status: 'failed',
      error_code: 'UNLINKED_SUBSCRIPTION',
    }
    expect((await webhook(request(body))).status).toBe(200)
    expect(fetcher).toHaveBeenCalledTimes(2)
  },
)

it('keeps an unmatched in-flight subscription event retryable', async () => {
  const kind = 'customer.subscription.created'
  state.record = {
    id: 'evt_fixture',
    kind,
    environment: 'test',
    status: 'pending',
  }
  const data = {
    object: { id: 'sub_fixture', metadata: { attempt_id: 'reserved-attempt' } },
  }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) =>
      url.endsWith('/events/evt_fixture')
        ? Response.json({
            id: 'evt_fixture',
            type: kind,
            livemode: false,
            data,
          })
        : Response.json({ data: [], has_more: false }),
    ),
  )
  const response = await webhook(
    request(
      JSON.stringify({ id: 'evt_fixture', type: kind, livemode: false, data }),
    ),
  )
  expect(response.status).toBe(503)
  expect(await response.json()).toEqual({ status: 'retry' })
})
