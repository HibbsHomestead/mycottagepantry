import { expect, it } from 'vitest'
import { launchPricing } from './launch-plans'
import {
  canPreviewMergedPricing,
  mergedPricingCell,
  mergedPricingLimits,
} from './pricing-table'

it('allows the flagged comparison in previews and local development only', () => {
  expect(
    canPreviewMergedPricing('deploy-preview', 'preview.example.invalid'),
  ).toBe(true)
  expect(canPreviewMergedPricing('dev', 'localhost')).toBe(true)
  expect(canPreviewMergedPricing('dev', 'mycottagepantry.com')).toBe(false)
  expect(canPreviewMergedPricing('production', 'localhost')).toBe(false)
  expect(canPreviewMergedPricing('production', 'mycottagepantry.com')).toBe(
    false,
  )
  expect(canPreviewMergedPricing('branch-deploy', 'localhost')).toBe(false)
  expect(canPreviewMergedPricing(undefined, 'localhost')).toBe(false)
})

it('shows the higher draft scope without representing unfinished features as included', () => {
  expect(mergedPricingCell('finance').text).toBe('Included')
  expect(mergedPricingCell('taxReports').text).toBe('Included')
  expect(mergedPricingCell('resaleModule').status).toBe('excluded')
  for (const feature of [
    'basicProductWorkflows',
    'multiBatchPlanning',
    'consolidatedRequirements',
    'periodComparisons',
  ] as const)
    expect(mergedPricingCell(feature).text).toBe('Coming soon')
  expect(mergedPricingLimits.map(({ free, merged }) => [free, merged])).toEqual(
    [
      [25, 100],
      [25, 100],
      [25, 100],
      [100, 100],
    ],
  )
  expect(launchPricing.plans.map((plan) => plan.monthlyUsd)).toEqual([
    0, 10, 20, 30, 40,
  ])
})
