// @vitest-environment node
import { expect, it, vi } from 'vitest'
import handler from '../../netlify/functions/signup-account.mts'
const { signup } = vi.hoisted(() => ({ signup: vi.fn() }))
vi.mock('@netlify/identity', () => ({ signup }))
const intent = '00000000-0000-4000-8000-000000000001'
const input = {
  fullName: '  Test Owner  ',
  businessName: '  Test Oven  ',
  email: 'owner@example.invalid',
  password: 'synthetic-password',
  confirmPassword: 'synthetic-password',
  returnTo: '/oven/billing',
}
const request = (body: object) =>
  new Request('https://example.invalid/api/signup-account', {
    method: 'POST',
    headers: {
      origin: 'https://example.invalid',
      cookie: `cp_signup_intent=${intent}`,
    },
    body: JSON.stringify(body),
  })

it('rejects empty or whitespace names and mismatched passwords before contacting Identity', async () => {
  for (const invalid of [
    { fullName: '' },
    { fullName: '  ' },
    { businessName: '' },
    { businessName: '  ' },
    { confirmPassword: 'another-password' },
  ])
    expect((await handler(request({ ...input, ...invalid }))).status).toBe(400)
  expect(signup).not.toHaveBeenCalled()
})

it('forwards trimmed names and the signup preferences without the confirmation field', async () => {
  signup.mockResolvedValue({})
  expect((await handler(request(input))).status).toBe(200)
  expect(signup).toHaveBeenCalledExactlyOnceWith(input.email, input.password, {
    full_name: 'Test Owner',
    cottage_business_name: 'Test Oven',
    cottage_signup_intent: intent,
    cottage_signup_return: '/oven/billing',
  })
})
