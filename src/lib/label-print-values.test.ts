// @vitest-environment node
import { expect, it } from 'vitest'
import { addDays, applyPrintValues, formatLabelDate, parseLabelWeight, validatePrintValues, weightJobs } from './label-print-values'
import { blankLabel, elementText, newElement, resolveLabelData, validateLabelDocument } from './label-studio'
import type { Workspace } from './domain'

it('formats calendar dates without timezone shifts', () => {
  expect(formatLabelDate('2026-12-05')).toBe('Dec 5, 2026')
  expect(formatLabelDate('2026-12-05', 'us')).toBe('12/05/2026')
  expect(formatLabelDate('2026-12-05', 'long')).toBe('December 5, 2026')
  expect(addDays('2026-12-30', 5)).toBe('2027-01-04')
})

it('parses weights in ounces, grams and pounds', () => {
  expect(parseLabelWeight('12.5')).toBe(12.5)
  expect(parseLabelWeight('354 g')).toBe(12.49)
  expect(parseLabelWeight('1 lb')).toBe(16)
  expect(parseLabelWeight('heavy')).toBeNull()
  expect(() => validatePrintValues({ weight: 'heavy' })).toThrow()
  expect(weightJobs(['12', '12', '13', '', '12'])).toEqual([
    { weight: '12', copies: 2 },
    { weight: '13', copies: 1 },
    { weight: '12', copies: 1 },
  ])
})

it('fills live print fields from the product and print-time values', () => {
  const w = {
    settings: [{ id: 'b', name: 'Bakery', timezone: 'America/Chicago' }],
    products: [{ id: 'p', name: 'Loaf', netWeightOz: 18, bestByDays: '5' }],
    recipes: [], ingredients: [], batches: [],
  } as unknown as Workspace
  const base = resolveLabelData(w, { kind: 'product', id: 'p' })
  expect(base.values['print.weight']).toBe(base.values['product.netQuantity'])
  expect(base.values['print.bestBy']).toBe(addDays(base.values['print.today'], 5))
  const data = applyPrintValues(base, { packedDate: '2026-12-10', weight: '17.6' })
  expect(data.values['print.bestBy']).toBe('2026-12-15')
  expect(data.values['print.weight']).toBe('Net Wt. 17.6oz (498g)')
  const element = { ...newElement('text', '', 'print.bestBy'), dateFormat: 'us' as const }
  expect(elementText(element, data)).toBe('12/15/2026')
  expect(() => validateLabelDocument({ ...blankLabel(), name: 'L', elements: [element] })).not.toThrow()
  expect(() => validateLabelDocument({ ...blankLabel(), name: 'L', elements: [{ ...element, dateFormat: 'odd' }] })).toThrow()
})
