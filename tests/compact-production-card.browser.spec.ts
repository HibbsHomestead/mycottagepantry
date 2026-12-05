import { expect, test } from '@playwright/test'
import { productionDefinition } from '../src/lib/production'
import { breadBaseFixture } from '../src/test/fixtures/bread-base'
import { installWorkspaceFixture, workspaceFixtureUrl } from './workspace-fixture'

for (const [width, height] of [[1366, 768], [1920, 1080], [820, 1180], [390, 844]]) {
  test.describe(`${width} × ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: width <= 820 })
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
      const board = page.getByRole('region', { name: 'Production board' })
      if (width === 390) await board.getByRole('group', { name: 'Production stage' }).getByRole('button', { name: /^In Progress/ }).click()
      const card = board.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Orchard hamper assembly', exact: true }) })
      await expect(card.getByText('Over-production')).toBeVisible()
      await expect(card.getByText('Contents 1 of 2 · Packed 0 of 2')).toBeVisible()
      await expect(card.getByText(`Blocked: ${loaf.name} short 1 package`)).toBeVisible()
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
  })
}
