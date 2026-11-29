import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { validateAllergenSelection } from '@/lib/label-ingredient-review'
import { blankLabel, newElement, resolveLabelData } from '@/lib/label-studio'
import { validateLabelRunContent } from '@/lib/label-sets'
import { labelIngredientReviewFixture } from '@/test/fixtures/label-ingredient-review'
import { IngredientModeReview, LabelSourceAllergenReview } from './label-ingredient-review'

it('offers a single ingredient merge setting, without supplier weights', async () => {
  const { workspace, product } = labelIngredientReviewFixture()
  const data = resolveLabelData(workspace, { kind: 'product', id: product.id })
  const change = vi.fn()
  const user = userEvent.setup()
  render(<IngredientModeReview preview={data.ingredientMerge!} change={change} />)
  expect(screen.getAllByRole('combobox')).toHaveLength(1)
  expect(screen.queryByText(/supplier component weights/i)).not.toBeInTheDocument()
  await user.selectOptions(screen.getByRole('combobox', { name: 'Merge compound ingredients' }), 'merged')
  expect(change).toHaveBeenCalledWith('labelIngredientMode', 'merged')
})

it('saves a detected allergen as unchecked, with an optional advisory and no print gate', async () => {
  const { workspace, product, mix } = labelIngredientReviewFixture()
  mix.name = mix.statement = 'Peanut Butter Chips'
  mix.subingredients = 'Sugar, peanuts'
  mix.allergens = []
  product.labelIngredientMode = 'merged'
  const source = { kind: 'product', id: product.id } as const
  const label = { ...blankLabel(), elements: [newElement('text', '', 'recipe.ingredients')] }
  const saves = vi.fn()

  function Fixture() {
    const [current, setCurrent] = useState(workspace)
    const data = resolveLabelData(current, source)
    return <>
      <LabelSourceAllergenReview workspace={current} source={source} data={data} mutate={async (action, table, payload) => {
        saves(action, table, payload)
        setCurrent({ ...current, products: [{ ...product, allergenSelection: validateAllergenSelection(payload) }] })
      }} />
      <output>{data.values['recipe.allergens']}</output>
      <button onClick={() => validateLabelRunContent(label, data, ['front'])}>Print fixture</button>
    </>
  }

  const user = userEvent.setup()
  render(<Fixture />)
  expect(screen.getAllByRole('checkbox')).toHaveLength(9)
  expect(screen.getByRole('checkbox', { name: 'Peanuts' })).toBeChecked()
  expect(screen.getByRole('checkbox', { name: 'Milk' })).not.toBeChecked()
  expect(screen.getByLabelText('Why was this suggested? Peanuts').closest('details')).not.toHaveAttribute('open')
  await user.click(screen.getByRole('checkbox', { name: 'Peanuts' }))
  await user.click(screen.getByRole('checkbox', { name: 'Sesame' }))
  expect(screen.getByText('Peanuts detected in Peanut Butter Chips. Not checked.')).toBeVisible()
  await user.type(screen.getByRole('textbox', { name: 'Cross-contact advisory (optional)' }), 'Shared kitchen')
  await user.click(screen.getByRole('button', { name: 'Save allergens' }))
  expect(saves).toHaveBeenCalledWith('productAllergenSelection', 'products', { id: product.id, checked: ['Eggs', 'Wheat', 'Sesame'], advisory: 'Shared kitchen' })
  expect(screen.getByText('Contains: Eggs, Wheat, Sesame')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Dismiss' }))
  expect(screen.queryByText(/Not checked/)).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Print fixture' }))
})
