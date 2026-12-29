import { PublicPhotoHero } from './public-photo-hero'
import { FormErrorNotice } from './form-error-notice'
import { supportKnowledge } from '@/lib/support-knowledge'
import { useWorkspaceViewport } from '@/lib/use-workspace-viewport'
import { useEffect, useState, type ReactNode } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  Croissant,
  Menu,
  Pause,
  Play,
  Wheat,
  X,
} from 'lucide-react'
import { getSessionStatus } from '@/lib/session.functions'
import { useRegistrationPolicy } from '@/lib/registration-policy-client'
import { ProductTour } from './product-tour'
import { PricingComparison } from './pricing-comparison'
import { WorkspaceBackground } from './workspace-background'
import {
  applyAppearance,
  appearanceVariables,
  defaultAppearance,
} from '@/lib/appearance'
import type { CSSProperties } from 'react'
import './public-site.css'

export function PublicSite({
  children,
  home = false,
  marketing = home,
  photo = home,
  passive = false,
}: {
  children: ReactNode
  home?: boolean
  marketing?: boolean
  photo?: boolean
  passive?: boolean
}) {
  useWorkspaceViewport()
  useEffect(() => {
    applyAppearance(defaultAppearance)
  }, [])
  const policies = useRegistrationPolicy()
  const [signedIn, setSignedIn] = useState<boolean | null>(null)
  const [open, setOpen] = useState(false)
  const [path, setPath] = useState('')
  useEffect(
    () => setPath(window.location.pathname.replace(/\/$/, '') || '/'),
    [],
  )
  useEffect(() => {
    if (passive) return
    let active = true
    // Old Identity emails may return to the homepage. Keep tokens in the fragment only.
    const parameters = new URLSearchParams(window.location.hash.slice(1))
    if (
      [
        'confirmation_token',
        'recovery_token',
        'invite_token',
        'email_change_token',
        'access_token',
        'error',
      ].some((key) => parameters.has(key)) &&
      window.location.pathname !== '/login'
    ) {
      window.location.replace(
        '/login' + window.location.search + window.location.hash,
      )
      return
    }
    if (
      ['/login', '/signup', '/onboarding', '/verify-email', '/oven'].includes(
        window.location.pathname,
      )
    )
      return
    getSessionStatus()
      .then((s) => {
        if (active) setSignedIn(s.signedIn)
      })
      .catch(() => {
        if (active) setSignedIn(null)
      })
    return () => {
      active = false
    }
  }, [passive])
  return (
    <div
      className={
        marketing
          ? `public-site public-marketing${home ? ' public-home' : ''}${photo ? ' public-photo-page' : ''}`
          : 'public-site'
      }
      style={appearanceVariables(defaultAppearance) as CSSProperties}
    >
      {!home && !marketing && <WorkspaceBackground />}
      <a className="public-skip" href="#main">
        Skip to content
      </a>
      <header className="public-header">
        <a
          href="/"
          aria-current={marketing && path === '/' ? 'page' : undefined}
          className="public-brand"
          aria-label="Cottage Pantry home"
        >
          <img
            src="/brand/cottage-pantry-logo-transparent.webp"
            alt=""
            width="58"
            height="58"
          />
          <span>
            Cottage Pantry<small>A little order. A lot of possibility.</small>
          </span>
        </a>
        <button
          type="button"
          className="public-menu"
          aria-label={open ? 'Close navigation' : 'Open navigation'}
          aria-expanded={open}
          aria-controls="public-navigation"
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
        <nav
          id="public-navigation"
          className={open ? 'open' : ''}
          aria-label="Main navigation"
        >
          <a
            href="/features"
            aria-current={
              marketing && path === '/features' ? 'page' : undefined
            }
          >
            Features
          </a>
          <a
            href="/pricing"
            aria-current={marketing && path === '/pricing' ? 'page' : undefined}
          >
            View Plans
          </a>
          <a
            href="/help"
            aria-current={marketing && path === '/help' ? 'page' : undefined}
          >
            Help & contact
          </a>
          <a
            className="public-login"
            href={signedIn ? '/oven' : '/login'}
            aria-current={marketing && path === '/login' ? 'page' : undefined}
          >
            {signedIn ? 'Open oven' : 'Log in'} <ArrowUpRight size={16} />
          </a>
          <a
            className="public-button small"
            href="/signup"
            aria-current={marketing && path === '/signup' ? 'page' : undefined}
          >
            Get Started
          </a>
        </nav>
      </header>
      <main id="main">{children}</main>
      <footer className="public-footer">
        <div>
          <a className="footer-wordmark" href="/">
            {marketing && (
              <img
                src="/brand/cottage-pantry-logo-transparent.webp"
                alt=""
                width="44"
                height="38"
              />
            )}
            Cottage Pantry
          </a>
          <p>
            Made for the business behind the baking.
            <br />
            For cottage food makers & small food businesses.
          </p>
        </div>
        <nav aria-label="Footer">
          <a
            href="/features"
            aria-current={
              marketing && path === '/features' ? 'page' : undefined
            }
          >
            Features
          </a>
          <a
            href="/pricing"
            aria-current={marketing && path === '/pricing' ? 'page' : undefined}
          >
            View Plans
          </a>
          <a
            href="/help"
            aria-current={marketing && path === '/help' ? 'page' : undefined}
          >
            Help & contact
          </a>
          {!policies.loading && !policies.error && policies.policy && (
            <>
              <a
                href="/privacy"
                aria-current={
                  marketing && path === '/privacy' ? 'page' : undefined
                }
              >
                Privacy
              </a>
              <a
                href="/terms"
                aria-current={
                  marketing && path === '/terms' ? 'page' : undefined
                }
              >
                Terms
              </a>
            </>
          )}
        </nav>
        <p className="public-fine">
          Monthly plans in USD. <a href="/pricing">View Plans</a> for verified
          purchase availability and current feature status.
        </p>
        {marketing && (
          <p className="public-fine public-copyright">© Cottage Pantry</p>
        )}
      </footer>
    </div>
  )
}
export function CreateAccountLink() {
  return (
    <a className="public-button" href="/signup">
      Get Started <ArrowRight size={18} />
    </a>
  )
}
const workflowSteps = [
  {
    label: 'Ingredients',
    description: 'Track what you buy and what it costs.',
    icon: Wheat,
    target: 'inventory',
  },
  {
    label: 'Recipes',
    description: 'See the true cost of every batch.',
    icon: BookOpen,
    target: 'recipes',
  },
  {
    label: 'Products',
    description: 'Set prices with the margin in view.',
    icon: Croissant,
    target: 'costing',
  },
  {
    label: 'Production',
    description: 'Plan runs and keep your stock current.',
    icon: CalendarDays,
    target: 'production',
  },
  {
    label: 'Business results',
    description: 'See sales, costs and profit in one place.',
    icon: ChartNoAxesCombined,
    target: 'finances',
  },
]

