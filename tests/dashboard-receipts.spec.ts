import { test, expect } from '@playwright/test'
import { demoData } from '../src/lib/demo'
import { ovenToday } from '../src/lib/oven-dates'
import { installWorkspaceFixture, workspaceFixtureUrl } from './workspace-fixture'

test.setTimeout(90_000)

for (const [width, height] of [[1366, 768], [1920, 1080], [820, 1180], [390, 844]]) {
  test.describe(`${width} × ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: width <= 820 })
    test('shows populated and empty Dashboard queues at native zoom', async ({ page }, testInfo) => {
      await installWorkspaceFixture(page)
      await page.route('**/.netlify/identity/**', (route) => route.abort())
      const workspace = demoData()
      workspace.settings[0].name = 'Dashboard fixture bakery'
      const date = ovenToday(workspace.settings[0])
      workspace.events = [{ id: 'pickup', name: 'Saturday bakery pickup', status: 'Scheduled', startDate: date }]
      workspace.batches = [{ id: 'bread-run', name: 'Prep the weekend loaves', status: 'draft', date }]
      workspace.sales = [{ id: 'sale', name: 'Farmstand sale', amount: 18.5, date }]
      let empty = false
      const emptyWorkspace = Object.fromEntries(Object.entries(workspace).map(([key, records]) => [key, key === 'settings' ? records : []]))
      await page.route('**/api/workspace*', async (route) => {
        expect(route.request().method()).not.toBe('POST')
        return route.fulfill({ json: { workspace: empty ? emptyWorkspace : workspace, role: 'Owner', demo: false } })
      })
      await page.goto(workspaceFixtureUrl())
      const shortcuts = page.getByRole('navigation', { name: 'Dashboard quick actions' })
      await expect(page.getByRole('heading', { name: 'Dashboard', exact: true })).toBeVisible({ timeout: 20_000 })
      await expect(page.getByText(/Dashboard fixture bakery ·/)).toBeVisible()
      await expect(page.getByText('Saturday bakery pickup')).toBeVisible()
      await expect(page.getByText('Farmstand sale')).toBeVisible()
      expect(await shortcuts.ariaSnapshot()).toContain('button "New"')
      expect(await shortcuts.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(width === 390 ? 3 : 4)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
      await page.screenshot({ path: testInfo.outputPath('populated.png'), fullPage: true, animations: 'disabled' })
      await shortcuts.getByRole('button', { name: 'New', exact: true }).press('Enter')
      const dialog = page.getByRole('dialog', { name: 'Quick Add' })
      await expect(dialog.getByRole('button', { name: 'New event' })).toBeVisible()
      await expect(dialog.getByRole('button', { name: 'Create label' })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(shortcuts.getByRole('button', { name: 'New', exact: true })).toBeFocused()
      await expect(page.getByRole('button', { name: 'Open assistant' })).toBeVisible()
      if (width === 390) await expect(page.getByRole('navigation', { name: 'Mobile navigation' }).getByRole('button', { name: 'Help', exact: true })).toBeVisible()
      else await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Help' })).toBeVisible()
      empty = true
      await page.reload()
      await expect(page.getByText('No events or orders are due in this window.')).toBeVisible()
      await page.screenshot({ path: testInfo.outputPath('empty.png'), fullPage: true, animations: 'disabled' })
      await page.getByRole('button', { name: 'Add an event' }).click()
      await expect(page.getByRole('dialog', { name: 'New event' })).toBeVisible()
    })
  })
}
