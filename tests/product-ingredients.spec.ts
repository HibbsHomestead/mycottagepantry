import { expect, test, type Page } from '@playwright/test'
import { productIngredientsFixture } from '../src/test/fixtures/product-ingredients'
import {
  installWorkspaceFixture,
  workspaceFixtureUrl,
} from './workspace-fixture'

test.use({ viewport: { width: 1440, height: 900 }, actionTimeout: 10_000 })

async function setup(page: Page) {
  const fixture = productIngredientsFixture()
  await installWorkspaceFixture(page)
  await page.route('**/api/workspace*', async (route) => {
    expect(route.request().method()).toBe('GET')
    await route.fulfill({
      json: { workspace: fixture.workspace, role: 'Owner', demo: false },
    })
  })
  return fixture
}

async function openProduct(page: Page, name: string) {
  const card = page.getByRole('article', { name, exact: true })
  await expect(card).toBeVisible({ timeout: 15_000 })
  await card.getByRole('button', { name, exact: true }).click()
  const dialog = page.getByRole('dialog', { name, exact: true })
  await expect(dialog).toBeVisible()
  return dialog
}

for (const width of [1440, 390]) {
  test(`reads the six-pack declarations and checks Label Studio on ${width}px`, async ({
    page,
    context,
  }, testInfo) => {
    const { pack } = await setup(page)
    await page.setViewportSize({ width, height: width === 1440 ? 1050 : 900 })
    await page.goto(workspaceFixtureUrl('Products/Food'))
    const dialog = await openProduct(page, pack.name)
    const section = dialog.getByRole('region', {
      name: 'Ingredients & allergens',
    })
    const blueberry =
      'Ingredients: Muffin flour, blueberry fruit (blueberries, cane sugar)'
    const cranberry = 'Ingredients: Muffin flour, cranberry fruit'
    await expect(section.getByText(blueberry, { exact: true })).toBeVisible()
    await expect(section.getByText(cranberry, { exact: true })).toBeVisible()
    await expect(
      section.getByText('×3 · muffin', { exact: false }),
    ).toHaveCount(2)
    await expect(section.getByText('Contains: Milk, Wheat').first()).toBeVisible()
    await expect(section.getByRole('checkbox')).toHaveCount(0)
    const fits = await section.evaluate(
      (element) => element.scrollWidth <= element.clientWidth,
    )
    expect(fits).toBe(true)
    if (width === 1440) {
      await context.grantPermissions(['clipboard-read', 'clipboard-write'])
      await section
        .getByRole('button', { name: 'Copy ingredients' })
        .first()
        .click()
      await expect(
        section.getByText('Copied.', { exact: true }),
      ).toBeVisible()
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
        blueberry,
      )
    }
    await section.evaluate((element) => {
      const dialog = element.closest('[role="dialog"]')!
      dialog.scrollTop +=
        element.getBoundingClientRect().top -
        dialog.getBoundingClientRect().top -
        (dialog.querySelector('[data-slot="dialog-header"]')?.clientHeight ??
          0) -
        20
    })
    await dialog.screenshot({
      path: testInfo.outputPath(`product-ingredients-${width}.png`),
      animations: 'disabled',
    })
    await section.getByRole('button', { name: 'Review', exact: true }).first().click()
    const review = page.getByRole('dialog', { name: 'Ingredients & allergens editor' })
    await expect(review).toBeVisible()
    await review.getByRole('button', { name: 'Open Label Studio' }).click()
    await page
      .getByRole('button', { name: 'Build actual-size preview' })
      .click()
    const preview = page.frameLocator(
      'iframe[title="Actual-size assortment label"]',
    )
    await expect(preview.getByText(blueberry, { exact: true })).toBeVisible()
    await expect(preview.getByText(cranberry, { exact: true })).toBeVisible()
    await expect(preview.getByText(/Contains:\s*(Milk,\s*Wheat|Wheat,\s*Milk)/i).first()).toBeVisible()
    if (width === 1440)
      await preview
        .locator('article')
        .screenshot({
          path: testInfo.outputPath('label-studio-ingredients.png'),
        })
  })
}