const demoSlides = [
  {
    image: 'home-products',
    label: 'Products',
    description: 'Product photos, prices and stock',
  },
  {
    image: 'pantry',
    label: 'Ingredients',
    description: 'Ingredient inventory and purchase information',
  },
  {
    image: 'recipes',
    label: 'Recipes',
    description: 'Recipe records in the demo oven',
  },
  {
    image: 'production',
    label: 'Production',
    description: 'Production runs in the demo oven',
  },
  {
    image: 'finances',
    label: 'Business results',
    description: 'The Finance Tax Center in the demo oven',
  },
]

function HomeReel() {
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const syncMotion = () => setPlaying(!motion.matches)
    syncMotion()
    motion.addEventListener('change', syncMotion)
    return () => motion.removeEventListener('change', syncMotion)
  }, [])

  useEffect(() => {
    if (!playing) return
    const timer = window.setTimeout(() => {
      setIndex((current) => (current + 1) % demoSlides.length)
    }, 5500)
    return () => window.clearTimeout(timer)
  }, [index, playing])

  const slide = demoSlides[index]
  return (
    <figure
      className="home-reel"
      aria-label="Cottage Pantry demo oven screenshots"
    >
      <div className="hero-screen">
        <div className="browser-chrome" aria-hidden="true">
          <i />
          <i />
          <i />
          <span>Cottage Pantry / {slide.label}</span>
        </div>
        <img
          src={'/screenshots/' + slide.image + '.webp'}
          alt={slide.description}
          width={1440}
          height={960}
          loading={index === 0 ? 'eager' : 'lazy'}
          decoding="async"
        />
      </div>
      <div className="home-reel-controls">
        {demoSlides.map(({ label }, slideIndex) => (
          <button
            key={label}
            type="button"
            className="home-reel-dot"
            aria-label={`Show ${label}`}
            aria-current={index === slideIndex ? 'true' : undefined}
            onClick={() => {
              setPlaying(false)
              setIndex(slideIndex)
            }}
          />
        ))}
        <button
          type="button"
          className="home-reel-toggle"
          aria-label={playing ? 'Pause reel' : 'Play reel'}
          onClick={() => setPlaying(!playing)}
        >
          {playing ? <Pause size={18} /> : <Play size={18} />}
        </button>
      </div>
      <figcaption aria-live={playing ? 'off' : 'polite'}>
        {slide.label} · Actual oven · demonstration data
      </figcaption>
    </figure>
  )
}

