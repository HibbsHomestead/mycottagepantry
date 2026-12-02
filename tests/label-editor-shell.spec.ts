import { expect, test, type Page } from '@playwright/test'
import { demoData } from '../src/lib/demo'
import {
  blankLabel,
  newElement,
  type LabelDocument,
} from '../src/lib/label-studio'
import {
  installWorkspaceFixture,
  workspaceFixtureUrl,
} from './workspace-fixture'

async function fixture(page: Page) {
  const workspace = demoData()
  const product = workspace.products[0]
  const title = {
    ...newElement('text', 'Orchard Oat Cookies'),
    id: 'fixture-title',
    x: 18,
    y: 30,
    width: 250,
    font: 'Lora',
    fontSize: 24,
  }
  const legal = {
    ...newElement('text', 'Fold-over example · test artwork only'),
    x: 270,
    y: 158,
    width: 248,
    rotation: 180,
    fontSize: 11,
  }
  const sample: LabelDocument = {
    ...blankLabel(),
    id: 'editor-shell-fixture',
    name: 'Orchard label · fixture',
    workflowVersion: 1,
    recordKind: 'label',
    renderVersion: 2,
    revision: 1,
    savedAt: '2026-12-01T16:49:00Z',
    width: 288,
    height: 180,
    format: 'front-back',
    source: { kind: 'product', id: product.id },
    productId: product.id,
    manualTextReviewedFor: `product:${product.id}:`,
    brandId: 'editor-fixture-brand',
    elements: [title, legal],
    back: {
      width: 288,
      height: 180,
      labelType: 'Product',
      round: false,
      background: '#ffffff',
      elements: [newElement('text', '', 'recipe.ingredients')],
    },
  }
  workspace.label_templates = [sample]
  workspace.label_recovery_drafts = []
  workspace.brand_kits = [
    {
      id: 'editor-fixture-brand',
      name: 'Orchard fixtures',
      colors: ['#535a38', '#fff9e8', '#b7634e'],
      headingFont: 'Lora',
      bodyFont: 'DM Sans',
    },
  ]
  const writes: string[] = []
  await page.route('**/api/demo*', (route) =>
    route.fulfill({ json: { demo: false } }),
  )
  await page.route('**/api/workspace*', async (route) => {
    if (route.request().method() === 'POST') {
      const { action, data } = route.request().postDataJSON()
      writes.push(action)
      if (action === 'labelDraft') {
        workspace.label_recovery_drafts = [
          {
            ...data,
            savedAt: new Date().toISOString(),
            name: data.document.name,
          },
        ]
      } else if (action === 'labelSave') {
        const previous = workspace.label_templates.find(
          (entry) => entry.id === data.document.id,
        )
        const saved = {
          ...data.document,
          revision: (previous?.revision || 0) + 1,
          savedAt: new Date().toISOString(),
          lastSaveOperationId: data.operationId,
        }
        workspace.label_templates = [
          ...workspace.label_templates.filter((entry) => entry.id !== saved.id),
          saved,
        ]
      } else throw Error(`Unexpected fixture mutation: ${action}`)
    }
    await route.fulfill({ json: { workspace, role: 'Owner', demo: false } })
  })
  await installWorkspaceFixture(page)
  await page.goto(workspaceFixtureUrl('Labels'))
  return { sample, title, legal, product, workspace, writes }
}

