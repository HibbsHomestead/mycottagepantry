import type { z } from 'zod'
import type { signupAccountInput } from './signup-account'

export async function createSignupAccount(
  input: z.input<typeof signupAccountInput>,
) {
  const response = await fetch('/api/signup-account', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  if (!response.ok)
    throw Object.assign(new Error('Account creation could not be confirmed.'), {
      status: response.status,
    })
  return (await response.json()) as { confirmedAt: boolean }
}
