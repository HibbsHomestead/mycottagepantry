import { expect, test } from '@playwright/test'
import { demoData } from '../src/lib/demo'
import { recipeCategories } from '../src/lib/recipe-categories'
import {
  installWorkspaceFixture,
  workspaceFixtureUrl,
} from './workspace-fixture'

for (const [width, height] of [
  [1366, 768],
  [1920, 1080],
  [820, 1180],
  [390, 844],
]) {
  test.describe(`${width}x${height}`, () => {
    test.use({
      viewport: { width, height },
      hasTouch: width <= 820,
      deviceScaleFactor: 1,
    })
    test('checks shared list controls, recipe filtering and tab states', async ({
      page,
    }, testInfo) => {
      const screenshot = (name: string) =>
        page.screenshot({
          path: testInfo.outputPath(`${name}.png`),
          animations: 'disabled',
        })
      const workspace = demoData()
      const categories = recipeCategories(workspace)
      const recipe =
        workspace.recipes.find((entry) => !entry.workflow) ||
        workspace.recipes[0]
      workspace.recipes = Array.from({ length: 12 }, (_, index) => ({
        ...recipe,
        id: `catalog-fixture-${index}`,
        name: `${index % 2 ? 'Oat' : 'Lemon'} fixture ${index + 1}`,
        compound: index % 3 === 0,
        recipeCategoryId: categories[index % 2].id,
      }))
      await installWorkspaceFixture(page)
      await page.route('**/api/workspace*', (route) =>
        route.fulfill({ json: { workspace, role: 'Owner', demo: false } }),
      )
      await page.goto(workspaceFixtureUrl('Production/Recipes & Designs'))
      const search = page.getByRole('textbox', { name: 'Search recipes' })
      await expect(search).toBeVisible()
      const searchHeight = (await search.locator('..').boundingBox())!.height
      expect(searchHeight).toBeGreaterThanOrEqual(36)
      expect(searchHeight).toBeLessThanOrEqual(44)
      const [fieldBox, inputBox] = await Promise.all([
        search.locator('..').boundingBox(),
        search.boundingBox(),
      ])
      expect(inputBox!.y).toBeGreaterThanOrEqual(fieldBox!.y)
      expect(inputBox!.y + inputBox!.height).toBeLessThanOrEqual(
        fieldBox!.y + fieldBox!.height,
      )
      if (width >= 1366) {
        const toolbarControls = [
          search.locator('..'),
          page.getByLabel('Filter by recipe category'),
          page.getByRole('button', { name: 'Create recipe', exact: true }),
          page.getByRole('button', { name: 'More recipe actions' }),
        ]
        const tops = await Promise.all(
          toolbarControls.map(
            async (control) => (await control.boundingBox())!.y,
          ),
        )
        expect(
          Math.max(...tops) - Math.min(...tops),
          `Toolbar top edges at ${width}px: ${tops.join(', ')}`,
        ).toBeLessThanOrEqual(2)
      }
      const cards = page.locator('.recipe-card')
      await expect(cards).toHaveCount(12)
      if (width === 1920) {
        const coordinates = await cards.evaluateAll((elements) =>
          elements.map((element) => element.getBoundingClientRect().bottom),
        )
        const visibleRows = new Set(
          coordinates
            .filter((bottom) => bottom <= 1080)
            .map((bottom) => Math.round(bottom)),
        )
        expect(visibleRows.size).toBeGreaterThanOrEqual(2)
      }
      await expect(page.locator('.sidebar .nav-item.active')).toHaveText(
        'Production',
      )
      const tabs = page.getByRole('tablist', { name: 'Recipe type filter' })
      await screenshot('recipe-cards-active')
      const prep = tabs.getByRole('tab', { name: 'Compound & Prep' })
      await prep.hover()
      await screenshot('recipe-tabs-hover')
      await tabs.getByRole('tab', { name: /^All/ }).focus()
      await page.keyboard.press('ArrowRight')
      const regular = tabs.getByRole('tab', { name: 'Recipes', exact: true })
      await expect(regular).toBeFocused()
      await expect(regular).toHaveAttribute('aria-selected', 'true')
      await screenshot('recipe-tabs-focus')
      const font = await regular.evaluate(
        (element) => getComputedStyle(element).fontSize,
      )
      await tabs.getByRole('tab', { name: /^All/ }).click()
      await search.fill('Lemon')
      await expect(cards).toHaveCount(6)
      await screenshot('recipe-search-results')
      await search.fill('No fixture matches')
      await expect(
        page.getByText('No recipes or preps match these filters.'),
      ).toBeVisible()
      await screenshot('recipe-search-empty')
      await search.clear()
      await page
        .getByLabel('Filter by recipe category')
        .selectOption(categories[0].id)
      await expect(cards).toHaveCount(6)
      await screenshot('recipe-category-filter')
      await page.getByRole('button', { name: 'Table', exact: true }).click()
      await expect(
        page.getByRole('region', { name: 'Recipes table' }),
      ).toBeVisible()
      await screenshot('recipe-table')
      const importButton = page.locator('.catalog-toolbar').getByRole('button', { name: 'Import recipe' })
      if (width <= 820) await expect(importButton).toBeVisible()
      else await expect(importButton).toBeHidden()
      await page.getByRole('button', { name: 'More recipe actions' }).click()
      for (const label of [
        'Create compound/prep recipe',
        'Export recipes',
      ])
        await expect(page.getByRole('menuitem', { name: label })).toBeVisible()
      const importMenuItem = page.getByRole('menuitem', { name: 'Import recipe' })
      if (width <= 820) await expect(importMenuItem).toBeHidden()
      else await expect(importMenuItem).toBeVisible()
      await screenshot('recipe-create-menu')

      await page.goto(workspaceFixtureUrl('Inventory/Ingredients'))
      const inventory = page.getByRole('tablist', { name: 'Pantry views' })
      const all = inventory.getByRole('tab', { name: 'All items' })
      await expect(all).toHaveAttribute('aria-selected', 'true')
      expect(
        await all.evaluate((element) => getComputedStyle(element).fontSize),
      ).toBe(font)
      await screenshot('inventory-tabs-active')
      await inventory.getByRole('tab', { name: /^Low stock/ }).hover()
      await screenshot('inventory-tabs-hover')
      await all.focus()
      await page.keyboard.press('ArrowRight')
      const low = inventory.getByRole('tab', { name: /^Low stock/ })
      await expect(low).toBeFocused()
      await expect(low).toHaveAttribute('aria-selected', 'true')
      await screenshot('inventory-tabs-focus')
      for (const [route, label] of [
        ['Products/All Products', 'Search products'],
        ['Events/Month', 'Search events'],
      ]) {
        await page.goto(workspaceFixtureUrl(route))
        const input = page.getByRole('textbox', { name: label })
        await expect(input).toBeVisible()
        expect((await input.locator('..').boundingBox())!.height).toBe(44)
      }
      for (const section of ['Handmade', 'Resale']) {
        await page.goto(workspaceFixtureUrl(section))
        await expect(page.locator('.sidebar .nav-item.active')).toHaveText(section)
      }
    })
  })
}
