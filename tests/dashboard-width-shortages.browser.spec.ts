import { expect, test } from '@playwright/test'
import { productionDefinition } from '../src/lib/production'
import { defaultBasketCoverage } from '../src/lib/basket-production'
import { breadBaseFixture } from '../src/test/fixtures/bread-base'
import { installWorkspaceFixture, workspaceFixtureUrl } from './workspace-fixture'

for (const [width, height] of [[1366, 768], [1920, 1080], [2560, 1440], [820, 1180], [390, 844]]) {
  test(`dashboard uses full content width at ${width}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height })
    await installWorkspaceFixture(page)
    await page.route('**/api/demo?session=1', (route) => route.fulfill({ json: { active: false } }))
    await page.route('**/.netlify/identity/**', (route) => route.abort())
    await page.route('**/api/workspace*', (route) => route.fulfill({ json: { workspace: breadBaseFixture(), role: 'Owner', demo: false } }))
    await page.goto(workspaceFixtureUrl())
    await expect(page.getByRole('heading', { name: 'Upcoming events and orders' })).toBeVisible()
    expect(await page.evaluate(() => window.visualViewport?.scale)).toBe(1)
    const layout = await page.locator('.dashboard-queues').evaluate((grid) => {
      const shell = grid.closest('.main-shell')!
      const main = grid.closest('main')!
      const tile = shell.querySelector('.dashboard-tile')!
      const tiles = tile.parentElement!
      const card = grid.querySelector('.dashboard-queue')!
      return {
        width: grid.getBoundingClientRect().width,
        expected: main.clientWidth - parseFloat(getComputedStyle(main).paddingLeft) - parseFloat(getComputedStyle(main).paddingRight),
        shell: shell.clientWidth,
        main: main.clientWidth,
        columns: getComputedStyle(grid).gridTemplateColumns.split(' ').length,
        tileColumns: getComputedStyle(tiles).gridTemplateColumns.split(' ').length,
        tileWidth: tile.getBoundingClientRect().width,
        tileHeight: tile.getBoundingClientRect().height,
        cardHeight: card.getBoundingClientRect().height,
      }
    })
    expect(Math.abs(layout.width - layout.expected)).toBeLessThan(2)
    expect(Math.abs(layout.main - layout.shell)).toBeLessThan(2)
    expect(layout.columns).toBe(width >= 1920 ? 3 : width <= 700 ? 1 : 2)
    expect(layout.cardHeight).toBeLessThan(230)
    if (width === 390) expect(layout.tileColumns).toBe(4)
    else expect([layout.tileWidth, layout.tileHeight]).toEqual([160, 68])
    await page.screenshot({ path: info.outputPath(`dashboard-${width}.png`), animations: 'disabled' })
    if (width === 2560) {
      await page.goto(workspaceFixtureUrl('Inventory/Ingredients'))
      await expect(page.locator('.main-shell[data-page="Pantry"]')).toBeVisible()
      expect(await page.locator('.main-shell main').evaluate((node) => getComputedStyle(node).maxWidth)).toBe('none')
    }
  })
}

for (const [width, height] of [[820, 1180], [390, 844]]) {
  test(`board opens the shortage list and keeps the run visible at ${width}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height })
    await installWorkspaceFixture(page)
    const workspace = breadBaseFixture()
    workspace.ingredients[0].quantity = 10
    Object.assign(workspace.ingredients[0], { purchaseOffers: [
      { id: 'matching-offer', vendor: 'Fixture Mill', purchaseQuantity: 500, purchaseUnit: 'g', packagePrice: 2, currency: 'USD', allergens: ['Wheat'], subingredients: workspace.ingredients[0].subingredients },
      { id: 'different-offer', vendor: 'Fixture Blend', purchaseQuantity: 500, purchaseUnit: 'g', packagePrice: 2, currency: 'USD', allergens: ['Wheat', 'Milk'], subingredients: 'Wheat and milk' },
    ] })
    const component = Object.assign(workspace.products[0], { quantity: 0, unitsPerPackage: 1 })
    const basket = { id: 'shortage-kit', name: 'Fixture bread basket', workflow: 'kit', kitComponents: [{ productId: component.id, quantity: 1, basis: 'package' }] }
    workspace.products.push(basket)
    const id = 'shortage-run'
    const line = defaultBasketCoverage({ id: 'shortage-line', name: basket.name, productId: basket.id, quantity: 1, definition: productionDefinition(basket, workspace, {}) }, workspace, id)
    workspace.batches = [{ id, name: 'Fixture basket run', date: '2026-12-05', status: 'draft', productionVersion: 2, revision: 1, lines: [line] }]
    await page.route('**/api/demo?session=1', (route) => route.fulfill({ json: { active: false } }))
    await page.route('**/.netlify/identity/**', (route) => route.abort())
    let receipts = 0
    await page.route('**/api/workspace*', async (route) => {
      if (route.request().method() !== 'POST') return route.fulfill({ json: { workspace, role: 'Owner', demo: false } })
      const { action, data, runId } = route.request().postDataJSON()
      if (action === 'runShortages') {
        expect(runId).toBe(id)
        return route.fulfill({ json: {} })
      }
      expect(action).toBe('receive')
      expect(data.reason).toBe('Added for run Fixture basket run')
      expect(data.operationId).toBeTruthy()
      workspace.ingredients.find((item) => item.id === data.id)!.quantity += data.quantity
      receipts++
      return route.fulfill({ json: { workspace, role: 'Owner', demo: false } })
    })
    await page.goto(workspaceFixtureUrl('Production/Production Runs'))
    await page.getByRole('button', { name: 'Resolve shortages · 1' }).click()
    const panel = page.locator('.production-shortages')
    await expect(panel.getByText('0 blocking · 1 warning')).toBeVisible()
    await page.screenshot({ path: info.outputPath(`shortages-${width}.png`), animations: 'disabled' })
    await panel.getByRole('button', { name: 'Add all to shopping list' }).click()
    await expect(panel.getByRole('status')).toHaveText('Updated this run’s Grocery & Prep list.')
    await panel.getByRole('button', { name: 'Substitute' }).click()
    await expect(panel.getByRole('option', { name: /Fixture Blend/ })).toHaveAttribute('disabled', '')
    await panel.getByLabel('Alternative package for the same item').selectOption('matching-offer')
    await expect(panel.getByLabel('Vendor')).toHaveValue('Fixture Mill')
    await expect(panel.getByText(/Saved allergen declarations match/)).toBeVisible()
    await expect(panel.getByLabel('The package label matches this stock item')).not.toBeChecked()
    await panel.getByRole('button', { name: 'Cancel', exact: true }).click()
    await panel.getByRole('button', { name: 'Add stock' }).click()
    await panel.getByLabel('Total price paid').fill('3')
    await panel.getByRole('button', { name: 'Preview receipt' }).click()
    await expect(panel.getByText('Stock movement:', { exact: true })).toBeVisible()
    await panel.getByRole('button', { name: 'Confirm and receive stock' }).click()
    await expect(panel.getByRole('heading', { name: 'No current stock shortages' })).toBeVisible()
    expect(receipts).toBe(1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
  })
}
