import { expect, test } from '@playwright/test'
import { demoData } from '../src/lib/demo'
import { blankLabel, newElement } from '../src/lib/label-studio'
import {
  installWorkspaceFixture,
  workspaceFixtureUrl,
} from './workspace-fixture'

for (const width of [390, 768]) {
  test(`completed labels are view-only at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 })
    const workspace = demoData()
    const product = workspace.products[0]
    const label = {
      ...blankLabel(),
      id: 'compact-view-fixture',
      name: 'Finished fixture label',
      workflowVersion: 1 as const,
      recordKind: 'label' as const,
      source: { kind: 'product' as const, id: product.id },
      revision: 1,
      width: 216,
      height: 288,
      elements: [newElement('text', '', 'product.name')],
    }
    product.labelDesignId = label.id
    workspace.label_templates = [label]
    const requests: string[] = []
    await installWorkspaceFixture(page)
    await page.route('**/api/workspace*', async (route) => {
      if (route.request().method() === 'POST')
        requests.push(route.request().postDataJSON().action)
      await route.fulfill({ json: { workspace, role: 'Owner', demo: false } })
    })
    const printControls = /print|download (pdf|png)|export (pdf|png)/i
    await page.goto(workspaceFixtureUrl('Inventory/Ingredients'))
    const card = page.getByRole('article', {
      name: workspace.ingredients[0].name,
      exact: true,
    })
    await expect(
      card.getByRole('button', { name: 'Receive stock' }),
    ).toBeVisible()
    await expect(card.getByRole('button', { name: printControls })).toHaveCount(
      0,
    )
    await expect(
      page.getByRole('button', {
        name: /print shelf\/bin labels|location labels/i,
      }),
    ).toHaveCount(0)
    await card.getByRole('button', { name: /^View details for/ }).click()
    await expect(
      page.getByRole('dialog').getByRole('button', { name: printControls }),
    ).toHaveCount(0)
    await page.goto(workspaceFixtureUrl('Products/Food'))
    await page
      .getByRole('article', { name: product.name, exact: true })
      .getByRole('button', { name: product.name, exact: true })
      .click()
    await page
      .getByRole('dialog', { name: product.name, exact: true })
      .getByRole('button', { name: 'Preview Label', exact: true })
      .click()
    const preview = page.getByRole('dialog', {
      name: `Preview Label · ${product.name}`,
      exact: true,
    })
    await expect(
      preview.getByAltText(`Populated label for ${product.name}`),
    ).toBeVisible()
    await expect(
      preview.getByRole('button', { name: printControls }),
    ).toHaveCount(0)
    await expect(
      preview.getByRole('button', { name: /edit label|create label/i }),
    ).toHaveCount(0)
    await page.goto(workspaceFixtureUrl('Labels/Labels'))
    await page
      .getByRole('button', { name: `View label ${label.name}`, exact: true })
      .click()
    const libraryPreview = page.getByRole('region', {
      name: 'Label preview',
      exact: true,
    })
    await expect(
      libraryPreview.getByRole('heading', { name: label.name }),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: printControls })).toHaveCount(
      0,
    )
    await page.screenshot({ path: testInfo.outputPath(`label-preview-${width}.png`) })
    expect(requests).toEqual([])
  })
}
