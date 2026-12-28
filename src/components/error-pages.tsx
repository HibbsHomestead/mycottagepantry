import type { ReactNode } from 'react'
import { PublicSite } from './public-site'
import {
  Link,
  useRouter,
  type ErrorComponentProps,
} from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { InventoryErrorDetails } from './inventory-error-details'

function ErrorFrame({
  children,
  marketing,
}: {
  children: ReactNode
  marketing: boolean
}) {
  if (marketing) {
    return (
      <PublicSite marketing passive>
        <section className="public-width public-page-intro public-error space-y-6 text-center">
          {children}
        </section>
      </PublicSite>
    )
  }
  return (
    <main className="grid min-h-svh place-items-center px-6 py-16">
      <div className="max-w-md space-y-6 text-center">{children}</div>
    </main>
  )
}

const marketingPaths = new Set([
  '/',
  '/features',
  '/pricing',
  '/help',
  '/support',
  '/signup',
  '/login',
  '/recover',
  '/verify-email',
  '/privacy',
  '/terms',
])

export function NotFoundPage() {
  const path = useRouter().state.location.pathname
  const workspacePath =
    /^\/(?:oven|workspace|studio|onboarding|admin|platform-registration|platform-support|feature-requests)(?:\/|$)/.test(
      path,
    )
  return (
    <ErrorFrame marketing={!workspacePath}>
      <p className="text-sm font-medium text-muted-foreground">404</p>
      <h1 className="text-3xl font-semibold tracking-tight">Page not found</h1>
      <p className="text-muted-foreground">
        This page doesn’t exist. Check the address or return to the home page.
      </p>
      <Button asChild>
        <Link to="/">Go home</Link>
      </Button>
    </ErrorFrame>
  )
}

export function RouteErrorPage({ error, reset }: ErrorComponentProps) {
  const router = useRouter()

  return (
    <ErrorFrame
      marketing={marketingPaths.has(
        router.state.location.pathname.replace(/\/$/, '') || '/',
      )}
    >
      <h1 className="text-3xl font-semibold tracking-tight">
        This page couldn’t load
      </h1>
      <p role="alert" className="text-muted-foreground">
        Please try again, or return to the home page.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button
          onClick={() => {
            void router.invalidate()
            reset()
          }}
        >
          Try again
        </Button>
        <Button variant="outline" asChild>
          <a href="/">Go home</a>
        </Button>
      </div>
      <InventoryErrorDetails error={error} />
    </ErrorFrame>
  )
}
