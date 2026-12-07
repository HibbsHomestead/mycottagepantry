import { expect, test, type Page } from '@playwright/test'
import { demoData } from '../src/lib/demo'
import {
  installWorkspaceFixture,
  workspaceFixtureUrl,
} from './workspace-fixture'

const longName =
  'Extra fine bread flour for our weekend market and holiday bake boxes'
const longCategory = 'Specialty baking ingredients and seasonal recipe supplies'

async function openFixture(page: Page) {
  const workspace = demoData()
  workspace.ingredients = [
    {
      id: 'quick-high',
      name: longName,
      brand: 'Mill fixture',
      category: longCategory,
      quantity: 12,
    },
    {
      id: 'quick-low',
      name: 'Low fixture flour',
      category: 'Flour',
      quantity: 1,
    },
    {
      id: 'quick-empty',
      name: 'No stock fixture flour',
      category: 'Flour',
      quantity: 0,
    },
  ].map((item) => ({
    ...item,
    usedAs: 'ingredient',
    unit: 'lb',
    threshold: 2,
    cost: 2,
    purchaseQuantity: 5,
    purchaseUnit: 'lb',
    packagePrice: 10,
  }))
  workspace.ingredients.push({
    id: 'quick-fabric',
    name: 'Fixture cotton',
    usedAs: 'material',
    materialType: 'fabric',
    fabricTracking: 'length',
    pieceMode: 'aggregate',
    unit: 'yd',
    widthUnit: 'in',
    fabricWidth: 44,
    quantity: 4,
    cost: 7,
    threshold: 1,
  })
  workspace.products.push({
    id: 'quick-mug',
    name: 'Fixture market mug',
    workflow: 'resale',
    category: 'Market goods',
    quantity: 1,
    unit: 'each',
    cost: 4,
    threshold: 1,
    stockCostKnown: true,
  })
  const writes: string[] = []
  await installWorkspaceFixture(page)
  await page.route('**/api/workspace*', async (route) => {
    const body =
      route.request().method() === 'POST'
        ? route.request().postDataJSON()
        : null
    if (body) writes.push(body.action)
    const item = workspace.ingredients.find((row) => row.id === body?.data?.id)
    if (body?.action === 'itemDelete' && item && body.data.confirmed) {
      workspace.ingredients = workspace.ingredients.filter(
        (row) => row.id !== item.id,
      )
    }
    await route.fulfill({
      json: { workspace, role: 'Owner', demo: false, item, blockers: [] },
    })
  })
  await page.goto(workspaceFixtureUrl('Inventory/Ingredients'))
  await expect(page.getByRole('article', { name: longName })).toBeVisible()
  return writes
}

for (const [width, height] of [
  [1366, 768],
  [1920, 1080],
  [390, 844],
]) {
  test(`inventory record cards at ${width}×${height}`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width, height })
    await openFixture(page)
    const stocked = page.getByRole('article', { name: longName })
    const low = page.getByRole('article', { name: 'Low fixture flour' })
    const empty = page.getByRole('article', { name: 'No stock fixture flour' })
    await expect(stocked.locator('.status')).toHaveText('In stock')
    await expect(low.locator('.status')).toHaveText('Low stock')
    await expect(empty.locator('.status')).toHaveText('Out of stock')
    await expect(stocked.locator('.inventory-record-category')).toHaveAttribute(
      'title',
      longCategory,
    )
    await expect(stocked.locator('.inventory-record-source')).toHaveText(
      'Mill fixture',
    )
    await expect(
      stocked.getByRole('button', { name: `View details for ${longName}` }),
    ).toHaveAttribute('title', longName)
    expect(
      await stocked
        .locator('.inventory-record-name strong')
        .evaluate((name) => ({
          truncated: name.scrollWidth > name.clientWidth,
          whiteSpace: getComputedStyle(name).whiteSpace,
        })),
    ).toEqual({ truncated: true, whiteSpace: 'nowrap' })
    await expect(stocked.locator('[data-photo-state="missing"]')).toBeVisible()
    await expect(
      stocked.locator('.inventory-quick-actions button'),
    ).toHaveCount(width <= 1024 ? 4 : 5)
    const fits = await stocked.evaluate((card) => {
      const bounds = card.getBoundingClientRect()
      const buttons = [
        ...card.querySelectorAll('.inventory-quick-actions button'),
      ].map((button) => button.getBoundingClientRect())
      return buttons.every(
        (button) =>
          button.left >= bounds.left &&
          button.right <= bounds.right &&
          button.top === buttons[0].top &&
          button.width >= (innerWidth <= 640 ? 44 : 32),
      )
    })
    expect(fits).toBe(true)
    await stocked.scrollIntoViewIfNeeded()
    await page.screenshot({
      path: testInfo.outputPath(`inventory-cards-${width}.png`),
    })
    const disabled = empty.getByRole('button', {
      name: 'Prep / portion stock',
    })
    await expect(disabled).toBeDisabled()
    await disabled.focus()
    await expect(page.getByRole('tooltip')).toContainText(
      'There is no stock on hand',
    )
    await disabled.press('Space')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.screenshot({
      path: testInfo.outputPath(`disabled-prep-${width}.png`),
    })
  })
}

