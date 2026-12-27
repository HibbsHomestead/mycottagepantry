import { test, expect } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import sharp from 'sharp'
import { demoData } from '../src/lib/demo'
import { systemLabelTemplates } from '../src/lib/label-studio'
import { installMarketingPhotos, prepareMarketingWorkspace } from './marketing-photo-fixture'
import { installWorkspaceFixture, workspaceFixtureUrl } from './workspace-fixture'

test('capture the current marketing screenshots from a synthetic oven', async ({ browser }) => {
  test.setTimeout(120_000)
  const directory = process.env.MARKETING_CAPTURE_DIR ?? '/tmp/cottage-marketing'
  mkdirSync(directory, { recursive: true })
  const workspace = demoData()
  prepareMarketingWorkspace(workspace)
  workspace.label_templates = [{
    ...structuredClone(systemLabelTemplates[0]),
    id: 'sample-loaf-label',
    name: 'Bread label',
    isSystem: false,
    revision: 1,
  }]
  const context = await browser.newContext({ viewport: { width: 1440, height: 960 }, deviceScaleFactor: 2 })
  try {
    const page = await context.newPage()
    await page.route('**/*', (route) => route.abort())
    await installWorkspaceFixture(page)
    await page.route('http://localhost:8889/api/**', (route) => route.fulfill({ json: {} }))
    await page.route('**/api/workspace*', (route) => {
      expect(route.request().method()).toBe('GET')
      return route.fulfill({ json: { workspace, role: 'Owner', demo: true } })
    })
    await installMarketingPhotos(page, workspace)

    async function open(section: string) {
      await page.goto(workspaceFixtureUrl(section))
      await expect(page.locator('.app-shell')).toBeVisible()
      await expect(page.getByText('Sample Bakery', { exact: true }).first()).toBeVisible()
    }
    async function save(name: string) {
      await page.evaluate(async () => {
        await document.fonts.ready
        await Promise.all(Array.from(document.images).filter((image) => image.complete && image.naturalWidth).map((image) => image.decode()))
      })
      await sharp(await page.screenshot({ animations: 'disabled' }))
        .webp({ quality: 88 }).toFile(`${directory}/oven-current-${name}.webp`)
    }
    for (const section of ['Dashboard', 'Production', 'Inventory', 'Recipes', 'Products', 'Finance']) {
      await open(section)
      if (section === 'Production') await expect(page.locator('.kanban-card')).toHaveCount(3)
      await save(section.toLowerCase())
    }
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 960 })
      for (const [name, section] of [
        ['costing', 'Recipes'], ['pantry', 'Inventory'], ['recipes', 'Recipes'],
        ['production', 'Production'], ['labels', 'Labels'], ['finances', 'Finance'],
      ]) {
        await open(section)
        if (name === 'costing') {
          await page.locator('.recipe-card').filter({ hasText: 'Homestyle White Bread' }).click()
          await page.getByRole('dialog').getByText('Cost breakdown', { exact: true }).click()
        }
        if (name === 'labels') {
          await page.getByRole('button', { name: 'Edit Bread label', exact: true }).click()
          await expect(page.locator('.studio-editor')).toBeVisible()
        }
        await save(`features-${name}${width === 390 ? '-mobile' : ''}`)
      }
    }
  } finally {
    await context.close()
  }
})
