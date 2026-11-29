import { expect, test } from '@playwright/test'
import {
  confirmFixtureAllergens,
  labelIngredientReviewFixture,
} from '../src/test/fixtures/label-ingredient-review'
import { mixedPackFixture } from '../src/test/fixtures/mixed-pack'
import { validateAllergenSelection } from '../src/lib/label-ingredient-review'
import {
  installWorkspaceFixture,
  workspaceFixtureUrl,
} from './workspace-fixture'

for (const width of [1440, 390]) {
  test(`expands supplier mixes and saves product allergen checkboxes at ${width}px`, async ({
    page,
  }, testInfo) => {
    const { workspace: oven } = mixedPackFixture()
    const { workspace, product } = labelIngredientReviewFixture()
    workspace.ingredients.find((item) => item.id === 'oil')!.name =
      'Highly refined peanut oil'
    Object.assign(product, {
      price: 5,
      quantity: 0,
      packagingLines: [],
      unitsPerPackage: 1,
      contentUnit: 'muffin',
    })
    oven.products = workspace.products
    oven.recipes = workspace.recipes
    oven.ingredients.push(...workspace.ingredients)
    await page.setViewportSize({ width, height: 1000 })
    await installWorkspaceFixture(page)
    await page.route('**/api/workspace*', async (route) => {
      if (route.request().method() === 'POST') {
        const { action, data } = route.request().postDataJSON()
        if (action === 'save') {
          expect(data.labelIngredientMode).toBe('merged')
          product.labelIngredientMode = data.labelIngredientMode
        } else {
          expect(action).toBe('productAllergenSelection')
          expect(data.checked).toEqual(['Eggs', 'Wheat', 'Soybeans'])
          product.allergenSelection = validateAllergenSelection(data)
        }
      }
      await route.fulfill({
        json: { workspace: oven, role: 'Owner', demo: false },
      })
    })
    await page.goto(workspaceFixtureUrl('Products/Food'))
    const card = page.getByRole('article', { name: product.name, exact: true })
    await card.getByRole('button', { name: product.name, exact: true }).click()
    let dialog = page.getByRole('dialog', { name: product.name, exact: true })
    await dialog
      .getByRole('button', { name: 'Edit Product', exact: true })
      .click()
    dialog = page.getByRole('dialog')
    await dialog.getByRole('tab', { name: 'Ingredients & allergens' }).click()
    await dialog
      .getByLabel('Merge compound ingredients')
      .selectOption('merged')
    const comparison = dialog.locator('.label-review-section').filter({ has: page.getByLabel('Merge compound ingredients') })
    const expanded = 'Ingredients: Wheat flour, cane sugar, leavening (baking soda, cornstarch), soy lecithin (soy), Eggs, Highly refined peanut oil, Natural flavor'
    await expect(comparison).toContainText(
      expanded,
    )
    expect(
      await comparison.evaluate(
        (element) => element.scrollWidth <= element.clientWidth,
      ),
    ).toBe(true)
    await comparison.screenshot({
      path: testInfo.outputPath(`ingredient-modes-${width}.png`),
    })
    await dialog
      .getByRole('button', { name: 'Save Changes', exact: true })
      .click()
    await expect(dialog).not.toBeVisible()
    await card.getByRole('button', { name: product.name, exact: true }).click()
    dialog = page.getByRole('dialog', { name: product.name, exact: true })
    await expect(
      dialog
        .getByText(
          expanded,
          { exact: true },
        )
        .first(),
    ).toBeVisible()
    const review = dialog.getByRole('group', { name: `Major allergens · ${product.name}` })
    await expect(review.getByRole('checkbox', { checked: true })).toHaveCount(4)
    const peanuts = review.getByRole('checkbox', { name: 'Peanuts' })
    await peanuts.uncheck()
    await expect(review.getByText('Peanuts detected in Highly refined peanut oil. Not checked.')).toBeVisible()
    await review.getByRole('button', { name: 'Save allergens' }).click()
    await expect(review.getByRole('button', { name: 'Save allergens' })).toBeDisabled()
    await expect(peanuts).not.toBeChecked()
    await review.screenshot({ path: testInfo.outputPath(`product-allergens-${width}.png`) })
  })
}

test('renders different statement modes and checked allergens on one six-pack label', async ({
  page,
}, testInfo) => {
  const { workspace, pack, outputs, ingredients } = mixedPackFixture()
  outputs[0].labelIngredientMode = 'merged'
  ingredients[1].subingredients = 'blueberries, cane sugar'
  confirmFixtureAllergens(workspace, outputs[0], ['Wheat'])
  confirmFixtureAllergens(workspace, outputs[1], ['Wheat', 'Milk'])
  await page.setViewportSize({ width: 1440, height: 1000 })
  await installWorkspaceFixture(page)
  await page.route('**/api/workspace*', async (route) => {
    expect(route.request().method()).toBe('GET')
    await route.fulfill({ json: { workspace, role: 'Owner', demo: false } })
  })
  await page.goto(workspaceFixtureUrl('Products/Food'))
  await page
    .getByRole('article', { name: pack.name, exact: true })
    .getByRole('button', { name: pack.name, exact: true })
    .click()
  const dialog = page.getByRole('dialog', { name: pack.name, exact: true })
  const blueberry = 'Ingredients: Muffin flour, blueberries, cane sugar'
  const cranberry = 'Ingredients: Muffin flour, cranberry fruit'
  await expect(dialog.getByText(blueberry, { exact: true })).toBeVisible()
  await expect(dialog.getByText(cranberry, { exact: true })).toBeVisible()
  await dialog.getByRole('button', { name: 'Open Label Studio' }).click()
  await page.getByRole('button', { name: 'Build actual-size preview' }).click()
  const preview = page
    .frameLocator('iframe[title="Actual-size assortment label"]')
    .locator('article')
  await expect(preview.getByText(blueberry, { exact: true })).toBeVisible()
  await expect(preview.getByText(cranberry, { exact: true })).toBeVisible()
  await expect(
    preview.getByText('Contains: Milk, Wheat', { exact: true }).first(),
  ).toBeVisible()
  await preview.screenshot({
    path: testInfo.outputPath('mixed-pack-label-review.png'),
  })
})
