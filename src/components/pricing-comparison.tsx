import { PublicPhotoHero } from './public-photo-hero'
import { Fragment } from 'react'
import { useStripePurchaseAvailability } from '@/lib/stripe-availability'
import { usePricingBilling } from '@/lib/billing-client'
import { launchFeatures, launchPricing, planIncludes } from '@/lib/launch-plans'
import {
  publicPlans,
  planAudience,
  planCardFeatures,
} from '@/lib/plan-presentation'
import {
  pricingCell,
  pricingFootnotes,
  pricingGroups,
  mergedPricingLimits,
  mergedPricingCell,
} from '@/lib/pricing-table'
import { signupPlanHref } from '@/lib/signup-plan'

function BlankCell() {
  return <span className="sr-only">Not included</span>
}

function Footnote({ number }: { number: number }) {
  return (
    <sup>
      <a href={`#plan-note-${number}`} aria-label={`Footnote ${number}`}>
        {number}
      </a>
    </sup>
  )
}

export function PricingComparison({
  photo = false,
  mergedPreview = false,
}: {
  photo?: boolean
  mergedPreview?: boolean
}) {
  if (!mergedPreview) return <LivePricingComparison photo={photo} />
  return (
    <>
      <PublicPhotoHero>
        <p className="public-eyebrow">Plans &amp; pricing</p>
        <h1 id="merged-pricing-title">Four-plan comparison</h1>
        <p className="public-lead">
          Preview of the proposed plans, prices and limits.
        </p>
      </PublicPhotoHero>
      <section
        className="public-width plan-comparison"
        aria-labelledby="merged-pricing-title"
      >
        <PricingTable mergedPreview />
      </section>
    </>
  )
}

