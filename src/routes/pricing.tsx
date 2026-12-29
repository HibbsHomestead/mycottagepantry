import { createFileRoute } from '@tanstack/react-router'
import { PricingPage } from '@/components/public-site'
import { getMergedPricingPreview } from '@/lib/pricing-preview.functions'

export const Route = createFileRoute('/pricing')({
  validateSearch: (search: Record<string, unknown>) => ({
    comparison:
      search.comparison === 'merged' ? ('merged' as const) : undefined,
  }),
  loaderDeps: ({ search }) => ({ comparison: search.comparison }),
  loader: async ({ deps }) => ({
    mergedPreview:
      deps.comparison === 'merged' && (await getMergedPricingPreview()),
  }),
  component: PricingRoute,
  head: ({ loaderData }) => ({
    meta: [
      { title: 'Plans & pricing | Cottage Pantry' },
      ...(loaderData?.mergedPreview
        ? [{ name: 'robots', content: 'noindex' }]
        : []),
    ],
  }),
})

function PricingRoute() {
  return <PricingPage mergedPreview={Route.useLoaderData().mergedPreview} />
}