for (const [width, height] of [
  [1366, 768],
  [1920, 1080],
  [820, 1180],
  [390, 844],
]) {
  test.describe(`${width} × ${height} at browser 100%`, () => {
    test.use({
      viewport: { width, height },
      hasTouch: width < 1000,
      deviceScaleFactor: 1,
    })
    test('keeps the editor, whole label and side strip in the viewport', async ({
      page,
    }, info) => {
      const { sample, title, writes } = await fixture(page)
      await page.getByRole('button', { name: `Edit ${sample.name}` }).click()
      const editor = page.locator('.studio-editing')
      const stage = editor.locator('.studio-scroll-stage')
      const paper = stage.locator('.studio-paper')
      const photos = async (name: string) => {
        await page.evaluate(() => document.fonts.ready.then(() => undefined))
        await page.screenshot({
          path: info.outputPath(`${name}.png`),
          animations: 'disabled',
        })
      }
      await expect(
        editor.getByRole('button', { name: 'Fit', exact: true }),
      ).toHaveAttribute('aria-pressed', 'true')
      await expect(
        editor.getByRole('button', { name: 'Save', exact: true }),
      ).toHaveCount(1)
      await expect(
        editor.getByRole('button', { name: 'Cancel', exact: true }),
      ).toHaveCount(1)
      await expect(
        page.getByRole('navigation', { name: 'Labels sections' }),
      ).toHaveCount(0)
      await expect(
        editor.getByRole('group', { name: 'Label side' }),
      ).toBeInViewport({ ratio: 1 })
      await expect(paper).toBeInViewport({ ratio: 1 })
      expect(
        await page.evaluate(() => ({
          height: document.scrollingElement?.scrollHeight,
          width: document.scrollingElement?.scrollWidth,
          scale: window.visualViewport?.scale,
        })),
      ).toEqual({ height, width, scale: 1 })
      expect(
        await stage.evaluate((node) => node.scrollWidth - node.clientWidth),
      ).toBeLessThanOrEqual(1)
      expect(
        await stage.evaluate((node) => node.scrollHeight - node.clientHeight),
      ).toBeLessThanOrEqual(1)
      await photos('editor-and-side-strip')
      const tools = editor.getByRole('navigation', { name: 'Editor tools' })
      await tools.getByRole('button', { name: 'Layers', exact: true }).click()
      await photos('layers')
      await editor
        .getByRole('button', { name: title.text, exact: true })
        .click()
      await editor.getByRole('button', { name: 'Close tool panel' }).click()
      await expect(
        editor.getByRole('group', { name: 'Text formatting' }),
      ).toBeVisible()
      const toolbar = (await editor
        .locator('.studio-selection-popover')
        .boundingBox())!
      const selected = (await stage
        .locator(`[data-element="${title.id}"]:not([data-editor-only])`)
        .boundingBox())!
      expect(toolbar.y + toolbar.height).toBeLessThan(selected.y)
      await photos('text-toolbar')
      await editor.getByRole('button', { name: 'Change label source' }).click()
      await expect(
        editor.getByRole('combobox', { name: 'Label format' }),
      ).toHaveValue('front-back')
      await photos('setup')
      await tools.getByRole('button', { name: 'Brand Kit' }).click()
      await expect(
        editor.getByText('Heading: Lora · Body: DM Sans'),
      ).toBeVisible()
      await photos('brand-kit')
      expect(writes).toEqual([])
    })
  })
}

