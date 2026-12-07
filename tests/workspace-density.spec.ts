import { expect, test } from '@playwright/test'
import { demoData } from '../src/lib/demo'
import { blankLabel, newElement } from '../src/lib/label-studio'
import {
  installWorkspaceFixture,
  workspaceFixtureUrl,
} from './workspace-fixture'

const baseline = process.env.DENSITY_BASELINE === '1'
const capture = process.env.DENSITY_CAPTURE === '1'
const deploy = process.env.DENSITY_DEPLOY_URL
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
    test('Events and shared controls at 100% zoom', async ({ page }) => {
      const workspace = demoData()
      const product = workspace.products[0]
      const fixtureLabel = {
        ...blankLabel(),
        id: 'density-label',
        name: 'Fixture bread label',
        source: { kind: 'product', id: product.id },
        productId: product.id,
        recordKind: 'label',
        elements: [
          {
            ...newElement('text', '', 'product.name'),
            x: 24,
            y: 24,
            width: 225,
          },
        ],
      }
      workspace.label_templates = [fixtureLabel]
      workspace.settings[0].labelEditorScope = 'density-fixture'
      workspace.events = [
        {
          id: 'density-market',
          name: 'Fixture winter market',
          type: 'Market / sale event',
          status: 'Scheduled',
          startDate: '2026-12-01',
          endDate: '2026-12-01',
          startTime: '09:00',
          endTime: '11:30',
          timezone: 'America/Chicago',
        },
      ]
      await page.clock.setFixedTime(new Date('2026-12-01T15:30:00Z'))
      if (!deploy) await installWorkspaceFixture(page)
      await page.route('**/.netlify/identity/**', (route) => route.abort())
      await page.route('**/api/**', (route) =>
        route.fulfill({
          json: {
            workspace,
            role: 'Owner',
            demo: false,
            plans: [],
            links: [],
            drafts: [],
            library: [],
            editable: true,
            limit: 5,
          },
        }),
      )
      await page.route('**/api/account-access*', (route) =>
        route.fulfill({
          json: {
            status: 'workspace',
            traceId: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
            memberships: [],
            events: [],
          },
        }),
      )
      const url = (section: string) =>
        deploy
          ? new URL(
              `/oven#${section.split('/').map(encodeURIComponent).join('/')}`,
              deploy,
            ).href
          : workspaceFixtureUrl(section)
      const save = async (screen: string) => {
        expect(await page.evaluate(() => window.visualViewport?.scale)).toBe(1)
        if (!baseline) {
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
          ).toBeLessThanOrEqual(width)
        }
        if (capture) {
          await page.evaluate(() => document.fonts.ready)
          await page.screenshot({
            path: `docs/reviews/workspace-density/${baseline ? 'before' : 'after'}/${name}/${screen}.png`,
            fullPage: screen !== 'event-modal',
            animations: 'disabled',
          })
        }
      }
      await page.goto(url('Events/Month'))
      const calendar = page.locator('.events-workspace')
      await expect(
        calendar.getByRole('link', { name: 'Month', exact: true }),
      ).toHaveAttribute('aria-current', 'page')
      await expect(
        calendar.getByRole('button', { name: 'Select 2026-12-01' }),
      ).toBeVisible()
      if (!baseline) {
        await expect(
          page.getByRole('link', {
            name: 'Month',
            exact: true,
            includeHidden: true,
          }),
        ).toHaveCount(1)
        await expect(
          page
            .getByRole('navigation', { name: 'Calendar view' })
            .getByRole('link'),
        ).toHaveCount(4)
        await expect(calendar.locator('.calendar-cell')).toHaveCount(35)
        const endOfWeek = calendar.getByRole('button', {
          name: 'Select 2027-01-02',
        })
        await expect(endOfWeek).toBeVisible()
        await expect(
          calendar.getByRole('button', { name: 'Select 2027-01-03' }),
        ).toHaveCount(0)
        const lastRow = await calendar
          .locator('.calendar-cell')
          .evaluateAll((cells) =>
            cells.slice(-7).map((cell) => cell.getBoundingClientRect().top),
          )
        expect(new Set(lastRow).size).toBe(1)
        if (touch) {
          const target = await endOfWeek.boundingBox()
          expect(target?.width).toBeGreaterThanOrEqual(44)
          expect(target?.height).toBeGreaterThanOrEqual(44)
        }
      }
      const newEvent = calendar.getByRole('button', {
        name: 'New event',
        exact: true,
      })
      const sizing = await newEvent.evaluate((element) => {
        const style = getComputedStyle(element)
        return {
          body: getComputedStyle(document.body).fontSize,
          height: element.getBoundingClientRect().height,
          padding: [style.paddingBlockStart, style.paddingInlineStart],
        }
      })
      if (capture) console.log(`${name}: ${JSON.stringify(sizing)}`)
      if (!baseline) {
        expect(sizing.height).toBeGreaterThanOrEqual(touch ? 44 : 42)
        if (!touch) expect(sizing.height).toBeLessThan(44)
      }
      await save('month')
      await newEvent.click()
      const editor = page.getByRole('dialog')
      await expect(editor).toBeVisible()
      if (!baseline) {
        expect(
          await editor.evaluate(
            (element) => element.scrollWidth - element.clientWidth,
          ),
        ).toBeLessThanOrEqual(1)
      }
      await save('event-modal')
      page.once('dialog', (confirmation) => confirmation.accept())
      await page
        .getByRole('dialog')
        .getByRole('button', { name: 'Discard changes' })
        .click()
      await expect(page.getByRole('dialog')).toHaveCount(0)

      for (const view of ['Week', 'Day', 'List']) {
        const link = calendar.getByRole('link', { name: view, exact: true })
        await link.click()
        await expect(link).toHaveAttribute('aria-current', 'page')
        if (!baseline && touch && view === 'Day') {
          const slot = await calendar
            .getByRole('button', { name: 'Create event 2026-12-01 10:30' })
            .boundingBox()
          expect(slot?.height).toBeGreaterThanOrEqual(44)
        }
        await save(view.toLowerCase())
      }
      if (baseline) {
        await page.goto(url('Events/Booth Layouts'))
      } else {
        const tools = page.getByRole('tablist', { name: 'Events sections' })
        await tools.getByRole('tab', { name: 'Booth Layouts' }).click()
        await expect(
          tools.getByRole('tab', { name: 'Booth Layouts' }),
        ).toHaveAttribute('aria-selected', 'true')
        await expect(calendar).toHaveCount(0)
      }
      await expect(
        page.getByRole('heading', { name: 'Booth Layouts' }),
      ).toBeVisible()
      await expect(
        page.getByRole('button', { name: 'New floor plan' }),
      ).toBeVisible()
      await save('booth-layouts')

      await page.goto(url('Labels'))
      const labelPreviewOnly = !baseline && (touch || width <= 1024)
      await page
        .getByRole('button', { name: `${labelPreviewOnly ? 'View label' : 'Preview/Print'} ${fixtureLabel.name}` })
        .click()
      const output = page.getByLabel('Print & Export', { exact: true })
      const print = output.getByRole('button', { name: 'Print', exact: true })
      if (labelPreviewOnly) {
        await expect(page.getByRole('region', { name: 'Label preview', exact: true })).toBeVisible()
        await expect(print).toHaveCount(0)
      } else {
        await expect(print).toBeVisible()
      }
      if (!baseline && !labelPreviewOnly) {
        expect((await print.boundingBox())?.height).toBeGreaterThanOrEqual(
          touch ? 44 : 39,
        )
        const copies = (await output
          .getByRole('spinbutton', { name: 'Number of labels' })
          .boundingBox())!
        const profile = (await output
          .getByRole('combobox', { name: 'Print profile' })
          .boundingBox())!
        expect(copies.height).toBeGreaterThanOrEqual(touch ? 44 : 39)
        expect(profile.height).toBeCloseTo(copies.height)
        expect(profile.y).toBeCloseTo(copies.y)
      }
      await save('print-export')

      if (!baseline) {
        for (const destination of [
          'Production/Recipes & Designs',
          'Products',
          'Settings',
        ]) {
          await page.goto(url(destination))
          await expect(page.locator('main.application-page')).toBeVisible()
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
          ).toBeLessThanOrEqual(width)
        }
      }
    })
  })
}