export function HomePage() {
  return (
    <PublicSite home>
      <PublicPhotoHero home>
        <div className="hero-copy">
          <p className="public-eyebrow">
            For your kitchen. And the business it’s becoming.
          </p>
          <h1 id="home-heading">
            Know your costs.
            <br />
            Organize your kitchen.
            <br />
            <em>Build your business.</em>
          </h1>
          <p className="public-lead">
            Your recipes are personal. Your numbers shouldn’t be a guessing
            game. Bring ingredients, costing, production, and business records
            together in one thoughtful oven.
          </p>
          <div className="public-actions">
            <CreateAccountLink />
            <a className="public-button home-plans" href="/pricing">
              View Plans
            </a>
            <a className="public-text-link" href="/features">
              Take a look inside
            </a>
          </div>
          <p className="public-fine">
            Compare the approved monthly prices and current plan availability.
            Paid access starts after verified billing.
          </p>
        </div>
        <div className="hero-product">
          <div className="hero-product-heading">
            <span>
              The kitchen notebook,
              <br />
              <em>with the numbers connected.</em>
            </span>
          </div>
          <HomeReel />
          <div className="hero-note">
            From a bag of flour to a better-informed price.
          </div>
          <div className="home-badge">
            <img
              src="/brand/cottage-pantry-logo-transparent.webp"
              alt=""
              width={600}
              height={503}
            />
            <span>Made for home bakers</span>
          </div>
        </div>
      </PublicPhotoHero>
      <section className="public-workflow" aria-labelledby="workflow-heading">
        <WorkspaceBackground />
        <div className="public-width workflow-content">
          <h2 id="workflow-heading">One connected workflow</h2>
          <p className="workflow-intro">
            From ingredients to informed decisions — all in one place.
          </p>
          <ol className="workflow-chain">
            {workflowSteps.map(
              ({ label, description, icon: Icon, target }, index) => (
                <li key={target}>
                  <a href={`/features#${target}`}>
                    <span className="workflow-card-top">
                      <span className="workflow-number" aria-hidden="true">
                        0{index + 1}
                      </span>
                      <span className="workflow-icon">
                        <Icon size={24} aria-hidden="true" />
                      </span>
                    </span>
                    <strong>{label}</strong>
                    <span>{description}</span>
                  </a>
                  {index < workflowSteps.length - 1 && (
                    <ArrowRight
                      className="workflow-arrow"
                      size={18}
                      aria-hidden="true"
                    />
                  )}
                </li>
              ),
            )}
          </ol>
          <p className="workflow-callout">
            Update a cost. See it flow through your recipes and products. Keep
            completed runs and recorded business history intact.
          </p>
        </div>
      </section>
      <section className="public-width public-story">
        <div>
          <p className="public-eyebrow">Less scattered. More considered.</p>
          <h2>
            Make room for
            <br />
            the work you love.
          </h2>
          <p>
            Keep the details that turn good food into a workable business close
            at hand—from package prices to the next batch.
          </p>
          <a className="public-text-link" href="/features">
            Explore the oven <ArrowRight size={18} />
          </a>
        </div>
        <div className="story-items">
          <article>
            <span>01 / Know what goes in</span>
            <h3>Price with your whole recipe in mind.</h3>
            <p>
              Account for ingredients, packaging, labor, overhead, and waste.
              Use explicit, verified conversions instead of guessed densities.
            </p>
          </article>
          <article>
            <span>02 / Keep your kitchen in order</span>
            <h3>Connect the plan to the pantry.</h3>
            <p>
              Record receiving and adjustments, review stock history, and plan
              production with recipe costs in view.
            </p>
          </article>
          <article>
            <span>03 / See the business behind it</span>
            <h3>Give your records a useful home.</h3>
            <p>
              Record sales and expenses, review business and tax reports, and
              export your data when you need it.
            </p>
          </article>
        </div>
      </section>
      <section className="public-width public-cta">
        <div>
          <p className="public-eyebrow">An oven for the next chapter</p>
          <h2>
            Small business.
            <br />
            <em>Thoughtfully organized.</em>
          </h2>
        </div>
        <div>
          <p>
            View plans to compare monthly pricing and proposed features, then
            get started with an account. Paid subscriptions are not yet
            available. Business oven setup requires approved Terms and Privacy.
          </p>
          <CreateAccountLink />
          <a className="public-text-link" href="/pricing">
            View Plans
          </a>
          <a className="public-text-link" href="/login">
            Log in <ArrowRight size={17} />
          </a>
        </div>
      </section>
    </PublicSite>
  )
}
export function FeaturesPage() {
  return (
    <PublicSite marketing photo>
      <ProductTour />
    </PublicSite>
  )
}
export function PricingPage({ mergedPreview = false }: { mergedPreview?: boolean } = {}) {
  return (
    <PublicSite marketing photo>
      <PricingComparison photo mergedPreview={mergedPreview} />
    </PublicSite>
  )
}
/** Shared plan comparison with server-verified purchase availability. */
export function PlanComparison() {
  return <PricingComparison />
}

