import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { productIngredientsFixture } from '../test/fixtures/product-ingredients'
import { productIngredients } from '../lib/product-ingredients'
import { ProductLabelCopy } from './product-ingredients'

afterEach(() => vi.unstubAllGlobals())

it('shows separate declarations and copies exact resolver output without copying unchecked suggestions', async () => {
  const { workspace, pack, blueberry } = productIngredientsFixture()
  blueberry.allergenSelection = { checked: ['Milk'], advisory: '' }
  const review = vi.fn()
  const writeText = vi.fn(async () => {})
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  render(
    <ProductLabelCopy workspace={workspace} product={pack} onReview={review} />,
  )
  const card = screen.getByRole('region', { name: 'Ingredients & allergens' })
  expect(
    within(card).getByRole('heading', { name: /Blueberry muffins/ }),
  ).toBeVisible()
  expect(
    within(card).getByRole('heading', { name: /Cranberry muffins/ }),
  ).toBeVisible()
  expect(within(card).getByText('Contains: Milk')).toBeVisible()
  const blueberryCard = within(
    within(card).getByRole('heading', { name: /Blueberry muffins/ })
      .parentElement!,
  )
  expect(blueberryCard.queryByText(/Contains:.*Wheat/)).not.toBeInTheDocument()
  expect(within(card).getByText('Contains: Milk, Wheat')).toBeVisible()
  expect(
    within(card).getAllByText('Allergens not confirmed').length,
  ).toBeGreaterThan(0)
  expect(within(card).queryByRole('checkbox')).not.toBeInTheDocument()
  fireEvent.click(
    blueberryCard.getByRole('button', { name: 'Copy ingredients' }),
  )
  await waitFor(() =>
    expect(writeText).toHaveBeenCalledWith(
      productIngredients(workspace, blueberry).data?.values[
        'recipe.ingredients'
      ],
    ),
  )
  fireEvent.click(blueberryCard.getByRole('button', { name: 'Copy allergens' }))
  await waitFor(() => expect(writeText).toHaveBeenCalledWith('Contains: Milk'))
  fireEvent.click(within(card).getAllByRole('button', { name: 'Review' })[0])
  expect(review).toHaveBeenCalledOnce()
})

it('shows a review reason for incomplete ingredient data without implying no allergens', () => {
  const { workspace, missing } = productIngredientsFixture()
  render(
    <ProductLabelCopy
      workspace={workspace}
      product={missing}
      onReview={() => {}}
    />,
  )
  expect(screen.getByText('Needs review')).toBeVisible()
  expect(screen.getByText(/No recipe linked/)).toBeInTheDocument()
  expect(
    screen.queryByText(/Contains:|No major allergens/),
  ).not.toBeInTheDocument()
})
