import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import fontkit from '@pdf-lib/fontkit'
import { PDFDict, PDFDocument, PDFName } from 'pdf-lib'
import { demoData } from '../src/lib/demo'
import {
  blankLabel,
  newElement,
  resolveLabelData,
} from '../src/lib/label-studio'
import { labelFonts } from '../src/lib/label-font-catalog'
import { exportLabelPdf } from '../src/lib/label-export'
import { validateUploadedFont } from '../netlify/lib/uploaded-label-font'
import { sourceKey } from '../src/lib/saved-labels'
import {
  installWorkspaceFixture,
  workspaceFixtureUrl,
} from './workspace-fixture'
import { accessFixture } from './account-access-fixture'

const baseline = process.env.FONT_PICKER_BASELINE_URL
const capture = process.env.FONT_PICKER_CAPTURE === '1'
const liveFontOrigin = process.env.FONT_PICKER_LIVE_URL
const screens = [
  { name: 'laptop', width: 1366, height: 768, touch: false },
  { name: 'desktop', width: 1920, height: 1080, touch: false },
  { name: 'tablet', width: 820, height: 1180, touch: true },
  { name: 'phone', width: 390, height: 844, touch: true },
]

for (const { name, width, height, touch } of screens) {
  test.describe(name, () => {
    test.use({
      viewport: { width, height },
      hasTouch: touch,
      isMobile: touch,
      serviceWorkers: 'block',
    })
    test('positions the font library and edits an isolated label', async ({
      page,
      request,
    }, testInfo) => {
      const workspace = demoData()
      const source = { kind: 'product' as const, id: workspace.products[0].id }
      const text = {
        ...newElement('text', 'Fixture bread'),
        id: 'font-title',
        x: 20,
        y: 18,
        width: 165,
        height: 26,
        font: 'DM Sans',
        bold: true,
        color: '#324536',
        fontSize: 15,
        letterSpacing: 0.25,
        groupId: 'fixture-group',
      }
      const design = {
        ...blankLabel(),
        id: 'font-fixture-label',
        name: 'Fixture font label',
        workflowVersion: 1 as const,
        recordKind: 'label' as const,
        revision: 1,
        source,
        productId: source.id,
        manualTextReviewedFor: sourceKey(source),
        elements: [
          text,
          { ...text, id: 'font-subtitle', text: 'Fixture subtitle', y: 58 },
          {
            ...text,
            id: 'font-extra',
            text: 'Fixture extra',
            y: 98,
            groupId: undefined,
          },
        ],
      }
      workspace.label_templates = [design]
      workspace.label_print_jobs = []
      workspace.settings[0].labelEditorScope = 'font-picker-fixture'
      const getSaved = () => workspace.label_templates[0] as typeof design
      if (!baseline) await installWorkspaceFixture(page)
      const uploaded = await readFile('public/label-fonts/oswald.ttf')
      let failAbel = false
      let checkpointFont: string | undefined
      let abelBytes: Buffer | undefined
      const actualAbel = async () => {
        if (abelBytes) return abelBytes
        if (!liveFontOrigin) return (abelBytes = uploaded)
        const response = await request.get(
          new URL(
            '/.netlify/functions/google-label-font?font=google-Abel',
            liveFontOrigin,
          ).href,
        )
        expect(response.ok()).toBe(true)
        return (abelBytes = await response.body())
      }
      function metrics(bytes: Uint8Array) {
        const face = fontkit.create(bytes)
        return {
          ...Object.fromEntries(
            face.characterSet.map((code) => [
              code,
              face.glyphForCodePoint(code).advanceWidth / face.unitsPerEm,
            ]),
          ),
          __ascent: Math.max(face.ascent, face.bbox.maxY) / face.unitsPerEm,
          __descent: Math.max(-face.descent, -face.bbox.minY) / face.unitsPerEm,
        }
      }
      await page.route('**/.netlify/identity/**', (route) => route.abort())
      await page.route('**/api/**', (route) =>
        route.fulfill({
          json: {
            workspace,
            role: 'Owner',
            demo: false,
            plans: [],
            library: [],
            drafts: [],
            editable: true,
          },
        }),
      )
      await page.route('**/api/account-access*', (route) =>
        route.fulfill({ json: accessFixture('workspace') }),
      )
      await page.route('**/api/workspace*', async (route) => {
        const url = new URL(route.request().url())
        if (url.searchParams.has('fontUpload')) {
          const form = await new Response(
            route.request().postDataBuffer() as BodyInit,
            {
              headers: {
                'Content-Type': route.request().headers()['content-type'],
              },
            },
          ).formData()
          const file = form.get('file') as File
          const metadata = await validateUploadedFont(
            new Uint8Array(await file.arrayBuffer()),
            file.name,
            form.get('licenseConsent') === 'true',
          )
          const asset = {
            id: 'fixture-uploaded',
            name: 'Fixture Uploaded Oswald',
            font: {
              ...labelFonts.find((font) => font.name === 'Oswald')!,
              name: 'Fixture Uploaded Oswald',
              source: 'custom' as const,
              file: 'custom-fixture-uploaded',
              weights: [400],
              browserFormat: metadata.browserFormat,
            },
          }
          workspace.font_assets = [asset]
          return route.fulfill({ json: { workspace, asset } })
        }
        if (url.searchParams.has('font'))
          return url.searchParams.has('metrics')
            ? route.fulfill({ json: metrics(uploaded) })
            : route.fulfill({ contentType: 'font/ttf', body: uploaded })
        if (url.searchParams.has('labelPdf')) {
          const bytes = await exportLabelPdf(
            getSaved(),
            resolveLabelData(workspace, source),
            [],
            1,
            undefined,
            {
              font: async (key) =>
                key.startsWith('google-')
                  ? actualAbel()
                  : readFile(`public/label-fonts/${key}.ttf`),
              image: async () => new Uint8Array(),
            },
          )
          return route.fulfill({
            contentType: 'application/pdf',
            body: Buffer.from(bytes),
          })
        }
        if (route.request().method() === 'POST') {
          const { action, data } = route.request().postDataJSON()
          if (action === 'labelSave')
            workspace.label_templates = [
              {
                ...data.document,
                revision: getSaved().revision + 1,
                lastSaveOperationId: data.operationId,
                savedAt: new Date().toISOString(),
              },
            ]
          if (action === 'labelDraft')
            checkpointFont = data.document.elements[0].font
          if (action === 'labelFontPreferences')
            workspace.settings[0].currentFontPreferences = data
          if (action === 'labelPrint')
            workspace.label_print_jobs.push({
              id: 'font-fixture-print',
              name: design.name,
              documentSnapshot: getSaved(),
              renderedDataSnapshot: resolveLabelData(workspace, source),
            })
        }
        return route.fulfill({
          json: { workspace, role: 'Owner', demo: false },
        })
      })
      await page.route(
        '**/.netlify/functions/google-label-font?*',
        async (route) => {
          const url = new URL(route.request().url())
          if (url.searchParams.get('font') !== 'google-Abel')
            return route.abort()
          if (failAbel)
            return route.fulfill({
              status: 422,
              json: {
                error:
                  'The Google Fonts file request for weight 400 returned HTTP 503.',
              },
            })
          const bytes = await actualAbel()
          return url.searchParams.has('metrics')
            ? route.fulfill({ json: metrics(bytes) })
            : route.fulfill({ body: bytes, contentType: 'font/ttf' })
        },
      )
      await page.addInitScript(() => {
        window.print = () => {
          const printFrame =
            document.querySelector<HTMLIFrameElement>(
              'iframe[data-label-print]',
            )?.contentDocument || document
          const family = printFrame
            .querySelector('[data-element="font-title"] tspan[font-family]')
            ?.getAttribute('font-family')
          const faces = [...printFrame.fonts].map((face) => [
            face.family,
            face.status,
          ])
          const css = [...printFrame.querySelectorAll('style')]
            .map((entry) => entry.textContent)
            .join('')
          window.parent.postMessage(
            {
              fixturePrint: {
                family,
                faces,
                embedded: css.includes('data:font/ttf;base64,'),
              },
            },
            '*',
          )
          window.dispatchEvent(new Event('afterprint'))
        }
        window.addEventListener('message', (event) => {
          if (event.data?.fixturePrint)
            document.body.dataset.fixturePrint = JSON.stringify(
              event.data.fixturePrint,
            )
        })
      })
      const url = baseline
        ? new URL('/oven#Labels', baseline).href
        : workspaceFixtureUrl('Labels')
      const edit = () =>
        page
          .getByRole('button', { name: 'Edit Fixture font label', exact: true })
          .click()
      const art = (id: string) =>
        page.locator(
          `.studio-scroll-stage g[data-element="${id}"]:not([data-editor-only])`,
        )
      await page.goto(url, { waitUntil: 'domcontentloaded' })
      await edit()
      await art('font-title').click()
      const trigger = () =>
        page
          .locator('.studio-font-row')
          .getByRole('button', { name: /^Font:/ })
          .click()
      await trigger()
      const popup = page.getByRole('dialog', { name: 'Font library' })
      await expect(popup).toBeVisible()
      expect(await page.evaluate(() => window.visualViewport?.scale)).toBe(1)
      if (capture)
        await page.screenshot({
          path: `docs/reviews/label-font-picker/${baseline ? 'before' : 'after'}-${name}.png`,
          animations: 'disabled',
        })
      if (baseline) return
      const bounds = (await popup.boundingBox())!
      const textBounds = (await art('font-title')
        .locator('text')
        .boundingBox())!
      const header = await page.locator('.topbar').boundingBox()
      expect(bounds.x).toBeGreaterThanOrEqual(0)
      expect(bounds.y).toBeGreaterThanOrEqual(
        Math.max(0, (header?.y ?? 0) + (header?.height ?? 0)),
      )
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(width)
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(height)
      expect(bounds.height).toBeLessThanOrEqual(height * 0.6)
      expect(
        bounds.y >= textBounds.y + textBounds.height ||
          bounds.y + bounds.height <= textBounds.y ||
          bounds.x >= textBounds.x + textBounds.width ||
          bounds.x + bounds.width <= textBounds.x,
      ).toBe(true)
      expect(
        await popup.evaluate((node) =>
          [...node.querySelectorAll('*')]
            .filter(
              (child) =>
                child.scrollHeight > child.clientHeight + 1 &&
                getComputedStyle(child).overflowY === 'auto',
            )
            .map((child) => child.className),
        ),
      ).toEqual(['font-library-list'])
      const search = popup.getByRole('textbox', { name: 'Search fonts' })
      await expect(search).toBeFocused()
      if (touch || name === 'desktop') {
        await search.fill('Pacifico')
        await popup.getByRole('button', { name: 'Use Pacifico' }).click()
        await expect(art('font-title').locator('text')).toHaveAttribute(
          'font-family',
          '"Pacifico"',
        )
        return
      }

      await search.press('Escape')
      const field = page
        .locator('.studio-font-row')
        .getByRole('button', { name: /^Font:/ })
      for (const [left, top] of [
        [8, 8],
        [width - 108, 8],
        [8, height - 48],
        [width - 108, height - 48],
      ]) {
        const originalStyles = await field.evaluate(
          (button, position) => {
            const old = button.style.cssText
            Object.assign(button.style, {
              position: 'fixed',
              left: `${position.left}px`,
              top: `${position.top}px`,
              width: '100px',
              zIndex: '200',
            })
            return old
          },
          { left, top },
        )
        await field.evaluate((button) => (button as HTMLButtonElement).click())
        await expect(popup).toBeVisible()
        const edge = (await popup.boundingBox())!
        expect(edge.x).toBeGreaterThanOrEqual(0)
        expect(edge.y).toBeGreaterThanOrEqual(0)
        expect(edge.x + edge.width).toBeLessThanOrEqual(width)
        expect(edge.y + edge.height).toBeLessThanOrEqual(height)
        await search.press('Escape')
        await field.evaluate((button, styles) => {
          button.style.cssText = styles
        }, originalStyles)
      }
      await trigger()

      await search.fill('Pacifico')
      await popup.getByRole('button', { name: 'Favorite Pacifico' }).click()
      await popup
        .getByRole('button', { name: 'Favorites', exact: true })
        .click()
      await popup.getByRole('button', { name: 'Use Pacifico' }).click()
      await expect(art('font-title').locator('text')).toHaveAttribute(
        'font-family',
        '"Pacifico"',
      )
      await expect(art('font-subtitle').locator('text')).toHaveAttribute(
        'font-family',
        '"Pacifico"',
      )
      await expect(art('font-title').locator('text')).toHaveAttribute(
        'font-weight',
        '700',
      )
      await expect(art('font-title').locator('text')).toHaveAttribute(
        'font-size',
        '15',
      )
      await expect(art('font-title').locator('text')).toHaveAttribute(
        'letter-spacing',
        '0.25',
      )
      await expect(art('font-title').locator('text')).toHaveAttribute(
        'fill',
        '#324536',
      )
      await page.getByRole('button', { name: 'Undo', exact: true }).click()
      await expect(art('font-subtitle').locator('text')).toHaveAttribute(
        'font-family',
        '"DM Sans"',
      )
      await art('font-extra').click({ modifiers: ['Shift'] })
      await trigger()
      await popup.getByRole('button', { name: 'Recent', exact: true }).click()
      await popup.getByRole('button', { name: 'Use Pacifico' }).click()
      await expect(art('font-extra').locator('text')).toHaveAttribute(
        'font-family',
        '"Pacifico"',
      )
      await trigger()
      await popup
        .getByRole('button', { name: 'Upload font', exact: true })
        .click()
      const upload = page.getByRole('region', { name: 'Upload oven fonts' })
      await upload.getByLabel('Font file').setInputFiles({
        name: 'oswald.ttf',
        mimeType: 'font/ttf',
        buffer: uploaded,
      })
      await upload.getByRole('checkbox').check()
      await upload
        .getByRole('button', { name: 'Upload font', exact: true })
        .click()
      await expect(
        upload.getByText('Font uploaded and ready for labels.'),
      ).toBeVisible()
      await page.getByRole('button', { name: /^Editor/ }).click()
      await art('font-title').click()
      await trigger()
      await search.fill('')
      await popup.getByRole('button', { name: 'Uploaded', exact: true }).click()
      await popup
        .getByRole('button', { name: 'Use Fixture Uploaded Oswald' })
        .click()
      await expect(art('font-title').locator('text')).toHaveAttribute(
        'font-family',
        '"Fixture Uploaded Oswald"',
      )
      await trigger()
      await popup.getByRole('button', { name: 'All', exact: true }).click()
      await search.fill('Abel')
      await search.press('ArrowDown')
      await search.press('Escape')
      await expect(art('font-title').locator('text')).toHaveAttribute(
        'font-family',
        '"Fixture Uploaded Oswald"',
      )
      failAbel = true
      await trigger()
      await search.press('ArrowDown')
      await search.press('Enter')
      await expect(art('font-title').locator('text')).toHaveAttribute(
        'font-family',
        '"Abel"',
      )
      const failure = page
        .getByRole('alert')
        .filter({ hasText: 'Font “Abel” on “Front: Fixture bread”' })
      await expect(failure).toContainText('weight 400 returned HTTP 503')
      await failure.getByRole('button', { name: 'Use DM Sans' }).click()
      await expect(art('font-title').locator('text')).toHaveAttribute(
        'font-family',
        '"DM Sans"',
      )
      await page.getByRole('button', { name: 'Undo', exact: true }).click()
      failAbel = false
      await failure.getByRole('button', { name: 'Retry font' }).click()
      await expect(failure).toHaveCount(0)
      await expect.poll(() => checkpointFont).toBe('Abel')
      await page
        .getByRole('button', { name: 'Save label', exact: true })
        .last()
        .click()
      await expect.poll(() => getSaved().elements[0].font).toBe('Abel')
      const reloadUrl = new URL(url)
      reloadUrl.searchParams.set('font-review-reload', '1')
      await page.goto(reloadUrl.href, { waitUntil: 'domcontentloaded' })
      await edit()
      await expect(art('font-title').locator('text')).toHaveAttribute(
        'font-family',
        '"Abel"',
      )
      await page
        .getByRole('button', { name: 'Print & Export', exact: true })
        .click()
      const downloadPending = page.waitForEvent('download')
      await page.getByRole('button', { name: /Download PDF/ }).click()
      const download = await downloadPending
      const pdfPath = testInfo.outputPath('label-font-export.pdf')
      await download.saveAs(pdfPath)
      const pdf = await PDFDocument.load(await readFile(pdfPath))
      const fonts = pdf
        .getPage(0)
        .node.Resources()
        ?.lookup(PDFName.of('Font'), PDFDict)
      expect(
        fonts
          ?.values()
          .map((value) =>
            pdf.context
              .lookup(value, PDFDict)
              .get(PDFName.of('BaseFont'))
              ?.toString(),
          )
          .join(),
      ).toContain(liveFontOrigin ? 'Abel' : 'Oswald')
      await page.getByRole('button', { name: 'Print', exact: true }).click()
      await expect
        .poll(async () =>
          page.locator('body').getAttribute('data-fixture-print'),
        )
        .not.toBeNull()
      const print = JSON.parse(
        (await page.locator('body').getAttribute('data-fixture-print'))!,
      )
      expect(print).toMatchObject({ family: '"Abel"', embedded: true })
      expect(print.faces).toContainEqual(['Abel', 'loaded'])
      expect(
        labelFonts.find((font) => font.name === 'Noto Color Emoji')?.embedding,
      ).toBe(false)
    })
  })
}