test('details, independent stock actions, and delete confirmation use the existing dialogs', async ({
  page,
}) => {
  const writes = await openFixture(page)
  const stocked = page.getByRole('article', { name: longName })
  const detail = stocked.getByRole('button', {
    name: `View details for ${longName}`,
  })
  const dialog = page.getByRole('dialog')
  await stocked.locator('.pantry-card-photo-button').click()
  await expect(
    dialog.getByRole('button', { name: 'Edit Ingredient' }),
  ).toBeVisible()
  await page.keyboard.press('Escape')
  for (const key of ['Enter', 'Space']) {
    await detail.focus()
    await detail.press(key)
    await expect(
      dialog.getByRole('heading', { name: longName, exact: true }),
    ).toBeVisible()
    await page.keyboard.press('Escape')
  }
  for (const [action, heading] of [
    ['Receive stock', 'Receive inventory'],
    ['Adjust / record waste', 'Record a stock adjustment'],
    ['Print shelf/bin label', 'Shelf / bin / location labels'],
    ['Prep / portion stock', 'Prep / portion stock'],
  ]) {
    const button = stocked.getByRole('button', { name: action, exact: true })
    await button.focus()
    await expect(
      page.getByRole('tooltip', { name: action, exact: true }),
    ).toBeVisible()
    await button.click()
    await expect(dialog).toHaveCount(1)
    await expect(
      dialog.getByRole('heading', { name: heading, exact: true }),
    ).toBeVisible()
    await page.keyboard.press('Escape')
  }
  await page.getByRole('button', { name: 'Table', exact: true }).click()
  const row = page.getByRole('row').filter({ hasText: longName })
  await row.getByRole('cell', { name: 'In stock', exact: true }).click()
  await expect(
    dialog.getByRole('heading', { name: longName, exact: true }),
  ).toBeVisible()
  await page.keyboard.press('Escape')
  await row.getByRole('button', { name: `Delete ${longName}` }).click()
  await expect(
    dialog.getByRole('heading', { name: `Delete ${longName}?` }),
  ).toBeVisible()
  expect(writes.filter((action) => action === 'itemDelete')).toHaveLength(0)
  await dialog.locator('.destructive-confirm').click()
  await expect(row).toHaveCount(0)
  expect(writes).toEqual(['pantryView', 'itemDeleteCheck', 'itemDelete'])
})

test('fabric remnant stays available alongside the other actions on touch cards', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  try {
    const page = await context.newPage()
    await openFixture(page)
    await page.goto(workspaceFixtureUrl('Inventory/Craft Materials'))
    const card = page.getByRole('article', { name: 'Fixture cotton' })
    const actions = card.getByRole('group', { name: 'Stock actions' })
    await expect(actions.getByRole('button')).toHaveCount(5)
    expect(
      await actions.evaluate((element) => {
        const cardBounds = element.closest('article')!.getBoundingClientRect()
        const rowBounds = element.getBoundingClientRect()
        return rowBounds.right <= cardBounds.right && rowBounds.height === 44
      }),
    ).toBe(true)
    await actions.getByRole('button', { name: 'Transfer usable remnant' }).tap()
    await expect(
      page
        .getByRole('dialog')
        .getByRole('heading', { name: 'Transfer usable remnant' }),
    ).toBeVisible()
  } finally {
    await context.close()
  }
})

test('Finished Goods reuses the detail and quick-action pattern in both views', async ({
  page,
}) => {
  await openFixture(page)
  await page.goto(workspaceFixtureUrl('Inventory/Finished Goods'))
  const card = page.getByRole('article', { name: 'Fixture market mug' })
  await expect(card.locator('.inventory-record-category')).toHaveText(
    'Market goods',
  )
  await card.locator('.pantry-card-photo-button').click()
  await expect(
    page.getByRole('dialog').getByRole('button', { name: 'Edit Product' }),
  ).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Table', exact: true }).click()
  const row = page.getByRole('row').filter({ hasText: 'Fixture market mug' })
  await expect(row.getByRole('button', { name: 'Receive stock' })).toBeVisible()
  await expect(row.getByRole('button', { name: 'Adjust stock' })).toBeVisible()
  await row
    .getByRole('button', { name: 'View details for Fixture market mug' })
    .press('Enter')
  await expect(
    page
      .getByRole('dialog')
      .getByRole('heading', { name: 'Fixture market mug', exact: true }),
  ).toBeVisible()
})