test('shows missing data, the food editor draft, and a separately reviewable manufacturer source', async ({
  page,
}) => {
  const { wrapped, missing, tea, ingredients } = await setup(page)
  ingredients[1].subingredients = ''
  ingredients[1].reviewed = false
  await page.goto(workspaceFixtureUrl('Products/Food'))
  const single = await openProduct(page, wrapped.name)
  const source = single.getByRole('region', {
    name: 'Ingredients & allergens',
  })
  await expect(source.getByText('Needs review', { exact: true })).toBeVisible()
  await source.getByText('Needs review', { exact: true }).focus()
  await expect(source.getByRole('tooltip')).toContainText('Subingredients missing for blueberry fruit.')
  await expect(source.getByText('Allergens not confirmed', { exact: true })).toBeVisible()
  const trigger = source.getByRole('button', { name: 'Review', exact: true })
  await trigger.click()
  const full = page.getByRole('dialog', { name: 'Ingredients & allergens editor' })
  await full.getByText('Recipe breakdown · internal quantities').click()
  await expect(
    full.getByText('Blueberry prep — 60 g', { exact: false }),
  ).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  await single
    .getByRole('button', { name: 'Edit Product', exact: true })
    .click()
  await page.getByRole('tab', { name: 'Ingredients & allergens' }).click()
  await expect(page.getByText(/Draft product sources/)).toBeVisible()
  await page.keyboard.press('Escape')
  const unlinked = await openProduct(page, missing.name)
  await unlinked.getByText('Needs review', { exact: true }).focus()
  await expect(unlinked.getByRole('tooltip')).toContainText('No recipe linked.')
  await page.goto(workspaceFixtureUrl('Products/Resale'))
  const resale = await openProduct(page, tea.name)
  await expect(
    resale.getByText('Ingredients: black tea, milk powder'),
  ).toBeVisible()
  await resale.getByRole('button', { name: 'Review', exact: true }).click()
  await page.getByRole('dialog', { name: 'Ingredients & allergens editor' })
    .getByRole('button', { name: 'Review manufacturer source' })
    .click()
  const editor = page.getByRole('dialog', {
    name: 'Edit Product',
    exact: true,
  })
  await editor.getByText('Advanced · Manufacturer source', { exact: true }).click()
  const review = editor.getByRole('checkbox', {
    name: /reviewed the manufacturer/,
  })
  await expect(review).toBeChecked()
  await editor
    .getByRole('textbox', { name: 'Manufacturer contains statement' })
    .fill('Milk, soy')
  await expect(review).not.toBeChecked()
})

test('summarizes collapsed basket issues and identifies non-food and nested contents', async ({
  page,
}) => {
  const { basket, foodBasket, nested, tea } = await setup(page)
  tea.supplierLabelSource.reviewed = false
  await page.goto(workspaceFixtureUrl('Products/Baskets'))
  const mixed = await openProduct(page, basket.name)
  const source = mixed.getByRole('region', { name: 'Ingredients & allergens' })
  await expect(source.getByText('Needs review', { exact: true })).toBeVisible()
  await expect(source.getByText(/Tea towel.*Non-food item/)).toBeVisible()
  await mixed.getByRole('button', { name: 'Close', exact: true }).last().click()
  const food = await openProduct(page, foodBasket.name)
  const foodSource = food.getByRole('region', {
    name: 'Ingredients & allergens',
  })
  await expect(
    foodSource.getByText(/Ingredients:.*blueberry fruit/),
  ).toBeVisible()
  await expect(
    foodSource.getByText(/Ingredients: cocoa, chips/i),
  ).toBeVisible()
  await food.getByRole('button', { name: 'Close', exact: true }).last().click()
  const outer = await openProduct(page, nested.name)
  const outerSource = outer.getByRole('region', {
    name: 'Ingredients & allergens',
  })
  await expect(
    outerSource.getByText('×3 · muffin', { exact: false }),
  ).toHaveCount(2)
})

test('opens the same review from Label Studio without leaving the design', async ({ page }) => {
  const { wrapped } = await setup(page)
  await page.goto(workspaceFixtureUrl('Products/Food'))
  const product = await openProduct(page, wrapped.name)
  await product.getByRole('button', { name: 'Review', exact: true }).click()
  const review = page.getByRole('dialog', { name: 'Ingredients & allergens editor' })
  await review.getByRole('button', { name: 'Open Label Studio' }).click()
  const editor = page.getByRole('dialog', { name: 'Create product label' })
  const setupTool = editor.getByRole('button', { name: 'Setup', exact: true })
  await expect(setupTool).toBeVisible()
  if (await setupTool.getAttribute('aria-pressed') !== 'true') await setupTool.click()
  const fromStudio = editor.getByRole('button', { name: 'Review product ingredients & allergens' })
  await fromStudio.click()
  await expect(review.getByRole('checkbox', { name: 'Wheat' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(fromStudio).toBeFocused()
})

for (const [width, height] of [[820, 1180], [390, 844]]) {
  test.describe(`label-style product copy at ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, deviceScaleFactor: 1 })
    test('wraps a long declaration and leaves unsaved allergen suggestions unprinted', async ({ page }, testInfo) => {
      const { tea } = await setup(page)
      tea.supplierLabelSource.declaration = `Ingredients: ${'Black tea extract, dried milk powder, whole lemon zest, natural vanilla extract, dried cranberry pieces, cane sugar. '.repeat(4).trim()}`
      delete tea.allergenSelection
      await page.goto(workspaceFixtureUrl('Products/Resale'))
      const dialog = await openProduct(page, tea.name)
      const copy = dialog.getByRole('region', { name: 'Ingredients & allergens' })
      await expect(copy.getByText(tea.supplierLabelSource.declaration)).toBeVisible()
      await expect(copy.getByText('Allergens not confirmed', { exact: true })).toBeVisible()
      await expect(copy.getByText(/^Contains:/)).toHaveCount(0)
      expect(await copy.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
      await copy.screenshot({ path: testInfo.outputPath('long-product-copy.png') })
      await copy.getByRole('button', { name: 'Review', exact: true }).click()
      await expect(page.getByRole('dialog', { name: 'Ingredients & allergens editor' })).toBeVisible()
    })
  })
}
