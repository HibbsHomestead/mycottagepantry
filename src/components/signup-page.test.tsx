import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import userEvent from '@testing-library/user-event'
const auth = vi.hoisted(() => ({ signup: vi.fn() }))
const plans = vi.hoisted(() => ({ request: vi.fn() }))
vi.mock('@/lib/signup-plan-client', () => ({
  signupPlanRequest: plans.request,
}))
vi.mock('@/lib/account-access-client', () => ({
  useAccountAccess: () => ({
    loading: false,
    error: false,
    access: { status: 'signed_out' },
    traceId: '',
    retry: vi.fn(),
  }),
}))
vi.mock('@/lib/signup-account-client', () => ({
  createSignupAccount: auth.signup,
}))
vi.mock('@/lib/session.functions', () => ({
  getSessionStatus: vi.fn().mockResolvedValue({ signedIn: false }),
}))
import { SignupPage } from './signup-page'
beforeEach(() => {
  auth.signup.mockReset()
  plans.request
    .mockReset()
    .mockResolvedValue({ intentId: '00000000-0000-4000-8000-000000000001' })
  history.replaceState({}, '', '/signup')
})
it('offers registration with clear availability without checkout or fake policy acceptance', () => {
  render(<SignupPage />)
  expect(
    screen.getByRole('heading', { name: 'Get started' }),
  ).toBeInTheDocument()
  expect(screen.getByLabelText('Email')).toBeInTheDocument()
  expect(screen.getByLabelText('Password', { exact: true })).toBeInTheDocument()
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  expect(
    screen.queryByRole('button', { name: /pay|subscribe|checkout/i }),
  ).not.toBeInTheDocument()
  expect(auth.signup).not.toHaveBeenCalled()
})
it('requests provider signup and waits for verification without claiming delivery', async () => {
  auth.signup.mockResolvedValue({ id: 'new-account' })
  render(<SignupPage />)
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Email'), 'new@example.invalid')
  await user.type(screen.getByLabelText('Full name'), ' Test Owner ')
  await user.type(screen.getByLabelText('Business name'), ' Test Oven ')
  await user.type(
    screen.getByLabelText('Password', { exact: true }),
    'synthetic-password',
  )
  await user.type(
    screen.getByLabelText('Confirm password', { exact: true }),
    'synthetic-password',
  )
  await user.click(screen.getByRole('button', { name: 'Continue' }))
  await waitFor(() =>
    expect(auth.signup).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'new@example.invalid',
        password: 'synthetic-password',
        confirmPassword: 'synthetic-password',
        fullName: 'Test Owner',
        businessName: 'Test Oven',
      }),
    ),
  )
  expect(
    await screen.findByRole('heading', { name: 'Check your email' }),
  ).toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent(
    'Follow the verification link in your email',
  )
})
it('directs an existing account to login without showing raw provider errors', async () => {
  auth.signup.mockRejectedValue(
    Object.assign(new Error('private provider details'), { status: 422 }),
  )
  render(<SignupPage />)
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Email'), 'existing@example.invalid')
  await user.type(screen.getByLabelText('Full name'), ' Test Owner ')
  await user.type(screen.getByLabelText('Business name'), ' Test Oven ')
  await user.type(
    screen.getByLabelText('Password', { exact: true }),
    'synthetic-password',
  )
  await user.type(
    screen.getByLabelText('Confirm password', { exact: true }),
    'synthetic-password',
  )
  await user.click(screen.getByRole('button', { name: 'Continue' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'already have an account, log in',
  )
  expect(screen.getByRole('alert')).not.toHaveTextContent(
    'private provider details',
  )
  expect(
    screen.getByRole('link', { name: 'Already have an account? Log in.' }),
  ).toHaveAttribute('href', '/login?plan=free')
})
it('preserves a paid plan choice while ignoring browser prices', async () => {
  history.replaceState(
    {},
    '',
    '/signup?plan=cottage-kitchen&price=1&returnTo=%2Foven%23Pantry',
  )
  render(<SignupPage />)
  expect(screen.getByRole('radio', { name: /Cottage Kitchen/ })).toBeChecked()
  expect(screen.getByRole('radio', { name: /Baker’s Bench/ })).toBeEnabled()
  expect(screen.getByRole('radio', { name: /Cottage Kitchen/ })).toBeEnabled()
  expect(
    screen.getByRole('radio', { name: /Cottage Mercantile/ }),
  ).toBeEnabled()
  expect(
    screen.getByRole('link', { name: 'Compare plans' }),
  ).toBeInTheDocument()
  auth.signup.mockResolvedValue({ id: 'new' })
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Email'), 'selected@example.invalid')
  await user.type(screen.getByLabelText('Full name'), ' Test Owner ')
  await user.type(screen.getByLabelText('Business name'), ' Test Oven ')
  await user.type(
    screen.getByLabelText('Password', { exact: true }),
    'synthetic-password',
  )
  await user.type(
    screen.getByLabelText('Confirm password', { exact: true }),
    'synthetic-password',
  )
  await user.click(screen.getByRole('button', { name: 'Continue' }))
  expect(plans.request).toHaveBeenCalledWith({
    action: 'prepare',
    planId: 'cottage-kitchen',
  })
  expect(
    await screen.findByRole('link', { name: 'Continue to login' }),
  ).toHaveAttribute(
    'href',
    '/login?plan=cottage-kitchen&returnTo=%2Foven%23Pantry',
  )
})
it('shows the approved $40 tier selected without activating a purchase', () => {
  history.replaceState({}, '', '/signup?plan=cottage-mercantile')
  render(<SignupPage />)
  expect(
    screen.getByRole('radio', { name: /Cottage Mercantile.*\$40/ }),
  ).toBeChecked()
  expect(
    screen.queryByRole('button', { name: /checkout|subscribe|pay/i }),
  ).not.toBeInTheDocument()
  expect(
    screen.getByRole('link', { name: 'Already have an account? Log in.' }),
  ).toHaveAttribute(
    'href',
    '/login?plan=cottage-mercantile&returnTo=%2Foven%2Fbilling',
  )
})
it('does not substitute Free for an invalid plan or create an account if saving the preference fails', async () => {
  history.replaceState({}, '', '/signup?plan=unknown')
  const view = render(<SignupPage />)
  expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()
  expect(screen.getByRole('alert')).toHaveTextContent(
    'No different plan was selected',
  )
  view.unmount()
  history.replaceState({}, '', '/signup?plan=bakers-bench')
  plans.request.mockRejectedValue(new Error('unavailable'))
  render(<SignupPage />)
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Email'), 'selected@example.invalid')
  await user.type(screen.getByLabelText('Full name'), ' Test Owner ')
  await user.type(screen.getByLabelText('Business name'), ' Test Oven ')
  await user.type(
    screen.getByLabelText('Password', { exact: true }),
    'synthetic-password',
  )
  await user.type(
    screen.getByLabelText('Confirm password', { exact: true }),
    'synthetic-password',
  )
  await user.click(screen.getByRole('button', { name: 'Continue' }))
  expect(await screen.findByRole('alert')).toBeInTheDocument()
  expect(auth.signup).not.toHaveBeenCalled()
})

it('shows a mismatch immediately and blocks Continue', async () => {
  render(<SignupPage />)
  const user = userEvent.setup()
  await user.type(
    screen.getByLabelText('Password', { exact: true }),
    'synthetic-password',
  )
  await user.type(
    screen.getByLabelText('Confirm password'),
    'different-password',
  )
  expect(screen.getByRole('alert')).toHaveTextContent('Passwords do not match.')
  expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()
  expect(plans.request).not.toHaveBeenCalled()
})
