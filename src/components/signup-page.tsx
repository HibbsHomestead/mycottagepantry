import { FormErrorNotice } from './form-error-notice'
import { SubmissionForm } from './submission-form'
import { useAccountAccess } from '@/lib/account-access-client'
import { AccountAccessStatus } from './account-access-status'
import { PublicSite } from './public-site'
import { signupSteps } from '@/lib/registration'
import { launchPricing, planVisible, type PlanId } from '@/lib/launch-plans'
import { signupPlan, signupPlanHref } from '@/lib/signup-plan'
import { signupPlanRequest } from '@/lib/signup-plan-client'
import { useStripePurchaseAvailability } from '@/lib/stripe-availability'
import { planAudience } from '@/lib/plan-presentation'
import { useSyncExternalStore, useState, type FormEvent } from 'react'
import { createSignupAccount } from '@/lib/signup-account-client'
import { signupAccountInput, signupName } from '@/lib/signup-account'
import { safeWorkspaceReturn } from '@/lib/access-state'
import './registration.css'

function subscribeToSearch(listener: () => void) {
  window.addEventListener('popstate', listener)
  return () => window.removeEventListener('popstate', listener)
}

export function SignupPage() {
  const account = useAccountAccess('signup')
  const availability = useStripePurchaseAvailability()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const mismatch = confirmPassword.length > 0 && password !== confirmPassword
  const search = useSyncExternalStore(
    subscribeToSearch,
    () => location.search,
    () => '',
  )
  const [choice, setPlan] = useState<PlanId | null>(null)
  let plan = choice
  let invalidSelection = ''
  if (!plan) {
    try {
      plan = signupPlan(new URLSearchParams(search).get('plan') ?? 'free')
    } catch (failure) {
      invalidSelection = (failure as Error).message
    }
  }
  const requestedReturn = new URLSearchParams(search).get('returnTo')
  const returnTo = requestedReturn
    ? safeWorkspaceReturn(requestedReturn)
    : plan && plan !== 'free'
      ? '/oven/billing'
      : undefined
  const withReturn = (href: string, target?: string) =>
    target ? `${href}&returnTo=${encodeURIComponent(target)}` : href
  const loginHref = plan
    ? withReturn(signupPlanHref(plan, '/login'), returnTo)
    : '/login'
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || submitted || !plan) return
    const fields = new FormData(event.currentTarget)
    const input = signupAccountInput.safeParse({
      fullName: fields.get('fullName'),
      businessName: fields.get('businessName'),
      email: fields.get('email'),
      password: fields.get('password'),
      confirmPassword: fields.get('confirmPassword'),
      returnTo,
    })
    if (!input.success) {
      setError('Check your signup details.')
      return
    }
    setBusy(true)
    setError('')
    let stage: 'plan' | 'identity' = 'plan'
    try {
      const intent = await signupPlanRequest({
        action: 'prepare',
        planId: plan,
      })
      if (!intent.intentId)
        throw new Error('Plan selection was not saved. Please retry.')
      stage = 'identity'
      const user = await createSignupAccount(input.data)
      setPassword('')
      setConfirmPassword('')
      if (user.confirmedAt)
        window.location.assign(
          withReturn(signupPlanHref(plan, '/onboarding'), returnTo),
        )
      else setSubmitted(true)
    } catch (failure) {
      const status = (failure as { status?: number }).status
      setError(
        stage === 'plan'
          ? 'We could not save your plan choice. Wait a moment and select Continue again. Account creation has not started.'
          : status === 400 || status === 409 || status === 422
            ? 'Check your signup details. If you already have an account, log in or check for a verification email.'
            : status === 429
              ? 'Too many account attempts. Wait before trying again and check your inbox for a verification email.'
              : 'We could not confirm account creation. Check your inbox for a verification email first. If you received one, follow it. Otherwise try Log in or retry with the same email.',
      )
    } finally {
      setBusy(false)
    }
  }
  if (
    account.loading ||
    account.error ||
    !account.access ||
    account.access.status !== 'signed_out'
  )
    return <AccountAccessStatus {...account} />
  return (
    <PublicSite marketing>
      <section className="registration-shell" aria-labelledby="signup-title">
        <ol className="registration-steps" aria-label="Registration steps">
          {signupSteps.map((step, index) => (
            <li key={step} aria-current={index === 0 ? 'step' : undefined}>
              <span>{index + 1}</span>
              {step}
            </li>
          ))}
        </ol>
        <div className="registration-paper">
          <h1 id="signup-title">Get started</h1>
          <p className="registration-lead">
            Choose a plan for your food, handmade, or homestead business.
          </p>
          {submitted ? (
            <div role="status">
              <h2>Check your email</h2>
              <p>
                Follow the verification link in your email, then log in to
                continue. If it hasn’t arrived, check your spam folder or visit
                Help for support.
              </p>
              <p>
                Your chosen plan is kept for when you return after verification.
              </p>
              <a href={loginHref}>Continue to login</a>
            </div>
          ) : (
            <SubmissionForm className="registration-form" onSubmit={submit}>
              <fieldset className="signup-plan-choice">
                <legend>Choose your plan</legend>
                {launchPricing.plans
                  .filter((p) => planVisible(p.id))
                  .map((p) => (
                    <label key={p.id} className="signup-plan-card">
                      <input
                        type="radio"
                        name="plan-choice"
                        value={p.id}
                        checked={plan === p.id}
                        disabled={busy}
                        onChange={() => {
                          setPlan(p.id)
                          setError('')
                          history.replaceState(
                            null,
                            '',
                            withReturn(
                              signupPlanHref(p.id),
                              requestedReturn
                                ? safeWorkspaceReturn(requestedReturn)
                                : undefined,
                            ),
                          )
                        }}
                      />
                      <span>
                        <strong className="signup-plan-name">{p.name}</strong>
                        <span className="signup-plan-price">
                          ${p.monthlyUsd}
                          <span>/month</span>
                        </span>
                        <span className="signup-plan-scope">
                          {planAudience[p.id]}
                        </span>
                      </span>
                    </label>
                  ))}
              </fieldset>
              <div className="signup-plan-links">
                <span>Prices in USD, per business.</span>
                <a href="/pricing#plan-details-title">Compare plans</a>
              </div>
              {plan &&
                plan !== 'free' &&
                !availability.loading &&
                !availability.plans.includes(plan) && (
                  <p role="status">
                    Checkout for this plan is currently unavailable here. You
                    can still create an account.{' '}
                    <a href="https://mycottagepantry.com/pricing">
                      Check purchase options on our main site
                    </a>
                    .
                  </p>
                )}
              {(
                [
                  ['fullName', 'Full name', 'name'],
                  ['businessName', 'Business name', 'organization'],
                ] as const
              ).map(([field, label, autocomplete]) => (
                <div key={field}>
                  <label>
                    {label}
                    <input
                      name={field}
                      autoComplete={autocomplete}
                      required
                      disabled={busy}
                      aria-invalid={Boolean(fieldErrors[field])}
                      aria-describedby={
                        fieldErrors[field] ? `signup-${field}-error` : undefined
                      }
                      onChange={(event) => {
                        const valid = signupName.safeParse(
                          event.target.value,
                        ).success
                        event.target.setCustomValidity(
                          valid ? '' : 'Enter 2–100 characters.',
                        )
                        setFieldErrors((old) => ({
                          ...old,
                          [field]: valid
                            ? ''
                            : `Enter a ${label.toLowerCase()} of 2–100 characters.`,
                        }))
                      }}
                    />
                  </label>
                  {fieldErrors[field] && (
                    <p id={`signup-${field}-error`}>{fieldErrors[field]}</p>
                  )}
                </div>
              ))}
              <label>
                Email
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  disabled={busy}
                />
              </label>
              <label>
                Password
                <input
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="new-password"
                  minLength={8}
                  required
                  disabled={busy}
                  aria-describedby="signup-password-help"
                />
              </label>
              <p id="signup-password-help">
                Use at least eight characters for your password.
              </p>
              <button
                type="button"
                className="public-text-link"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? 'Hide password' : 'Show password'}
              </button>
              <label>
                Confirm password
                <input
                  name="confirmPassword"
                  type={showConfirm ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  autoComplete="new-password"
                  required
                  disabled={busy}
                  aria-invalid={mismatch}
                  aria-describedby={
                    mismatch ? 'signup-confirm-error' : undefined
                  }
                />
              </label>
              {mismatch && (
                <p id="signup-confirm-error" role="alert">
                  Passwords do not match.
                </p>
              )}
              <button
                type="button"
                className="public-text-link"
                onClick={() => setShowConfirm(!showConfirm)}
              >
                {showConfirm
                  ? 'Hide password confirmation'
                  : 'Show password confirmation'}
              </button>
              <p className="signup-payment-note">
                {plan === 'free'
                  ? 'No payment method required.'
                  : plan && availability.plans.includes(plan)
                    ? 'Payment details are entered securely at checkout.'
                    : null}
              </p>

              <FormErrorNotice message={error || invalidSelection} />
              <button
                className="public-button"
                type="submit"
                disabled={
                  busy ||
                  !plan ||
                  password.length < 8 ||
                  password !== confirmPassword
                }
              >
                {busy ? 'Creating account…' : 'Continue'}
              </button>
            </SubmissionForm>
          )}
          <div className="registration-actions">
            <a className="public-text-link" href={loginHref}>
              Already have an account? Log in.
            </a>
          </div>
          <a className="public-text-link" href="/help">
            Need help?
          </a>
        </div>
      </section>
    </PublicSite>
  )
}
