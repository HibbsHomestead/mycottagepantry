import { expect, test } from '@playwright/test'
import { productionDefinition } from '../src/lib/production'
import { basketChecklist } from '../src/lib/production-checklist'
import { defaultBasketCoverage } from '../src/lib/basket-production'
import { breadBaseFixture } from '../src/test/fixtures/bread-base'
import { installWorkspaceFixture, workspaceFixtureUrl } from './workspace-fixture'

for (const [width, height] of [[1366, 768], [1920, 1080], [820, 1180], [390, 844]]) {
  test.describe(`${width} × ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: width <= 820 })
    test.beforeEach(async ({ page }) => {
      await page.route('**/api/demo?session=1', (route) => route.fulfill({ json: { active: false } }))
    })
    test('discloses the shortage without hiding recorded over-production', async ({ page }, testInfo) => {
      await installWorkspaceFixture(page)
      const workspace = breadBaseFixture()
      const loaf = Object.assign(workspace.products[0], { quantity: 1, stockCostKnown: true })
      const tea = { id: 'tea-fixture', name: 'Orchard tea', workflow: 'resale', quantity: 2, cost: 2, stockCostKnown: true }
      const basket = { id: 'hamper-fixture', name: 'Orchard hamper', workflow: 'kit', kitComponents: [{ productId: loaf.id, quantity: 1, basis: 'package' }, { productId: tea.id, quantity: 1, basis: 'package' }] }
      workspace.products.push(tea, basket)
      workspace.events = [{ id: 'pickup-fixture', name: 'Orchard pickup' }]
      workspace.batches = [{ id: 'compact-fixture', name: 'Orchard hamper assembly', date: '2026-12-05', eventId: 'pickup-fixture', status: 'scheduled', productionVersion: 2, revision: 1, lines: [{ id: 'basket-line', name: basket.name, productId: basket.id, quantity: 1, output: 2, definition: productionDefinition(basket, workspace, {}) }] }]
      await page.route('**/.netlify/identity/**', (route) => route.abort())
      await page.route('**/api/workspace*', async (route) => {
        expect(route.request().method()).not.toBe('POST')
        return route.fulfill({ json: { workspace, role: 'Owner', demo: false } })
      })
      await page.goto(workspaceFixtureUrl('Production/Production Runs'))
      await page.getByText('All runs (classic board)').click()
      const board = page.getByRole('region', { name: 'Production board' })
      if (width === 390) await board.getByRole('group', { name: 'Production stage' }).getByRole('button', { name: /^In Progress/ }).click()
      const card = board.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Orchard hamper assembly', exact: true }) })
      await expect(card.getByText('Over-production')).toBeVisible()
      await expect(card.getByText('Contents 1 of 2 · Packed 0 of 2')).toBeVisible()
      await expect(card.getByRole('button', { name: 'Resolve shortages · 1' })).toBeVisible()
      await expect(card.getByText('Component production')).toBeHidden()
      expect(await card.ariaSnapshot()).toContain('progressbar')
      const captureCard = (name: string) => card.screenshot({ path: testInfo.outputPath(`${name}.png`), animations: 'disabled', style: '.mobile-bottom-nav, .floating-controls { visibility: hidden }' })
      await captureCard('compact')
      await card.getByLabel('Run details: Orchard hamper assembly').press('Enter')
      await expect(card.getByText('Component production')).toBeVisible()
      await expect(card.getByRole('button', { name: `Plan ${loaf.name}` })).toBeVisible()
      await captureCard('expanded')
      await board.getByRole('button', { name: 'List', exact: true }).click()
      await expect(card.getByText('Over-production')).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
    })
    test('shows in-run coverage on the compact card and requires movement confirmation', async ({ page }, testInfo) => {
      await installWorkspaceFixture(page)
      const workspace = breadBaseFixture()
      workspace.ingredients[0].quantity = 10
      const loaf = Object.assign(workspace.products[0], { quantity: 0, stockCostKnown: false, unitsPerPackage: 1 })
      const basket = { id: 'in-run-basket-fixture', name: 'Fixture bread basket', workflow: 'kit', kitComponents: [{ productId: loaf.id, quantity: 1, basis: 'package' }] }
      workspace.products.push(basket)
      const runId = 'in-run-card-fixture'
      const line = defaultBasketCoverage({ id: 'in-run-card-line', name: basket.name, productId: basket.id, quantity: 1, output: 1, definition: productionDefinition(basket, workspace, {}) }, workspace, runId)
      line.checklist = { reviewed: Object.fromEntries(basketChecklist(line, workspace, 'reviewed').map((entry) => [entry.key, { signature: entry.signature, checked: true, quantity: entry.required }])) }
      const run = { id: runId, name: 'Fixture in-run bread baskets', date: '2026-12-05', status: 'scheduled', productionVersion: 2, revision: 4, lines: [line] }
      workspace.batches = [run]
      const requests: string[] = []
      await page.route('**/.netlify/identity/**', (route) => route.abort())
      await page.route('**/api/workspace*', (route) => {
        if (route.request().method() !== 'POST') return route.fulfill({ json: { workspace, role: 'Owner', demo: false } })
        const { action, data } = route.request().postDataJSON()
        requests.push(action)
        if (action === 'productionBasketPreview') return route.fulfill({ json: { basketPreview: {
          token: 'fixture-preview-token', movements: [{ id: 'fixture-flour-move', name: 'Fixture flour', type: 'usage', quantity: -200, amount: -2, unit: 'g', resultingQuantity: -190 }],
        } } })
        expect(action).toBe('productionComplete')
        expect(data.previewToken).toBe('fixture-preview-token')
        workspace.batches = [{ ...run, status: 'completed', revision: 5 }]
        Object.assign(workspace.ingredients[0], { quantity: -190, basketStockDeficit: true })
        return route.fulfill({ json: { workspace, role: 'Owner', demo: false } })
      })
      await page.goto(workspaceFixtureUrl('Production/Production Runs'))
      await page.getByText('All runs (classic board)').click()
      const board = page.getByRole('region', { name: 'Production board' })
      if (width === 390) await board.getByRole('group', { name: 'Production stage' }).getByRole('button', { name: /^Ready to Finalize/ }).click()
      const card = board.getByRole('article').filter({ has: page.getByRole('heading', { name: run.name, exact: true }) })
      await expect(card.getByText('Contents 0 of 1 · 1 to make in run · Packed 0 of 1')).toBeVisible()
      await expect(card.getByRole('button', { name: 'Resolve shortages · 1' })).toBeVisible()
      await card.screenshot({ path: testInfo.outputPath('in-run-compact.png'), animations: 'disabled', style: '.mobile-bottom-nav, .floating-controls { visibility: hidden }' })
      await card.getByRole('button', { name: 'Resolve shortages · 1' }).click()
      await page.getByRole('button', { name: 'Proceed anyway', exact: true }).click()
      const preview = page.getByRole('region', { name: 'Stock movement preview' })
      await expect(preview.getByText('Negative stock', { exact: false })).toBeVisible()
      expect(requests).toEqual(['productionBasketPreview'])
      await preview.getByRole('button', { name: 'Confirm and post stock' }).dblclick()
      expect(requests).toEqual(['productionBasketPreview', 'productionComplete'])
      await expect(page.getByText('Recorded result', { exact: true })).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
      await page.goto(workspaceFixtureUrl('Inventory/Ingredients'))
      await page.getByText('Negative stock to reconcile · 1', { exact: true }).click()
      await expect(page.getByText(/-190 g/).first()).toBeVisible()
    })
  })
}
