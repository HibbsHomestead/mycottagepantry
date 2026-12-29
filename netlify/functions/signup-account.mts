import type { Config } from '@netlify/functions'
import { signup } from '@netlify/identity'
import { safeWorkspaceReturn } from '../../src/lib/access-state'
import { signupAccountInput } from '../../src/lib/signup-account'
import { signupIntentCookie } from '../lib/signup-plan-intent'
import { limitedBody } from '../lib/support-core'

export default async (request: Request) => {
  const respond = (body: object, status: number) =>
    Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
  if (request.method !== 'POST')
    return respond({ error: 'Method not allowed.' }, 405)
  if (request.headers.get('origin') !== new URL(request.url).origin)
    return respond({ error: 'Create your account on this site.' }, 403)
  const intent = signupIntentCookie(request)
  if (!intent) return respond({ error: 'Choose your plan again.' }, 400)
  let json: unknown
  try {
    json = JSON.parse((await limitedBody(request, 8192)).toString())
  } catch {
    return respond({ error: 'Check your signup details.' }, 400)
  }
  const input = signupAccountInput.safeParse(json)
  if (!input.success)
    return respond(
      { error: 'Check both names and make sure your passwords match.' },
      400,
    )
  const { email, password, fullName, businessName, returnTo } = input.data
  try {
    const user = await signup(email, password, {
      full_name: fullName,
      cottage_business_name: businessName,
      cottage_signup_intent: intent,
      ...(returnTo
        ? { cottage_signup_return: safeWorkspaceReturn(returnTo) }
        : {}),
    })
    return respond({ confirmedAt: Boolean(user.confirmedAt) }, 200)
  } catch (failure) {
    const status = (failure as { status?: number }).status
    return respond(
      { error: 'Account creation could not be confirmed.' },
      status === 400 || status === 409 || status === 422 || status === 429
        ? status
        : 503,
    )
  }
}

export const config: Config = { path: '/api/signup-account' }