function LivePricingComparison({ photo }: { photo: boolean }) {
  const availability = useStripePurchaseAvailability()
  const owner = usePricingBilling()
  const business = owner.data
  const current = business?.hasSubscription
    ? business.billing?.plan
    : business?.access?.plan === 'free'
      ? 'free'
      : null
  const currentPrice =
    launchPricing.plans.find((p) => p.id === current)?.monthlyUsd ?? 0
  const actionBlockedReason = business?.hasSubscription
    ? business.changeBlockedReason ||
      (business.changes?.some((c: { status: string }) =>
        ['applying', 'pending', 'scheduled', 'releasing'].includes(c.status),
      )
        ? 'A subscription change is pending. Open Billing & Subscription to review or cancel it before choosing another plan.'
        : '')
    : business?.checkoutBlockedReason
  const heading = (
    <>
      <p className="public-eyebrow">Plans &amp; pricing</p>
      <h1 id="plan-comparison-title">Find your place in the pantry.</h1>
    </>
  )
  const intro = 'Choose a plan for your food, handmade, or homestead business.'
  const comparison = (
    <section
      className="public-width plan-comparison"
      aria-labelledby="plan-comparison-title"
    >
      {!photo && (
        <div className="plan-comparison-heading">
          <div>{heading}</div>
          <p>{intro}</p>
        </div>
      )}
      <p>USD, per business · billed monthly</p>
      {business && <p>Billing for {business.workspace.name}.</p>}
      {!business?.hasSubscription &&
        !availability.loading &&
        publicPlans.some(
          (p) => p.monthlyUsd > 0 && !availability.plans.includes(p.id),
        ) && (
          <p className="registration-notice" role="status">
            {availability.error
              ? 'Purchase availability could not be checked. Refresh to try again.'
              : 'Some paid plans are currently unavailable for checkout here.'}{' '}
            <a href="https://mycottagepantry.com/pricing">
              Check purchase options on our main site
            </a>
            .
          </p>
        )}
      {actionBlockedReason && (
        <p className="registration-notice">
          Open <a href="/oven/billing">Billing &amp; Subscription</a> to review
          your account before changing plans.
        </p>
      )}
      {owner.member && (
        <p className="registration-notice">
          The business owner manages billing. Ask the owner to choose or change
          the subscription for your business.
        </p>
      )}
      {owner.error && (
        <p role="alert">
          Your current subscription could not be checked.{' '}
          <a href="/oven/billing">Open verified billing</a> before selecting a
          plan.
        </p>
      )}
      <div className="plan-comparison-grid">
        {publicPlans.map((plan) => {
          const isCurrent = current === plan.id
          const changeAvailability = business?.changePlans?.find(
            (p: { id: string }) => p.id === plan.id,
          )
          const available =
            plan.id === 'free' ||
            (business?.hasSubscription
              ? changeAvailability?.purchasable
              : availability.plans.includes(plan.id))
          const waiting =
            owner.loading ||
            (!business?.hasSubscription &&
              plan.id !== 'free' &&
              availability.loading)
          const canAct =
            !waiting &&
            !owner.member &&
            !owner.error &&
            available &&
            !isCurrent &&
            !actionBlockedReason
          const href = business
            ? `/oven/billing?plan=${encodeURIComponent(plan.id)}`
            : `${signupPlanHref(plan.id)}&returnTo=%2Foven%2Fbilling`
          const label = isCurrent
            ? 'Current plan'
            : business?.hasSubscription
              ? `${plan.monthlyUsd > currentPrice ? 'Upgrade' : 'Downgrade'} to ${plan.name}`
              : plan.id === 'free'
                ? 'Get started free'
                : `Choose ${plan.name}`
          return (
            <article
              className={`plan-card plan-card-${plan.id}${isCurrent ? ' plan-card-current' : ''}`}
              key={plan.id}
              aria-labelledby={`plan-${plan.id}`}
            >
              <div className="plan-card-top">
                <h3 id={`plan-${plan.id}`}>{plan.name}</h3>
                <p className="plan-price">
                  <strong>${plan.monthlyUsd}</strong>
                  <span>/month</span>
                </p>
                <p className="plan-audience">{planAudience[plan.id]}</p>
              </div>
              <ul className="plan-benefits">
                {planCardFeatures(plan.id).map((f) => (
                  <li key={f.id}>
                    {f.label}
                    {f.text !== 'Included' && <strong> · {f.text}</strong>}
                  </li>
                ))}
              </ul>
              <footer className="plan-card-footer">
                {canAct ? (
                  <a className="public-button" href={href}>
                    {label}
                  </a>
                ) : (
                  <button className="public-button" disabled>
                    {isCurrent
                      ? 'Current plan'
                      : waiting
                        ? 'Checking availability…'
                        : owner.member
                          ? 'Owner manages billing'
                          : 'Currently unavailable'}
                  </button>
                )}
              </footer>
            </article>
          )
        })}
      </div>
      <a
        className="public-text-link plan-compare-link"
        href="#plan-details-title"
      >
        Compare all features
      </a>
      <PricingTable />
    </section>
  )
  return photo ? (
    <>
      <PublicPhotoHero>
        {heading}
        <p className="public-lead">{intro}</p>
      </PublicPhotoHero>
      {comparison}
    </>
  ) : (
    comparison
  )
}

