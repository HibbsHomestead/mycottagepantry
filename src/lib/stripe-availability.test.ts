// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import {
  approvedLiveStripePrice,
  liveStripeAccount,
} from '../../netlify/lib/stripe-live-catalog'
import type { AdminMetadata } from './platform-admin-types'
const fixture = vi.hoisted(() => ({
  context: 'production',
  settings: {} as AdminMetadata,
}))
vi.mock('../../netlify/lib/platform-admin-core', async (original) => ({
  ...(await original<typeof import('../../netlify/lib/platform-admin-core')>()),
  adminTransaction: (fn: (c: unknown) => Promise<unknown>) => fn({}),
}))
vi.mock('../../netlify/lib/stripe-provider', async (original) => ({
  ...(await original<typeof import('../../netlify/lib/stripe-provider')>()),
  stripeSettings: () => fixture.settings,
}))
import {
  stripePriceIssue,
  stripeTierPurchasable,
} from '../../netlify/lib/stripe-provider'
import handler from '../../netlify/functions/stripe-billing.mts'
beforeEach(() =>
  vi.stubGlobal('Netlify', {
    env: {
      get: (key: string) => (key === 'CONTEXT' ? fixture.context : undefined),
    },
  }),
)
afterEach(() => {
  fixture.context = 'production'
  vi.unstubAllGlobals()
})
const settings = () => ({
  account_id: liveStripeAccount,
  validated_at: '2026-11-14',
  webhook_verified_at: '2026-11-14',
  checkout_enabled: true,
  configuration: {
    liveCheckoutApprovedAt: '2026-11-14T00:00:00Z',
    policy: {},
    webhookEndpoint: 'we_fixture',
    mappings: {
      'mixing-bowl': {
        price: 'price_mixing',
        purchase: true,
        verifiedAt: '2026-11-14',
        account: 'acct_fixture',
      },
      'cottage-mercantile': {
        price: 'price_mercantile',
        purchase: true,
        verifiedAt: '2026-11-14',
        account: 'acct_fixture',
      },
    },
  },
})
const available = async () => {
  const result = await handler(
    new Request(
      'https://mycottagepantry.com/api/stripe/billing?view=availability',
    ),
  )
  expect(result.status).toBe(200)
  expect(result.headers.get('cache-control')).toContain('no-store')
  return result.json()
}
it('offers the three pinned prices without reopening the retired tier', async () => {
  fixture.settings = settings()
  expect(await available()).toEqual({
    plans: ['bakers-bench', 'cottage-kitchen', 'cottage-mercantile'],
  })
})
it('never advertises live checkout from a preview or incomplete provider configuration', async () => {
  fixture.settings = settings()
  fixture.context = 'deploy-preview'
  expect(await available()).toEqual({ plans: [] })
  fixture.context = 'production'
  for (const change of [
    { checkout_enabled: false },
    { validated_at: null },
    { webhook_verified_at: null },
    { configuration: { apiError: 'failed' } },
  ]) {
    fixture.settings = { ...settings(), ...change }
    expect(await available()).toEqual({ plans: [] })
  }
})
it('fails closed when the saved account is not the reviewed Live account', async () => {
  fixture.settings = { ...settings(), account_id: 'acct_1UbCpFRp9vLmqlje' }
  expect(await available()).toEqual({ plans: [] })
})
it('never treats old automatic launch readiness as explicit live checkout approval', async () => {
  fixture.settings = settings()
  delete fixture.settings.configuration.liveCheckoutApprovedAt
  fixture.settings.configuration.hostedLaunchReady = true
  expect(await available()).toEqual({ plans: [] })
})

it('explains the precise tier blocker without exposing provider identifiers', async () => {
  fixture.settings = settings()
  delete fixture.settings.configuration.webhookEndpoint
  const response = await handler(
    new Request(
      'https://mycottagepantry.com/api/stripe/billing?view=availability&details=1',
    ),
  )
  const result = await response.json()
  expect(
    result.tiers.find((p: { id: string }) => p.id === 'bakers-bench'),
  ).toMatchObject({
    purchasable: false,
    reason: 'Signed Stripe webhook delivery needs verification.',
  })
  expect(JSON.stringify(result)).not.toMatch(/acct_|price_|ciphertext|secret/)
  expect(result.plans).toEqual([])
})

it('accepts only the exact reviewed Live Price without requiring Stripe metadata edits', () => {
  const price = {
    id: approvedLiveStripePrice('bakers-bench'),
    active: true,
    livemode: true,
    currency: 'usd',
    unit_amount: 1500,
    type: 'recurring',
    billing_scheme: 'per_unit',
    recurring: { interval: 'month', interval_count: 1, usage_type: 'licensed' },
    product: { active: true },
  }
  expect(stripePriceIssue(price, 'bakers-bench', 'live')).toBeNull()
  expect(
    stripePriceIssue(
      { ...price, id: 'price_1UrpVMRp9vLmqljeLzSFkVoh' },
      'bakers-bench',
      'live',
    ),
  ).toMatch(/reviewed Live/)
  expect(
    stripePriceIssue({ ...price, unit_amount: 2000 }, 'bakers-bench', 'live'),
  ).toMatch(/amount/)
  expect(stripeTierPurchasable('mixing-bowl', 'live')).toBe(false)
  expect(stripeTierPurchasable('mixing-bowl', 'test')).toBe(false)
})

it('pins the original account and its three approved monthly Prices', () => {
  expect(liveStripeAccount).toBe('acct_1UbUKwLXbxs3Gmz1')
  expect(approvedLiveStripePrice('bakers-bench')).toBe(
    'price_1UbcADLXbxs3Gmz1M2NWu3vR',
  )
  expect(approvedLiveStripePrice('cottage-kitchen')).toBe(
    'price_1UbcAELXbxs3Gmz1lPmbHWF1',
  )
  expect(approvedLiveStripePrice('cottage-mercantile')).toBe(
    'price_1UbcAELXbxs3Gmz1gOahIga0',
  )
  expect(approvedLiveStripePrice('mixing-bowl')).toBeUndefined()
})
