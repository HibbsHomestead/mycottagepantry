// @vitest-environment node
import { expect, it } from 'vitest'
import { blankLabel, newElement, resolveLabelData, type LabelDocument } from './label-studio'
import { labelStillMissing } from './label-still-missing'
import type { Workspace } from './domain'

function fixture(bindings: string[]) {
  const w = {
    settings: [{ id: 'business', name: 'Bakery', address: '12 Mill Rd', disclaimer: 'Made in a home kitchen' }],
    products: [{ id: 'p', name: 'Loaf', recipeId: 'r', netQuantity: '18 oz' }],
    recipes: [{ id: 'r', name: 'Bread', reviewed: true, yield: 1, yieldUnit: 'g', lines: [{ ingredientId: 'flour', quantity: 100, unit: 'g' }] }],
    ingredients: [{ id: 'flour', name: 'Flour', unit: 'g', reviewed: true, allergens: ['Wheat'] }],
    batches: [],
  } as unknown as Workspace
  const doc: LabelDocument = { ...blankLabel(), elements: bindings.map((key) => newElement('text', '', key)) }
  const missing = () => labelStillMissing(doc, resolveLabelData(w, { kind: 'product', id: 'p' }), w.products[0])
  return { w, doc, missing }
}
const all = ['product.netQuantity', 'business.name', 'business.address', 'business.cottageFoodDisclaimer', 'recipe.ingredients', 'recipe.allergens']

it('lists nothing once every item is on the label and allergens are saved', () => {
  const { w, missing } = fixture(all)
  expect(missing().map((i) => i.id)).toEqual(['allergens'])
  w.products[0].allergenSelection = { checked: ['Wheat'], advisory: '' }
  expect(missing()).toEqual([])
})

it('separates empty source data from information not placed on the label', () => {
  const { w, missing } = fixture(['business.name'])
  w.products[0].allergenSelection = { checked: ['Wheat'], advisory: '' }
  expect(missing().map((i) => [i.id, i.missing, i.binding])).toEqual([
    ['netWeight', 'label', 'product.netQuantity'],
    ['business', 'label', 'business.address'],
    ['disclaimer', 'label', 'business.cottageFoodDisclaimer'],
    ['ingredients', 'label', 'recipe.ingredients'],
  ])
  w.settings[0].disclaimer = ''
  w.settings[0].address = ''
  expect(missing().filter((i) => i.missing === 'source').map((i) => i.id)).toEqual(['business', 'disclaimer'])
})

it('accepts matching typed text and the legacy disclaimer field', () => {
  const { w, doc, missing } = fixture(['product.netQuantity', 'recipe.ingredients', 'business.disclaimer'])
  w.products[0].allergenSelection = { checked: ['Wheat'], advisory: '' }
  doc.elements.push({ ...newElement('text', 'Bakery · 12 Mill Rd') })
  expect(missing()).toEqual([])
})
