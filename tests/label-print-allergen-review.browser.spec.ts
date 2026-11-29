import { createCanvas, DOMMatrix, ImageData, Path2D } from '@napi-rs/canvas'
import { expect, test } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import { PDFDocument } from 'pdf-lib'
import { handleAssortmentLabel } from '../netlify/lib/assortment-label-handler'
import { exportSvgLabelPdf } from '../netlify/lib/label-svg-output'
import type { Item } from '../src/lib/domain'
import { validateAllergenSelection } from '../src/lib/label-ingredient-review'
import { validateLabelRunContent } from '../src/lib/label-sets'
import {
  blankLabel,
  newElement,
  resolveLabelData,
  type LabelDocument,
} from '../src/lib/label-studio'
import {
  assertSavedLabelOutput,
  validateSavedLabelContext,
} from '../src/lib/saved-labels'
import { mixedPackFixture } from '../src/test/fixtures/mixed-pack'
import {
  installWorkspaceFixture,
  workspaceFixtureUrl,
} from './workspace-fixture'

type CapturedPrint = {
  text: string
  html: string
  labelCount: number
  size: string
}

for (const viewport of [
  { width: 1366, height: 768 },
  { width: 390, height: 844 },
]) {
  test(`prints on one screen with preferences, expanded mixes and chosen allergens at ${viewport.width}px`, async ({
    page,
    context,
  }, testInfo) => {
    const { workspace, outputs, pack } = mixedPackFixture()
    Object.assign(workspace.settings[0], {
      owner: 'Fixture owner',
      labelEditorScope: 'fixture-print',
      currentPrinterProfiles: [
        {
          id: 'fixture-stock-profile',
          name: 'Fixture stock · 4 × 2.5 in',
          method: 'browser',
          width: 4,
          height: 2.5,
          unit: 'in',
          rotation: 0,
          orientation: 'portrait',
          offsetX: 0,
          offsetY: 0,
          options: { colorType: 'color' },
        },
      ],
    })
    const food = (id: string, name: string, subingredients?: string): Item => ({
      id,
      name,
      unit: 'g',
      reviewed: true,
      subingredients,
    })
    const cookieMix = food(
      'fixture-cookie-mix',
      'Peanut Butter Cookie Mix',
      'Peanuts, wheat flour, leavening (baking soda, starch (corn, potato)); contains 2% or less of: salt, soy lecithin',
    )
    const onionMix = food(
      'fixture-onion-mix',
      'French Onion Mix',
      'Dried onions, seasoning (garlic, spices), wheat flour',
    )
    const flour = food('fixture-flour', 'Wheat flour')
    const provolone = food(
      'fixture-provolone',
      'Provolone',
      'Milk, cultures, salt',
    )
    const sugar = food('fixture-sugar', 'Sugar')
    workspace.ingredients.push(cookieMix, onionMix, flour, provolone, sugar)
    const product = (
      id: string,
      name: string,
      lines: [Item, number][],
    ): Item => {
      const recipeId = `${id}-recipe`
      workspace.recipes.push({
        id: recipeId,
        name,
        yield: 12,
        lines: lines.map(([ingredient, quantity]) => ({
          ingredientId: ingredient.id,
          quantity,
          unit: 'g',
        })),
      })
      return { id, name, workflow: 'food', recipeId }
    }
    const cookie = product('fixture-cookie', 'Peanut Butter Cookie', [
      [flour, 30],
      [cookieMix, 100],
    ])
    const bread = product('fixture-bread', 'French Onion & Provolone Bread', [
      [flour, 320],
      [onionMix, 30],
      [provolone, 100],
    ])
    const empty = product('fixture-empty', 'Sugar Cookie', [[sugar, 100]])
    empty.allergenSelection = { checked: [], advisory: '' }
    workspace.products.push(cookie, bread, empty)
    const label: LabelDocument = {
      ...blankLabel(),
      id: 'fixture-design',
      name: 'Everyday food label',
      width: 288,
      height: 180,
      workflowVersion: 1,
      recordKind: 'label',
      source: { kind: 'product', id: cookie.id },
      productId: cookie.id,
      revision: 1,
      elements: [
        {
          ...newElement('text', '', 'product.name'),
          x: 14,
          y: 18,
          width: 260,
          fontSize: 15,
          bold: true,
        },
        {
          ...newElement('text', '', 'recipe.ingredients'),
          x: 14,
          y: 53,
          width: 260,
          fontSize: 10,
        },
        {
          ...newElement('text', '', 'recipe.allergens'),
          x: 14,
          y: 114,
          width: 260,
          fontSize: 10,
        },
        {
          ...newElement('text', '', 'recipe.allergenAdvisory'),
          x: 14,
          y: 136,
          width: 260,
          fontSize: 9,
        },
        {
          ...newElement('text', 'Fixture bakery'),
          x: 14,
          y: 155,
          width: 260,
          fontSize: 9,
        },
      ],
    }
    const stock = {
      ...blankLabel(),
      id: 'fixture-pack-stock',
      name: 'Roomy fixture stock',
      width: 360,
      height: 360,
    }
    pack.mixedLabelTemplateId = stock.id
    workspace.label_templates = [label, stock]
    const originalStock = structuredClone(stock)
    const events: string[] = []
    let originalPrint: Item | undefined

    await page.setViewportSize(viewport)
    await installWorkspaceFixture(page)
    await page.route('**/api/workspace*', async (route) => {
      const request = route.request()
      if (request.method() === 'POST') {
        if (new URL(request.url()).searchParams.has('labelPdf')) {
          const payload = request.postDataJSON()
          const current = workspace.label_templates.find(
            (template) => template.id === payload.templateId,
          ) as LabelDocument
          assertSavedLabelOutput(current, payload.source, payload.brandId)
          const snapshot = resolveLabelData(
            workspace,
            payload.source,
            undefined,
            current.ingredientMerge,
          )
          const profile = workspace.settings[0].currentPrinterProfiles.find(
            (entry: Item) => entry.id === payload.mediaProfileId,
          )
          const pdf = await exportSvgLabelPdf(
            Array.from({ length: payload.copies }, () => current),
            snapshot,
            [],
            payload.layout,
            {
              fonts: [],
              font: async (key) =>
                new Uint8Array(await readFile(`public/label-fonts/${key}.ttf`)),
              image: async () => new Uint8Array(),
            },
            profile,
          )
          events.push('pdf')
          await route.fulfill({
            contentType: 'application/pdf',
            body: Buffer.from(pdf),
          })
          return
        }
        const { action, data } = request.postDataJSON()
        if (action === 'productAllergenSelection') {
          workspace.products.find(
            (entry) => entry.id === data.id,
          )!.allergenSelection = validateAllergenSelection(data)
        } else if (action === 'labelSave') {
          validateSavedLabelContext(workspace, data.document)
          const index = workspace.label_templates.findIndex(
            (entry) => entry.id === data.document.id,
          )
          expect(workspace.label_templates[index].revision).toBe(
            data.expectedRevision,
          )
          workspace.label_templates[index] = {
            ...data.document,
            revision: data.expectedRevision + 1,
            lastSaveOperationId: data.operationId,
            savedAt: '2026-11-28T00:00:00.000Z',
          }
          events.push('save')
        } else if (action === 'labelPrint') {
          const documentSnapshot = workspace.label_templates.find(
            (entry) => entry.id === data.templateId,
          ) as LabelDocument
          assertSavedLabelOutput(documentSnapshot, data.source, data.brandId)
          const renderedDataSnapshot = resolveLabelData(
            workspace,
            data.source,
            undefined,
            documentSnapshot.ingredientMerge,
          )
          validateLabelRunContent(documentSnapshot, renderedDataSnapshot, [
            'front',
          ])
          const job = {
            id: `fixture-job-${events.length}`,
            name: documentSnapshot.name,
            createdAt: '2026-11-28T00:00:00Z',
            documentSnapshot,
            renderedDataSnapshot,
          }
          workspace.label_print_jobs.push(structuredClone(job))
          if (!originalPrint) originalPrint = structuredClone(job)
          events.push('print')
        } else if (action === 'assortmentLabel' && data.op === 'approve') {
          await handleAssortmentLabel(
            workspace,
            data,
            'fixture-owner',
            async (_table, job) => {
              workspace.label_print_jobs.push(job)
            },
          )
          events.push('mixed')
        } else expect(action).toBe('labelDraft')
      }
      await route.fulfill({ json: { workspace, role: 'Owner', demo: false } })
    })
    await page.addInitScript(() => {
      const capture = (doc: Document, owner: Window) => {
        const target = owner as Window & { fixturePrints?: CapturedPrint[] }
        ;(target.fixturePrints ??= []).push({
          text: doc.body.textContent || '',
          html: doc.documentElement.outerHTML,
          labelCount: doc.querySelectorAll('.label').length,
          size:
            doc.querySelector<HTMLElement>('.label')?.getAttribute('style') ||
            '',
        })
      }
      window.print = () => {
        capture(document, window.parent)
        window.dispatchEvent(new Event('afterprint'))
      }
      const open = window.open.bind(window)
      window.open = (...args) => {
        const popup = open(...args)
        if (popup) popup.print = () => capture(popup.document, window)
        return popup
      }
    })
    const captured = () =>
      page.evaluate(
        () =>
          (window as Window & { fixturePrints?: CapturedPrint[] })
            .fixturePrints || [],
      )
    const output = async (index: number) =>
      (await captured())[index]?.text.replace(/\s+/g, ' ')
    await page.goto(workspaceFixtureUrl('Labels'))
    await page
      .getByRole('button', { name: `Preview/Print ${label.name}` })
      .click()
    expect(await page.evaluate(() => window.visualViewport?.scale)).toBe(1)
    const screen = page.getByLabel('Print & Export', { exact: true })
    const print = screen.getByRole('button', { name: 'Print', exact: true })
    const copies = screen.getByRole('spinbutton', { name: 'Number of labels' })
    const profile = screen.getByRole('combobox', { name: 'Print profile' })
    const source = screen.getByRole('combobox', {
      name: 'Product',
      exact: true,
    })
    const view = page.url()
    const scroll = await page.evaluate(() => window.scrollY)
    for (const field of [
      source,
      copies,
      profile,
      print,
      screen.getByRole('button', { name: 'Download PDF' }),
      screen.getByRole('button', { name: 'Save label' }),
      screen.getByLabel('Print preview'),
    ]) {
      await expect(field).toBeInViewport({ ratio: 1 })
    }
    await expect(page.getByLabel('Output layout')).toHaveCount(0)
    await expect(
      page.getByText(/items need attention|I reviewed/i),
    ).toHaveCount(0)
    await copies.fill('2')
    await profile.selectOption('fixture-stock-profile')
    await page.screenshot({
      path: testInfo.outputPath(`print-screen-${viewport.width}.png`),
    })
    await print.click()
    await expect
      .poll(() => output(0))
      .toContain('Contains: Peanuts, Wheat, Soybeans')
    const first = (await captured())[0]
    expect(first.labelCount).toBe(2)
    expect(first.size).toBe('width:288pt;height:180pt')
    expect(first.html).toContain('@page{size:288pt 180pt;margin:0}')
    expect(await output(0)).toContain(
      'Ingredients: Peanuts, wheat flour, leavening (baking soda, starch (corn, potato)); contains 2% or less of: salt, soy lecithin',
    )
    expect(await output(0)).not.toContain(cookieMix.name)
    expect(events.slice(0, 2)).toEqual(['save', 'print'])
    expect(page.url()).toBe(view)
    expect(await page.evaluate(() => window.scrollY)).toBe(scroll)

    if (viewport.width === 1366) {
      const download = page.waitForEvent('download')
      await screen.getByRole('button', { name: 'Download PDF' }).click()
      const exported = await download
      const pdfPath = testInfo.outputPath('exported-label-4x2.5.pdf')
      await exported.saveAs(pdfPath)
      const bytes = await readFile(pdfPath)
      const pdf = await PDFDocument.load(bytes)
      expect(pdf.getPages().map((sheet) => sheet.getSize())).toEqual([
        { width: 288, height: 180 },
        { width: 288, height: 180 },
      ])
      Object.assign(globalThis, { DOMMatrix, ImageData, Path2D })
      const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs')
      const task = getDocument({
        data: new Uint8Array(bytes),
        useSystemFonts: true,
      })
      const sheet = await (await task.promise).getPage(1)
      const dimensions = sheet.getViewport({ scale: 2 })
      const canvas = createCanvas(dimensions.width, dimensions.height)
      await sheet.render({
        canvas: canvas as unknown as HTMLCanvasElement,
        canvasContext: canvas.getContext(
          '2d',
        ) as unknown as CanvasRenderingContext2D,
        viewport: dimensions,
      }).promise
      await writeFile(
        testInfo.outputPath('exported-pdf-page.png'),
        canvas.toBuffer('image/png'),
      )
      await task.destroy()

      const geometry = await context.newPage()
      await geometry.setViewportSize({ width: 420, height: 280 })
      await geometry.setContent(first.html)
      await geometry.evaluate(() => document.fonts.ready.then(() => undefined))
      const printPage = geometry.locator('.page').first()
      expect(await printPage.boundingBox()).toMatchObject({
        width: 384,
        height: 240,
      })
      await printPage.screenshot({
        path: testInfo.outputPath('browser-print-geometry.png'),
      })
      await geometry.close()
    }

    await screen.getByRole('button', { name: 'Print settings' }).click()
    const settings = page.getByRole('dialog', { name: 'Print settings' })
    await expect(
      settings.getByRole('combobox', {
        name: 'Merge compound ingredients for this design',
      }),
    ).toHaveValue('product')
    await settings
      .getByRole('combobox', { name: 'Output layout' })
      .selectOption('roll')
    await page.keyboard.press('Escape')
    await screen.getByRole('button', { name: 'Print settings' }).click()
    await expect(
      settings.getByRole('combobox', { name: 'Output layout' }),
    ).toHaveValue('roll')
    await page.keyboard.press('Escape')
    await screen.getByRole('button', { name: 'Allergens', exact: true }).click()
    const panel = page.getByRole('dialog', { name: 'Label allergens' })
    await expect(panel.getByRole('checkbox')).toHaveCount(9)
    await expect(panel.getByRole('checkbox', { name: 'Peanuts' })).toBeChecked()
    await panel.getByRole('checkbox', { name: 'Peanuts' }).uncheck()
    await panel
      .getByRole('textbox', { name: 'Cross-contact advisory (optional)' })
      .fill('Made in a shared kitchen.')
    await expect(panel.getByText(/Not checked|needs review/i)).toHaveCount(0)
    await panel.getByRole('button', { name: 'Save allergens' }).click()
    await expect(
      panel.getByRole('button', { name: 'Save allergens' }),
    ).toBeDisabled()
    await page.keyboard.press('Escape')
    await expect(copies).toHaveValue('2')
    await expect(profile).toHaveValue('fixture-stock-profile')
    const afterAllergens = await page.evaluate(() => window.scrollY)
    await expect(print).toBeInViewport({ ratio: 1 })
    await print.click()
    await expect.poll(() => output(1)).toContain('Made in a shared kitchen.')
    expect(await output(1)).toContain('Contains: Wheat, Soybeans')
    expect(await output(1)).not.toMatch(/Contains: [^\.]*Peanuts/)
    expect(await page.evaluate(() => window.scrollY)).toBe(afterAllergens)

    await source.selectOption(bread.id)
    await expect(
      screen.getByRole('button', { name: /^Warnings/ }),
    ).toBeVisible()
    await print.click()
    await expect.poll(() => output(2)).toContain('Contains: Milk, Wheat')
    expect(await output(2)).toContain(
      'Ingredients: Wheat flour, Provolone (Milk, cultures, salt), Dried onions, seasoning (garlic, spices)',
    )
    expect(await output(2)).not.toContain(onionMix.name)
    await source.selectOption(empty.id)
    await print.click()
    await expect.poll(() => output(3)).toContain('Sugar Cookie')
    expect(await output(3)).not.toContain('Contains:')
    expect(page.url()).toBe(view)

    await page.goto(workspaceFixtureUrl('Labels/Assortments'))
    await page.getByLabel('Outer container product').selectOption(pack.id)
    await expect(page.getByLabel('Product / flavor')).toHaveCount(
      outputs.length,
    )
    await page
      .getByRole('button', { name: 'Build actual-size preview' })
      .click()
    const mixed = page.locator('.assortment-preview')
    await expect(mixed.getByRole('checkbox')).toHaveCount(18)
    await expect(
      mixed.getByText('Contains: Milk, Wheat', { exact: false }).first(),
    ).toBeVisible()
    await mixed.screenshot({
      path: testInfo.outputPath(`mixed-${viewport.width}.png`),
    })
    await page
      .getByRole('button', { name: 'Print labels', exact: true })
      .click()
    await expect
      .poll(() => output(0))
      .toContain('Combined allergens — Contains: Milk, Wheat')
    expect(events.at(-1)).toBe('mixed')
    expect(workspace.label_print_jobs[0]).toEqual(originalPrint)
    expect(
      workspace.label_templates.find((entry) => entry.id === stock.id),
    ).toEqual(originalStock)
  })
}
