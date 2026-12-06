import { test, expect } from '@playwright/test'
import { demoData } from '../src/lib/demo'
import { ovenToday } from '../src/lib/oven-dates'
import { installWorkspaceFixture, workspaceFixtureUrl } from './workspace-fixture'

test.setTimeout(90_000)

for (const [width, height] of [[1366, 768], [1920, 1080], [820, 1180], [768, 1024], [390, 844]]) {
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
      await page.evaluate(() => document.fonts.ready.then(() => undefined))
      const tiles = shortcuts.getByRole('button')
      await expect(tiles).toHaveText(['New', 'Inventory', 'Recipes', 'Products', 'Production', 'Sales', 'Events', 'Purchasing', 'Labels', 'Finance', 'Settings'])
      const newTile = shortcuts.getByRole('button', { name: 'New', exact: true })
      await expect(newTile).toHaveCSS('border-top-style', 'dashed')
      const layout = await shortcuts.evaluate((nav) => {
        const bounds = (element: Element) => element.getBoundingClientRect().toJSON()
        return {
          nav: bounds(nav),
          cards: bounds(nav.nextElementSibling!),
          tiles: Array.from(nav.querySelectorAll('button'), bounds),
        }
      })
      expect(layout.nav.width).toBeLessThanOrEqual(1100)
      if (width === 1920) expect(layout.nav.width).toBe(1100)
      expect(layout.nav.left).toBe(layout.cards.left)
      expect(layout.nav.right).toBe(layout.cards.right)
      if (width === 390) {
        expect(layout.tiles[0].height).toBeGreaterThanOrEqual(62)
        expect(layout.tiles[0].height).toBeLessThanOrEqual(72)
        expect(layout.tiles.every((tile) => tile.height === layout.tiles[0].height)).toBe(true)
        expect(layout.tiles[0].width).toBeCloseTo((layout.nav.width - 16) / 3, 1)
        expect(layout.tiles[10].right).toBe(layout.nav.right)
        expect(layout.tiles[10].width).toBeCloseTo(layout.tiles[0].width * 2 + 8, 1)
      } else {
        expect(layout.tiles.map((tile) => tile.height)).toEqual(Array(11).fill(68))
        expect(layout.tiles.every((tile) => tile.width === 128)).toBe(true)
        expect(layout.tiles[1].left - layout.tiles[0].right).toBe(12)
        expect(layout.tiles[10].top).toBeGreaterThan(layout.tiles[0].top)
        expect(layout.tiles.find((tile) => tile.top > layout.tiles[0].top)?.left).toBe(layout.nav.left)
      }
      expect(await page.evaluate(() => window.visualViewport?.scale)).toBe(1)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
      await page.screenshot({ path: testInfo.outputPath('populated.png'), fullPage: true, animations: 'disabled' })
      await newTile.press('Enter')
      const dialog = page.getByRole('dialog', { name: 'Quick Add' })
      await expect(dialog.getByRole('button', { name: 'New event' })).toBeVisible()
      await expect(dialog.getByRole('button', { name: 'Create label' })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(newTile).toBeFocused()
      const assistant = page.getByRole('button', { name: 'Open assistant' })
      await expect(assistant).toBeVisible()
      if (width === 390) {
        const bottomNav = page.getByRole('navigation', { name: 'Mobile navigation' })
        await expect(bottomNav.getByRole('button', { name: 'Help', exact: true })).toBeVisible()
        const dock = (await assistant.boundingBox())!
        expect(dock.width).toBe(44)
        expect((await bottomNav.boundingBox())!.y - (dock.y + dock.height)).toBeGreaterThanOrEqual(12)
        const content = await page.locator('.dashboard-queue :is(h2, p, li, .dashboard-queue-link)').evaluateAll((elements) => elements.map((element) => {
          const range = document.createRange()
          range.selectNodeContents(element)
          return range.getBoundingClientRect().right
        }))
        expect(Math.max(...content)).toBeLessThan(dock.x)
      } else await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Help' })).toBeVisible()
      empty = true
      await page.reload()
      await expect(page.getByText('No events or orders are due in this window.')).toBeVisible()
      const emptyBox = page.locator('.dashboard-queue-empty').first()
      await expect(emptyBox).toHaveCSS('padding-top', '6px')
      await expect(emptyBox).toHaveCSS('padding-bottom', '6px')
      await expect(emptyBox.getByRole('button')).toHaveCSS('margin-bottom', '0px')
      await page.screenshot({ path: testInfo.outputPath('empty.png'), fullPage: true, animations: 'disabled' })
      await page.getByRole('button', { name: 'Add an event' }).click()
      await expect(page.getByRole('dialog', { name: 'New event' })).toBeVisible()
    })
  })
}