function PricingTable({ mergedPreview = false }: { mergedPreview?: boolean }) {
  const columns = mergedPreview
    ? publicPlans
        .filter((plan) => plan.id !== 'mixing-bowl')
        .map((plan) =>
          plan.id === 'bakers-bench' ? { ...plan, monthlyUsd: 15 } : plan,
        )
    : publicPlans
  return (
    <>
      <div className="plan-table-heading">
        <h3 id="plan-details-title">A closer look at each plan</h3>
        <p>
          Blank cells mean the feature is outside that plan’s scope. Scroll
          sideways to compare plans on smaller screens.
        </p>
        {mergedPreview && (
          <p>
            The $15 plan and the limits below are proposed. Current prices,
            subscriptions and limits still apply.
          </p>
        )}
      </div>
      <div
        className="plan-table-scroll"
        role="region"
        aria-labelledby="plan-details-title"
        tabIndex={0}
      >
        <table className="plan-details-table">
          <caption>
            {mergedPreview
              ? 'Proposed monthly prices and feature comparison'
              : 'Monthly prices and complete feature comparison'}
          </caption>
          <thead>
            <tr>
              <th scope="col">Feature or limit</th>
              {columns.map((p) => (
                <th scope="col" key={p.id}>
                  <strong>{p.name}</strong>
                  <span>${p.monthlyUsd}/month</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="plan-group">
              <th scope="rowgroup" colSpan={columns.length + 1}>
                <span>
                  {mergedPreview ? 'Pricing' : 'Pricing & current allowances'}
                </span>
              </th>
            </tr>
            <tr>
              <th scope="row">Monthly price per business</th>
              {columns.map((p) => (
                <td key={p.id}>${p.monthlyUsd} USD/month</td>
              ))}
            </tr>
            <tr>
              <th scope="row">Team members and invitations</th>
              {columns.map((p) => (
                <td key={p.id}>
                  <span className="feature-state">Coming soon</span>
                </td>
              ))}
            </tr>
            {mergedPreview ? (
              <>
                <tr className="plan-group">
                  <th scope="rowgroup" colSpan={columns.length + 1}>
                    <span>Limits</span>
                  </th>
                </tr>
                {mergedPricingLimits.map((limit) => (
                  <tr key={limit.label}>
                    <th scope="row">{limit.label}</th>
                    {columns.map((p) => (
                      <td key={p.id}>
                        {p.id === 'free'
                          ? limit.free
                          : p.id === 'bakers-bench'
                            ? limit.merged
                            : 'No plan count cap'}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <th scope="row">Finance entries</th>
                  {columns.map((p) => (
                    <td key={p.id}>No plan count cap</td>
                  ))}
                </tr>
              </>
            ) : (
              <tr>
                <th scope="row">Recipe, product &amp; stock record counts</th>
                {columns.map((p) => (
                  <td key={p.id}>
                    {p.id === 'free' ? (
                      <>
                        Depends on oven setup <Footnote number={1} />
                      </>
                    ) : (
                      'No plan count cap'
                    )}
                  </td>
                ))}
              </tr>
            )}
            <tr>
              <th scope="row">Saved booth layouts</th>
              {columns.map((p) => (
                <td key={p.id}>{p.boothPlanLimit ?? 'No plan count cap'}</td>
              ))}
            </tr>
            <tr>
              <th scope="row">Recipe import safeguards</th>
              {columns.map((p) => (
                <td key={p.id}>
                  {planIncludes(p.id, 'recipeImport') ? (
                    <>
                      Import limits <Footnote number={6} />
                    </>
                  ) : (
                    <BlankCell />
                  )}
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row">Handmade design size</th>
              {columns.map((p) => (
                <td key={p.id}>
                  {planIncludes(p.id, 'handmadeDesigns') ? (
                    '1–100 material lines'
                  ) : (
                    <BlankCell />
                  )}
                </td>
              ))}
            </tr>
            {pricingGroups.map((group) => (
              <Fragment key={group.name}>
                <tr className="plan-group">
                  <th scope="rowgroup" colSpan={columns.length + 1}>
                    <span>{group.name}</span>
                  </th>
                </tr>
                {group.features.map((id) => {
                  const feature = launchFeatures.find((f) => f.id === id)!
                  return (
                    <tr key={id}>
                      <th scope="row">{feature.label}</th>
                      {columns.map((p) => {
                        const cell =
                          mergedPreview && p.id === 'bakers-bench'
                            ? mergedPricingCell(id)
                            : pricingCell(p.id, id)
                        return (
                          <td key={p.id}>
                            {cell.status === 'excluded' ? (
                              <BlankCell />
                            ) : (
                              <>
                                <span
                                  className={`feature-state feature-state-${cell.status}`}
                                >
                                  {cell.status === 'implemented' && (
                                    <span aria-hidden="true">✓ </span>
                                  )}
                                  {cell.checkOnly ? (
                                    <span className="sr-only">{cell.text}</span>
                                  ) : (
                                    cell.text
                                  )}
                                  {cell.footnote && (
                                    <Footnote number={cell.footnote} />
                                  )}
                                </span>
                                {cell.note && <small>{cell.note}</small>}
                              </>
                            )}
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      <ol className="plan-table-footnotes" aria-label="Plan details">
        {pricingFootnotes.map((note, index) => (
          <li id={`plan-note-${index + 1}`} key={note}>
            {mergedPreview && index === 0
              ? 'General usage safeguards still apply. The count limits shown above are for review.'
              : note}
          </li>
        ))}
      </ol>
      <p className="plan-table-note">
        Every business retains its existing records, history and exports when
        access changes.
      </p>
    </>
  )
}
