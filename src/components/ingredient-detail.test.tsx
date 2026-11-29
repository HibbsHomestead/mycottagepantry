import type { ReactElement } from 'react'
import { TooltipProvider } from './ui/tooltip'
import { it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  render as testingRender,
  screen,
  fireEvent,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { IngredientDetail } from './ingredient-detail'
function render(ui: ReactElement) {
  return testingRender(ui, { wrapper: TooltipProvider })
}
import { demoData } from '@/lib/demo'
import { updateIngredient } from '@/lib/ingredients'
beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
})
afterEach(() => vi.unstubAllGlobals())
function props() {
  return {
    workspace: demoData(),
    canEdit: true,
    save: vi.fn(),
    close: vi.fn(),
    open: vi.fn(),
    onWorkspace: vi.fn(),
  }
}
const jarFixture = () => ({
  id: 'jar-weight-regression',
  name: 'Jar ingredient',
  unit: 'ml',
  storageUnit: 'cup',
  recipeUnit: 'oz',
  quantity: 0,
  cost: 0.1,
  currentCost: 0.1,
  purchaseQuantity: 1,
  purchaseUnit: 'jar',
  packagePrice: 6.98,
  currency: 'USD',
  threshold: 0,
  reorderQuantity: 0,
  conversions: [
    { from: 'jar', to: 'cup', amountFrom: 1, amountTo: 0.375, verified: true },
  ],
})
it('edits a purchased mix from the package list without percentage fields', async () => {
  const user = userEvent.setup()
  const ingredient = { id: 'cookie-mix', name: 'Peanut Butter Cookie Mix', unit: 'g', quantity: 0, subingredients: 'Peanuts, wheat flour (iron, niacin); contains 2% or less of: salt' }
  render(<IngredientDetail ingredient={ingredient} initialEditing {...props()} />)
  await user.click(screen.getByRole('tab', { name: 'Ingredients & Allergens' }))
  expect(screen.getByLabelText('Subingredients text')).toHaveValue(ingredient.subingredients)
  expect(screen.queryByText(/supplier component weights|% by weight/i)).not.toBeInTheDocument()
  expect(screen.getByText(/in the order shown on the package/i)).toBeVisible()
})
it('keeps oz enabled and accepts it without reverting or reinterpreting cup contents', async () => {
  const p = props(),
    user = userEvent.setup(),
    ingredient = jarFixture()
  const { rerender } = render(
    <IngredientDetail ingredient={ingredient} initialEditing {...p} />,
  )
  const shelf = screen.getByLabelText('Stock shelf unit')
  expect(
    screen
      .getAllByRole('option', { name: 'oz (weight)' })
      .every((option) => !(option as HTMLOptionElement).disabled),
  ).toBe(true)
  expect(
    screen.getByLabelText('# of stock units in purchasing unit'),
  ).toHaveValue(0.375)
  await user.selectOptions(shelf, 'oz')
  expect(shelf).toHaveValue('oz')
  expect(
    screen.getByLabelText('# of stock units in purchasing unit'),
  ).toHaveValue(null)
  expect(screen.getByLabelText('Purchasing package unit')).toHaveValue('jar')
  expect(screen.getByLabelText('Recipe unit')).toHaveValue('oz')
  expect(
    screen.getByText(/previous package contents in US cup were cleared/),
  ).toBeVisible()
  fireEvent.change(screen.getByLabelText('Name'), {
    target: { value: 'Still editing' },
  })
  rerender(<IngredientDetail ingredient={ingredient} initialEditing {...p} />)
  expect(shelf).toHaveValue('oz')
  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(p.save).not.toHaveBeenCalled()
  expect(ingredient.storageUnit).toBe('cup')
})
it('requires a confirmed package net weight and explicit new basis for a zero-stock ingredient', async () => {
  const p = props(),
    user = userEvent.setup(),
    ingredient = jarFixture()
  render(<IngredientDetail ingredient={ingredient} initialEditing {...p} />)
  await user.selectOptions(screen.getByLabelText('Stock shelf unit'), 'oz')
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  expect(p.save).not.toHaveBeenCalled()
  expect(document.querySelector('.ingredient-detail-footer .form-error-notice')).toHaveTextContent(
    'Confirm the new stock basis',
  )
  fireEvent.change(
    screen.getByLabelText('# of stock units in purchasing unit'),
    { target: { value: '3' } },
  )
  await user.click(
    screen.getByRole('checkbox', {
      name: /I confirm the verified package contents/,
    }),
  )
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  const data = p.save.mock.calls[0][1]
  expect(data).toMatchObject({
    id: ingredient.id,
    storageUnit: 'oz',
    purchaseSetup: { packageUnit: 'jar', price: 6.98, stockUnits: '3' },
  })
  const saved = updateIngredient(ingredient, data, { hasStockHistory: false })
  expect(saved).toMatchObject({ unit: 'g', storageUnit: 'oz', quantity: 0 })
  expect(saved.conversions).toMatchObject([
    { from: 'jar', to: 'oz', amountTo: 3, verified: true },
  ])
})
it('explains the historical-stock restriction and opens explicit conversion review without saving', async () => {
  const p = props(),
    user = userEvent.setup(),
    ingredient = jarFixture()
  p.workspace.ledger.push({
    id: 'jar-old-stock',
    name: 'Past receipt',
    ingredientId: ingredient.id,
    quantity: 1,
    unit: 'ml',
  })
  render(<IngredientDetail ingredient={ingredient} initialEditing {...p} />)
  await user.selectOptions(screen.getByLabelText('Stock shelf unit'), 'oz')
  expect(
    screen.getByText(/Existing stock\/history is recorded in mL/),
  ).toBeVisible()
  expect(
    screen.queryByRole('checkbox', {
      name: /I confirm the verified package contents/,
    }),
  ).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  expect(document.querySelector('.ingredient-detail-footer .form-error-notice')).toHaveTextContent(
    'Add a measured, verified conversion',
  )
  await user.click(
    screen.getByRole('button', { name: 'Review stock-unit conversion' }),
  )
  expect(screen.getByLabelText('From unit')).toBeVisible()
  expect(screen.getByLabelText('To unit')).toBeVisible()
  expect(p.save).not.toHaveBeenCalled()
  expect(ingredient.quantity).toBe(0)
})
it('groups ingredient details into Product Details cards in a portal modal and resets when another ingredient opens', async () => {
  const p = props(),
    user = userEvent.setup()
  const { container, rerender } = render(
    <IngredientDetail ingredient={p.workspace.ingredients[0]} {...p} />,
  )
  const modal = screen.getByRole('dialog')
  expect(container.contains(modal)).toBe(false)
  expect(modal).toHaveAttribute('data-presentation', 'modal')
  expect(
    screen.getByRole('tablist', { name: 'Ingredient detail sections' }),
  ).toBeVisible()
  expect(screen.getByRole('tab', { name: 'Inventory' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  expect(
    screen.queryByRole('navigation', { name: 'Ingredient sections' }),
  ).not.toBeInTheDocument()
  await user.click(screen.getByRole('tab', { name: 'Inventory' }))
  expect(screen.getByRole('region', { name: 'Current stock' })).toBeVisible()
  await user.click(screen.getByRole('tab', { name: 'Purchasing' }))
  expect(
    screen.getByRole('region', { name: 'Purchase & costing' }),
  ).toBeVisible()
  expect(screen.getByRole('region', { name: 'Vendor quotes' })).toBeVisible()
  await user.click(screen.getByRole('tab', { name: 'Identification & Notes' }))
  expect(screen.getByRole('region', { name: 'Identification' })).toBeVisible()
  const content = modal.querySelector('.ingredient-detail-body')!
  content.scrollTop = 400
  rerender(<IngredientDetail ingredient={p.workspace.ingredients[1]} {...p} />)
  expect(content.scrollTop).toBe(0)
  await user.click(
    screen.getAllByRole('button', { name: 'Edit Ingredient' }).at(-1)!,
  )
  expect(screen.getByRole('heading', { name: 'Edit Ingredient' })).toBeVisible()
  expect(screen.getByLabelText('Name')).toHaveValue(
    p.workspace.ingredients[1].name,
  )
  fireEvent.change(screen.getByLabelText('Name'), {
    target: { value: 'Unsaved' },
  })
  await user.click(
    screen.getByRole('button', { name: 'Close ingredient details' }),
  )
  expect(screen.getByText('Discard unsaved changes?')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Keep editing' }))
  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByLabelText('Name')).not.toBeInTheDocument()
  expect(p.save).not.toHaveBeenCalled()
  expect(p.close).not.toHaveBeenCalled()
})
it('keeps missing purchase data blank, shows friendly inline validation, and saves the same ingredient', async () => {
  const p = props(),
    user = userEvent.setup(),
    ingredient = {
      ...p.workspace.ingredients[0],
      purchaseQuantity: undefined,
      packagePrice: undefined,
      purchaseUnit: undefined,
      barcode: '0012345',
    }
  render(<IngredientDetail ingredient={ingredient} {...p} />)
  await user.click(screen.getByRole('tab', { name: 'Purchasing' }))
  expect(
    screen.getAllByText('Purchase package details not set.')[0],
  ).toBeVisible()
  expect(screen.queryByText(/Package quantity must/)).not.toBeInTheDocument()
  await user.click(screen.getByRole('tab', { name: 'Identification & Notes' }))
  expect(screen.getByText('Barcode: 0012345')).toBeVisible()
  await user.click(screen.getByRole('tab', { name: 'Purchasing' }))

  await user.click(
    screen.getAllByRole('button', { name: 'Add purchase details' })[0],
  )
  expect(screen.getByLabelText('Purchasing package unit')).toHaveValue('')
  expect(screen.getByLabelText('Purchasing price')).toHaveValue(null)
  expect(
    screen.queryByLabelText('Purchase package quantity'),
  ).not.toBeInTheDocument()
  await user.selectOptions(
    screen.getByLabelText('Purchasing package unit'),
    'bag',
  )
  await user.selectOptions(screen.getByLabelText('Stock shelf unit'), 'lb')
  fireEvent.change(screen.getByLabelText('Purchasing price'), {
    target: { value: '10.95' },
  })
  fireEvent.change(
    screen.getByLabelText('# of stock units in purchasing unit'),
    {
      target: { value: '0' },
    },
  )
  expect(
    screen.getByText(/Stock units per package must be at least/),
  ).toBeVisible()
  await user.click(
    screen.getByRole('checkbox', { name: /I reviewed the saved basis/ }),
  )
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  expect(p.save).not.toHaveBeenCalled()
  fireEvent.change(
    screen.getByLabelText('# of stock units in purchasing unit'),
    {
      target: { value: '25' },
    },
  )
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  expect(p.save).toHaveBeenCalledWith(
    'ingredientUpdate',
    expect.objectContaining({
      id: ingredient.id,
      purchaseSetup: { packageUnit: 'bag', price: '10.95', stockUnits: '25' },
      purchaseSetupConfirmed: true,
      barcode: '0012345',
    }),
  )
  await user.click(screen.getByRole('tab', { name: 'Purchasing' }))
  expect(
    screen.getByRole('region', { name: 'Purchase & costing' }),
  ).toBeVisible()
})
it('keeps saved store comparisons and linked inventory/recipe actions in the same detail workflow', async () => {
  const p = props(),
    user = userEvent.setup(),
    base = p.workspace.ingredients[0]
  const ingredient = {
    ...base,
    storageUnit: 'lb',
    purchaseQuantity: 25,
    purchaseUnit: 'lb',
    packagePrice: 10.95,
    includesTax: false,
    includesShipping: false,
    purchaseOffers: [
      {
        id: 'offer',
        vendorId: p.workspace.vendors[0].id,
        vendor: 'Comparison store',
        purchaseQuantity: 10,
        purchaseUnit: 'lb',
        packagePrice: 4,
        currency: 'USD',
        includesTax: false,
        includesShipping: false,
        priceCheckedAt: '2026-10-30',
        source: 'manual',
        barcode: '000987',
      },
    ],
  }
  render(<IngredientDetail ingredient={ingredient} {...p} />)
  await user.click(screen.getByRole('tab', { name: 'Purchasing' }))
  expect(screen.getByText('Cheaper', { exact: true })).toBeVisible()

  await user.click(screen.getByRole('tab', { name: 'Inventory' }))
  await user.click(screen.getByRole('button', { name: 'Receive stock' }))
  expect(p.open).toHaveBeenLastCalledWith(
    'receive',
    expect.objectContaining({ id: base.id }),
  )
  await user.click(screen.getByRole('button', { name: 'Adjust stock' }))
  expect(p.open).toHaveBeenLastCalledWith(
    'adjust',
    expect.objectContaining({ id: base.id }),
  )
  const recipe = p.workspace.recipes.find((r) =>
    r.lines.some((l: any) => l.ingredientId === base.id),
  )!
  await user.click(screen.getByRole('tab', { name: 'Identification & Notes' }))
  await user.click(screen.getByRole('button', { name: recipe.name }))
  expect(p.open).toHaveBeenLastCalledWith('recipe-detail', recipe)
  await user.click(screen.getByRole('tab', { name: 'Purchasing' }))
  await user.click(screen.getByRole('button', { name: 'Edit offer' }))
  expect(screen.getAllByRole('dialog')).toHaveLength(1)
  expect(screen.getByLabelText('Package barcode')).toHaveValue('000987')
  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(
    screen.getByRole('region', { name: 'Vendor quotes' }),
  ).toBeInTheDocument()
  expect(p.save).not.toHaveBeenCalled()
})
it('opens the same centered detail surface directly in populated edit mode', () => {
  const p = props(),
    ingredient = p.workspace.ingredients[0]
  render(<IngredientDetail ingredient={ingredient} initialEditing {...p} />)
  expect(screen.getByRole('dialog')).toHaveAttribute(
    'data-presentation',
    'detail',
  )
  expect(screen.getByLabelText('Name')).toHaveValue(ingredient.name)
  expect(screen.getByRole('button', { name: 'Save changes' })).toBeVisible()
  expect(
    screen.getByRole('button', { name: 'Close ingredient details' }),
  ).toBeVisible()
})
it.each([false, true])(
  'shows manual purchasing without search controls, setup warnings or automatic shopping requests (canEdit %s)',
  async (canEdit) => {
    const p = props(),
      user = userEvent.setup()
    const fetcher = vi.fn(async (_url: string) =>
      Response.json({ configured: false, status: 'Unavailable' }),
    )
    vi.stubGlobal('fetch', fetcher)
    try {
      render(
        <IngredientDetail
          ingredient={{ ...p.workspace.ingredients[0], purchaseOffers: [] }}
          {...p}
          canEdit={canEdit}
        />,
      )
      const hiddenSearch = () => {
        expect(
          screen.queryByText(
            /Compare store prices|Alternative stores & prices|SerpApi|SERPAPI_API_KEY|No alternative prices recorded|Find prices|Test shopping search/i,
          ),
        ).not.toBeInTheDocument()
      }
      hiddenSearch()
      await user.click(screen.getByRole('tab', { name: 'Purchasing' }))
      hiddenSearch()
      expect(
        screen.getByRole('region', { name: 'Purchase & costing' }),
      ).toBeVisible()
      expect(screen.getByText(/Price reference source:/)).toBeVisible()
      expect(
        screen.queryByRole('button', { name: 'Enter store price manually' }),
      ).toBe(
        canEdit
          ? screen.getByRole('button', { name: 'Enter store price manually' })
          : null,
      )
      if (canEdit) {
        await user.click(
          screen.getAllByRole('button', { name: 'Edit Ingredient' }).at(-1)!,
        )
        hiddenSearch()
        expect(screen.getByLabelText('Purchasing price')).toBeVisible()
        await user.click(
          screen.getByText('Find product details', { selector: 'summary' }),
        )
        expect(
          screen.getByRole('button', { name: 'Import details' }),
        ).toBeVisible()
      }
      expect(
        fetcher.mock.calls.every(([url]) =>
          String(url).includes('assistant=1') || String(url).includes('pantryCategories=1'),
        ),
      ).toBe(true)
      expect(p.save).not.toHaveBeenCalled()
    } finally {
      vi.unstubAllGlobals()
    }
  },
)

it('adds a measured prep conversion in its dedicated tab without inventing a purchase package', async () => {
  const p = props(),
    user = userEvent.setup()
  const ingredient = {
    ...p.workspace.ingredients[0],
    id: 'prep-frosting',
    name: 'Frosting',
    compoundRecipeId: 'frosting',
    unit: 'g',
    storageUnit: 'g',
    recipeUnit: 'cup',
    purchaseUnit: undefined,
    purchaseQuantity: undefined,
    packageQuantity: undefined,
    packagePrice: undefined,
    conversions: [],
  }
  render(<IngredientDetail ingredient={ingredient} {...p} initialEditing />)
  await user.click(screen.getByRole('tab', { name: 'Unit Conversions' }))
  await user.type(screen.getByLabelText('To quantity'), '100')
  await user.click(
    screen.getByRole('checkbox', { name: /I verified these amounts/ }),
  )
  await user.click(
    screen.getByRole('button', {
      name: 'Save ingredient conversion',
    }),
  )
  expect(screen.getByText(/1 US cup = 100 g/)).toBeVisible()
  expect(p.save).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  expect(p.save).toHaveBeenCalledWith(
    'ingredientUpdate',
    expect.objectContaining({
      id: ingredient.id,
      purchaseSetup: { packageUnit: '', price: '', stockUnits: '' },
      conversions: [
        expect.objectContaining({
          from: 'cup',
          to: 'g',
          amountFrom: 1,
          amountTo: '100',
          verified: true,
        }),
      ],
    }),
  )
})

const pumpkinFixture = () => ({
  id: 'pumpkin-regression',
  name: 'Pumpkin fixture',
  unit: 'each',
  storageUnit: 'can',
  recipeUnit: 'can',
  quantity: 7,
  cost: 1.25,
  currentCost: 1.5,
  threshold: 2,
  reorderQuantity: 3,
  conversions: [],
})
it('opens Edit Item with incomplete units, preserves saved fields and cancels without writes', async () => {
  const p = props(),
    user = userEvent.setup(),
    ingredient = pumpkinFixture()
  const original = JSON.stringify(ingredient)
  render(<IngredientDetail ingredient={ingredient} {...p} />)
  await user.click(screen.getByRole('button', { name: 'Edit Ingredient' }))
  expect(screen.getByLabelText('Name', { exact: true })).toHaveValue(
    'Pumpkin fixture',
  )
  expect(screen.getByText(/Conversion required\./)).toBeVisible()
  await user.click(screen.getByRole('tab', { name: 'Stock & Other Details' }))
  expect(screen.getByLabelText('Reorder when stock reaches')).toHaveValue(2)
  expect(screen.queryByLabelText('Reorder quantity (each)')).not.toBeInTheDocument()
  expect(screen.getByText(/Current balance: 7 each/)).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  expect(p.save).not.toHaveBeenCalled()
  expect(document.querySelector('.ingredient-detail-footer .form-error-notice')).toHaveTextContent(/verified conversion/)
  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(p.save).not.toHaveBeenCalled()
  expect(JSON.stringify(ingredient)).toBe(original)
})
it('saves an explicitly verified fixture correction while preserving saved stock and reorder amounts', async () => {
  const p = props(),
    user = userEvent.setup(),
    ingredient = pumpkinFixture()
  render(<IngredientDetail ingredient={ingredient} {...p} />)
  await user.click(screen.getByRole('button', { name: 'Edit Ingredient' }))
  await user.click(screen.getByRole('tab', { name: 'Unit Conversions' }))
  await user.selectOptions(screen.getByLabelText('From unit'), 'can')
  await user.selectOptions(screen.getByLabelText('To unit'), 'each')
  await user.clear(screen.getByLabelText('From quantity'))
  await user.type(screen.getByLabelText('From quantity'), '1')
  await user.type(screen.getByLabelText('To quantity'), '2')
  await user.click(screen.getByRole('checkbox', { name: /verified/i }))
  await user.click(
    screen.getByRole('button', { name: /Save ingredient conversion/i }),
  )
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  expect(p.save).toHaveBeenCalledOnce()
  const input = p.save.mock.calls[0][1]
  expect(input).toMatchObject({ threshold: 1 })
  expect(input.reorderQuantity).toBeUndefined()
  const result = updateIngredient(ingredient, input, { hasStockHistory: true })
  expect(result).toMatchObject({
    quantity: 7,
    cost: 1.25,
    threshold: 2,
    reorderQuantity: 3,
  })
  expect(ingredient.conversions).toEqual([])
})