test('guards exit and preserves the saved design, draft checkpoint and side edits', async ({
  page,
}) => {
  const { sample, legal, workspace, writes } = await fixture(page)
  await page.getByRole('button', { name: `Edit ${sample.name}` }).click()
  const editor = page.locator('.studio-editing')
  const name = editor.getByRole('textbox', { name: 'Label name' })
  await name.fill('Orchard draft')
  await editor.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(name).toHaveValue(sample.name)
  await editor.getByRole('button', { name: 'Redo', exact: true }).click()
  await expect(name).toHaveValue('Orchard draft')
  await expect.poll(() => writes.includes('labelDraft')).toBe(true)
  await editor
    .getByRole('button', { name: 'Dismiss recovery notification' })
    .click()
  await expect(editor.getByText(/Recovery checkpoint preserved/)).toHaveCount(0)
  page.once('dialog', (dialog) => dialog.dismiss())
  await editor.getByRole('button', { name: 'Back to labels' }).click()
  await expect(name).toHaveValue('Orchard draft')
  await editor.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(editor.locator('.studio-save-state')).toHaveText(/^Saved /)
  expect(workspace.label_templates[0].elements).toEqual(sample.elements)
  expect(workspace.label_templates[0].elements[1].rotation).toBe(legal.rotation)
  await page.reload()
  await page.getByRole('button', { name: 'Edit Orchard draft' }).click()
  await expect(name).toHaveValue('Orchard draft')
  await editor.getByRole('button', { name: 'Duplicate design' }).click()
  await expect(name).toHaveValue(/copy/i)
  await editor.getByRole('button', { name: 'Swap Front and Back' }).click()
  await expect(
    editor.getByRole('button', { name: 'Back', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')
  await editor.getByRole('button', { name: 'Undo', exact: true }).click()
  await editor.getByRole('button', { name: 'Front', exact: true }).click()
  await expect(
    editor.locator('.studio-paper [data-element="fixture-title"]'),
  ).toHaveCount(1)
  expect(workspace.label_templates).toHaveLength(1)

  page.once('dialog', (dialog) => dialog.accept())
  await editor.getByRole('button', { name: 'Cancel', exact: true }).click()
  await page.getByRole('button', { name: 'Create label', exact: true }).click()
  await expect(name).toHaveValue('Untitled label')
  await name.fill('New two-side fixture')
  await editor.getByRole('button', { name: 'Change label source' }).click()
  await editor
    .getByRole('combobox', { name: 'Product', exact: true })
    .selectOption(workspace.products[0].id)
  await editor.getByRole('button', { name: 'Elements', exact: true }).click()
  await editor.getByRole('button', { name: 'Static text', exact: true }).click()
  await editor.getByText('Add Back', { exact: true }).click()
  await editor.getByRole('button', { name: 'Duplicate Front as Back' }).click()
  await expect(
    editor.getByRole('button', { name: 'Back', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')
  await editor.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(editor.locator('.studio-save-state')).toHaveText(/^Saved /)
  const created = workspace.label_templates.find(
    (entry) => entry.name === 'New two-side fixture',
  )!
  expect(created.format).toBe('front-back')
  expect(created.elements[0].text).toBe(created.back.elements[0].text)
  expect(created.elements[0].id).not.toBe(created.back.elements[0].id)
})

test('supports keyboard tool navigation, a contextual menu, wheel zoom and Space-drag without modifying the label', async ({
  page,
}) => {
  const { sample, title, writes } = await fixture(page)
  await page.getByRole('button', { name: `Edit ${sample.name}` }).click()
  const editor = page.locator('.studio-editing')
  const tools = editor.getByRole('navigation', { name: 'Editor tools' })
  const layers = tools.getByRole('button', { name: 'Layers' })
  await layers.focus()
  await page.keyboard.press('Enter')
  await expect(layers).toHaveAttribute('aria-pressed', 'true')
  await editor
    .getByRole('button', { name: title.text, exact: true })
    .press('Enter')
  await editor.getByRole('button', { name: 'Close tool panel' }).press('Enter')
  await expect(layers).toBeFocused()

  const canvas = editor.getByRole('region', { name: /Label canvas/ })
  await canvas.press('Shift+F10')
  await expect(
    page.getByRole('menuitem', { name: 'Duplicate element' }),
  ).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(canvas).toBeFocused()
  await canvas
    .locator(`[data-element="${title.id}"]`)
    .first()
    .click({ button: 'right' })
  await expect(
    page.getByRole('menuitem', { name: 'Position, align & layer order' }),
  ).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(canvas).toBeFocused()

  const bounds = (await canvas.boundingBox())!
  await page.mouse.move(
    bounds.x + bounds.width / 2,
    bounds.y + bounds.height / 2,
  )
  await page.mouse.wheel(0, -760)
  const fitButton = editor.getByRole('button', { name: 'Fit', exact: true })
  await expect(fitButton).toHaveAttribute('aria-pressed', 'false')
  const beforePan = await canvas.evaluate((node) => node.scrollLeft)
  await page.keyboard.down('Space')
  await expect(canvas).toHaveAttribute('data-pan-ready', 'true')
  await page.mouse.down()
  await page.mouse.move(
    bounds.x + bounds.width / 2 - 80,
    bounds.y + bounds.height / 2,
  )
  await page.mouse.up()
  await page.keyboard.up('Space')
  await expect
    .poll(() => canvas.evaluate((node) => node.scrollLeft))
    .toBeGreaterThan(beforePan)
  await fitButton.press('Enter')
  await expect(fitButton).toHaveAttribute('aria-pressed', 'true')
  expect(writes).toEqual([])
})

test.describe('touch canvas gestures', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })
  test('pinches the canvas without creating a draft edit', async ({ page }) => {
    const { sample, writes } = await fixture(page)
    await page.getByRole('button', { name: `Edit ${sample.name}` }).tap()
    const editor = page.locator('.studio-editing')
    const paper = (await editor.locator('.studio-paper').boundingBox())!
    const centerX = paper.x + paper.width / 2
    const centerY = paper.y + paper.height / 2
    const cdp = await page.context().newCDPSession(page)
    const touchPoints = (distance: number) => [
      { x: centerX - distance, y: centerY, id: 1 },
      { x: centerX + distance, y: centerY, id: 2 },
    ]
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: touchPoints(30),
    })
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: touchPoints(70),
    })
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    })
    await expect(
      editor.getByRole('button', { name: 'Fit', exact: true }),
    ).toHaveAttribute('aria-pressed', 'false')
    await expect(editor.locator('.studio-save-state')).toHaveText(/^Saved /)
    expect(writes).toEqual([])
  })
})