export function HelpPage() {
  const [helpSearch, setHelpSearch] = useState('')
  return (
    <PublicSite marketing photo>
      <PublicPhotoHero>
        <p className="public-eyebrow">Help & contact</p>
        <h1>
          A little help
          <br />
          <em>along the way.</em>
        </h1>
        <p className="public-lead">
          Start with the workflow, keep the source, and review before saving.
        </p>
      </PublicPhotoHero>
      <section className="public-width help-layout">
        <div>
          <label className="support-field">
            Search help articles
            <input
              type="search"
              value={helpSearch}
              onChange={(e) => setHelpSearch(e.target.value)}
              placeholder="Recipes, billing, inventory…"
            />
          </label>
          <p role="status">
            {
              supportKnowledge.filter((a) =>
                (a.title + ' ' + a.text)
                  .toLowerCase()
                  .includes(helpSearch.toLowerCase()),
              ).length
            }{' '}
            matching guides
          </p>
          {supportKnowledge
            .filter((a) =>
              (a.title + ' ' + a.text)
                .toLowerCase()
                .includes(helpSearch.toLowerCase()),
            )
            .map((article) => (
              <details id={article.id} key={article.id}>
                <summary>{article.title}</summary>
                <p>{article.text}</p>
                <a href={article.href}>Open {article.title.toLowerCase()}</a>
              </details>
            ))}
          {[
            [
              'How do recipe imports work?',
              'Paste recipe text, upload a text file, or import a recipe URL. Review the ingredients, optional additions and method before approval. Match existing Pantry items explicitly; importing does not move stock or post financial entries. Automatic PDF and image reading is unavailable; use text or manual review.',
            ],
            [
              'How should I enter package costs?',
              'Record the package quantity, unit, price and preferred vendor. Verify conversions explicitly. A weight-to-volume conversion needs product-specific evidence.',
            ],
            [
              'Can I export my records?',
              'Yes. The oven includes CSV reports and a JSON oven snapshot. Data export is available in the oven. A snapshot is not a full backup and restore service.',
            ],
            [
              'Does Cottage Pantry file taxes?',
              'No. Tax reports and exports help organize recorded sales and tax. The app does not file or submit returns.',
            ],
            [
              'How do I create an account?',
              'Use View Plans to compare monthly pricing and current availability, then Get Started to choose a plan, create an account and verify your email. After verification, enter your business details. Free needs no payment method; approved paid plans continue to secure Stripe checkout after business setup. Existing account holders can log in separately.',
            ],
            [
              'Can I subscribe to a paid plan now?',
              'View Plans shows verified purchase availability for each monthly USD plan. Approved paid plans can be purchased after verified account and business setup. Choosing a plan does not activate paid access. Existing subscribers use Billing & Subscription to review changes to their current subscription. Partial and Coming soon capabilities remain clearly labeled.',
            ],
          ].map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
        <aside className="contact-paper">
          <p className="public-eyebrow">Help & contact</p>
          <h2>
            Let’s get the
            <br />
            foundations right.
          </h2>
          <p>
            Existing account holders can request private help inside Cottage
            Pantry. Support is available inside the oven. Do not include
            passwords, API keys or payment-card details.
          </p>
          <p>
            Cannot sign in? This help route stays public. A separate,
            rate-limited public contact form is proposed; public message
            collection is not active yet. Email notifications are not active
            until sender and recipient setup is approved.
          </p>
          <p>
            A public support contact is not yet configured. The planned support
            site and mailbox are not operational. Existing verified account
            holders can use private in-app support.
          </p>
          <a className="public-button" href="/support">
            Existing account support
          </a>
          <a className="public-text-link" href="/login">
            Existing account? Log in <ArrowRight size={17} />
          </a>
        </aside>
      </section>
    </PublicSite>
  )
}
export function LegalPage({ kind }: { kind: 'Privacy' | 'Terms' }) {
  const { policy, loading, error, retry } = useRegistrationPolicy()
  if (loading || error)
    return (
      <PublicSite marketing>
        <section className="public-width public-page-intro narrow">
          <h1>{kind}</h1>
          {loading ? (
            <p role="status">Loading published policy…</p>
          ) : (
            <>
              <FormErrorNotice message={error} />
              <button type="button" className="public-button" onClick={retry}>
                Retry policy check
              </button>
            </>
          )}
        </section>
      </PublicSite>
    )
  if (policy)
    return (
      <PublicSite marketing>
        <section className="public-width public-page-intro narrow">
          <h1>{kind}</h1>
          <p>Revision {policy.revision}</p>
          <p style={{ whiteSpace: 'pre-wrap' }}>
            {kind === 'Terms' ? policy.terms : policy.privacy}
          </p>
        </section>
      </PublicSite>
    )
  return (
    <PublicSite marketing>
      <section className="public-width public-page-intro narrow">
        <p className="public-eyebrow">No published document</p>
        <h1>{kind}</h1>
        <p className="public-lead">
          The {kind.toLowerCase()} content has not been approved for
          publication.
        </p>
        <p>
          This page is not a legal policy or agreement. No acceptance of this
          unpublished document is requested or recorded. You can create your
          business after verifying your email.
        </p>
        <a className="public-text-link" href="/help">
          Help & contact <ArrowRight size={18} />
        </a>
      </section>
    </PublicSite>
  )
}
