import { expect, test } from '@playwright/test'
import { breadBaseFixture } from '../src/test/fixtures/bread-base'
import { installWorkspaceFixture, workspaceFixtureUrl } from './workspace-fixture'

// Synthetic records only; POSTs are answered in the browser and never reach a database.
for (const [name, width, height] of [['iPad portrait', 820, 1180], ['iPad landscape', 1180, 820], ['desktop', 1920, 1080]] as const) {
  test(`production run board · ${name}`, async ({ page }, testInfo) => {
    test.setTimeout(180_000)
    await page.setViewportSize({ width, height })
    await installWorkspaceFixture(page)
    const workspace = breadBaseFixture()
    const loaf = workspace.products.find((p) => p.id === 'spinach-loaf')!
    workspace.ingredients[0].quantity = 50
    const run = { id: 'kanban-fixture-run', name: loaf.name, date: '2026-12-15', status: 'draft', productionVersion: 2, revision: 1, updatedAt: '2026-12-15T10:00:00Z', lines: [{ id: 'kanban-line', name: loaf.name, productId: loaf.id, quantity: 4, output: '', waste: 0, mapping: { quantity: 1, unit: 'loaves', verified: true }, usage: {}, materialWaste: {}, boardStage: 'planned' }] }
    workspace.batches = [run]
    const posts: string[] = []
    await page.route('**/api/demo?session=1', (route) => route.fulfill({ json: { active: false } }))
    await page.route('**/.netlify/identity/**', (route) => route.abort())
    await page.route('**/api/workspace*', async (route) => {
      if (route.request().method() === 'POST') {
        const body = route.request().postDataJSON()
        posts.push(body.action)
        if (body.action === 'productionSave') Object.assign(run, { lines: body.data.lines, status: body.data.status, revision: run.revision + 1 })
      }
      return route.fulfill({ json: { workspace, role: 'Owner', demo: false } })
    })
    await page.goto(workspaceFixtureUrl('Production/Production Runs'))
    const board = page.getByRole('region', { name: 'Production run board' })
    await expect(board.getByRole('region', { name: 'Planned' }).getByText(loaf.name)).toBeVisible({ timeout: 90_000 })
    await expect(board.getByText('Short 1')).toBeVisible()
    await board.getByRole('button', { name: 'Make grocery list' }).click()
    await expect(board.getByRole('region', { name: 'Ingredients' }).getByRole('cell', { name: workspace.ingredients[0].name })).toBeVisible()
    await expect(board.getByRole('button', { name: 'Add to shopping list' }).first()).toBeVisible()
    await page.screenshot({ path: testInfo.outputPath('ingredients.png'), fullPage: false })
    await board.getByRole('button', { name: 'Move to Made' }).click()
    const madeBox = board.getByRole('region', { name: 'Made' }).getByRole('spinbutton', { name: /^Made/ })
    await expect(madeBox).toHaveValue('4')
    await board.getByRole('button', { name: 'Save run' }).click()
    const dialog = page.getByRole('dialog', { name: 'Save run' })
    await expect(dialog.getByText('Products made')).toBeVisible()
    await expect(dialog.getByText("Stock can't go below zero")).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Confirm and save run' })).toBeDisabled()
    await page.screenshot({ path: testInfo.outputPath('save-preview.png') })
    expect(posts.every((action) => action === 'productionSave')).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
    await page.unrouteAll({ behavior: 'ignoreErrors' })
  })
}
