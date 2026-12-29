import { createServerFn } from '@tanstack/react-start'
import { canPreviewMergedPricing } from './pricing-table'

/** The proposed comparison is never available in production, even by URL. */
export const getMergedPricingPreview = createServerFn({
  method: 'GET',
}).handler(async () => {
  const { deploymentRuntime } =
    await import('../../netlify/lib/runtime-environment')
  const { getRequest, setResponseHeader } =
    await import('@tanstack/react-start/server')
  setResponseHeader('Cache-Control', 'private, no-store')
  const { context } = deploymentRuntime()
  const { hostname } = new URL(getRequest().url)
  return canPreviewMergedPricing(context, hostname)
})
