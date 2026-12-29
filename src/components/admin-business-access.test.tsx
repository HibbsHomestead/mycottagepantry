import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
const api = vi.hoisted(() => vi.fn())
vi.mock('./admin-portal', () => ({ adminRequest: api }))
import { AdminBusinessAccess } from './admin-business-access'
import { launchPricing } from '@/lib/launch-plans'
import { assignableTierIssue } from '../../netlify/lib/manual-access'
it('offers approved Mercantile with six users, uses singular user and requires a preview', async () => {
  const user = userEvent.setup()
  api.mockResolvedValue({
    confirmation: 'review-token',
    preview: {
      business: {
        business_name: 'Disposable business',
        id: 'business',
        identity_owner: 'owner',
      },
      current: { plan: null, source: 'unassigned' },
      after: { plan: 'cottage-mercantile', source: 'owner_internal' },
      memberLimit: 6,
      activeMembers: 1,
      billingNotice: 'No payment is created.',
    },
  })
  render(
    <AdminBusinessAccess
      data={{
        oven: { id: 'business', identity_owner: 'owner' },
        effective: { plan: null, source: 'unassigned' },
        memberships: [],
        manualHistory: [],
        tierCatalog: launchPricing.plans.map((p) => ({
          ...p,
          issue: assignableTierIssue(p.id),
        })),
      }}
    />,
  )
  const option = screen.getByRole('option', {
    name: 'Cottage Mercantile · 6 users',
  })
  expect(option).toBeEnabled()
  expect(
    screen.getByRole('option', {
      name: `Free · ${launchPricing.plans.find((p) => p.id === 'free')?.users} users`,
    }),
  ).toBeEnabled()
  expect(
    screen.queryByRole('option', { name: /1 users/ }),
  ).not.toBeInTheDocument()
  await user.selectOptions(
    screen.getByLabelText('Internal tier'),
    'cottage-mercantile',
  )
  expect(screen.getByLabelText('No expiration')).not.toBeChecked()
  await user.selectOptions(
    screen.getByLabelText('Manual source'),
    'owner_internal',
  )
  await user.click(screen.getByLabelText('No expiration'))
  await user.type(screen.getByLabelText('Reason'), 'Approved disposable test')
  await user.click(
    screen.getByRole('button', { name: /Preview access change/ }),
  )
  expect(await screen.findByText(/No payment is created/)).toBeInTheDocument()
  expect(api).toHaveBeenCalledWith(
    'action=business-access',
    expect.objectContaining({ plan: 'cottage-mercantile' }),
  )
  expect(api.mock.calls[0][1]).not.toHaveProperty('confirmation')
})

it('previews and confirms a revoke in place without requiring an expiration', async () => {
  const user = userEvent.setup()
  const onApplied = vi.fn().mockResolvedValue(undefined)
  api
    .mockReset()
    .mockResolvedValueOnce({
      confirmation: 'revoke-review',
      preview: {
        business: {
          business_name: 'Test Oven',
          id: 'test-oven',
          identity_owner: 'owner',
        },
        current: { plan: 'bakers-bench', source: 'test' },
        after: { plan: 'cottage-kitchen', source: 'stripe_test' },
      },
    })
    .mockResolvedValueOnce({ applied: true })
  render(
    <AdminBusinessAccess
      data={{
        oven: { id: 'test-oven', identity_owner: 'owner' },
        effective: { plan: 'bakers-bench', source: 'test' },
        tierCatalog: [],
        manualHistory: [],
      }}
      onApplied={onApplied}
    />,
  )
  await user.selectOptions(screen.getByLabelText('Action'), 'revoke')
  await user.type(screen.getByLabelText('Reason'), 'Use the paid TEST tier')
  await user.click(
    screen.getByRole('button', { name: 'Preview access change' }),
  )
  expect(api).toHaveBeenNthCalledWith(
    1,
    'action=business-access',
    expect.objectContaining({ operation: 'revoke', expiresAt: null }),
  )
  await user.click(
    await screen.findByRole('button', { name: 'Confirm access change' }),
  )
  expect(api).toHaveBeenNthCalledWith(
    2,
    'action=business-access',
    expect.objectContaining({ confirmation: 'revoke-review' }),
  )
  expect(onApplied).toHaveBeenCalledOnce()
})
