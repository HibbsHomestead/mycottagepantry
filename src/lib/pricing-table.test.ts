import { expect, it } from 'vitest'
import { planAssignable, planBillable } from './launch-plans'
import { publicPlans } from './plan-presentation'
import { pricingCell, publicPricingLimits } from './pricing-table'
import { signupPlan } from './signup-plan'

it('publishes four plans while retaining the legacy key for existing data', () => {
  expect(publicPlans.map(({ id, monthlyUsd }) => [id, monthlyUsd])).toEqual([
    ['free', 0],
    ['bakers-bench', 15],
    ['cottage-kitchen', 30],
    ['cottage-mercantile', 40],
  ])
  expect(planAssignable('mixing-bowl')).toBe(true)
  expect(planBillable('mixing-bowl')).toBe(true)
  expect(() => signupPlan('mixing-bowl')).toThrow(/listed plan/)
})

it('shows enforced limits and leaves unfinished workflows as Coming soon', () => {
  expect(publicPricingLimits.map(({ free }) => free)).toEqual([25, 25])
  expect(pricingCell('free', 'finance').text).toBe('Included')
  expect(pricingCell('bakers-bench', 'resaleModule').status).toBe('excluded')
  for (const feature of [
    'basicProductWorkflows',
    'multiBatchPlanning',
    'consolidatedRequirements',
    'periodComparisons',
  ] as const)
    expect(pricingCell('bakers-bench', feature).text).toBe('Coming soon')
})
