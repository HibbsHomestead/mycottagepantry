// @vitest-environment node
import { mkdir, readFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { BoothEditor } from '../components/booth-editor'
import { boothPresets, emptyBooth, type BoothItem } from '../lib/booth-layout'

it.runIf(process.env.BOOTH_CAPTURE === '1')(
  'captures an offline fixture at 100% canvas zoom',
  async () => {
    const base = (
      preset: number,
      x: number,
      y: number,
      rotation = 0,
      label?: string,
    ): BoothItem => {
      const item = boothPresets[preset]
      return {
        ...item,
        label: label || item.label,
        id: crypto.randomUUID(),
        rotation,
        x,
        y,
        locked: false,
        group: null,
        reference: null,
        count: 0,
        notes: '',
      }
    }
    const document = {
      ...emptyBooth(),
      name: 'Harvest market · sample setup',
      width: 168,
      depth: 132,
      sides: {
        left: 'Left · neighbor',
        right: 'Right · neighbor',
        back: 'Back · canopy wall',
        front: 'Front · customer aisle',
      },
      aisle: [
        { x: 42, y: 64 },
        { x: 42, y: 119 },
      ] as [{ x: number; y: number }, { x: number; y: number }],
      items: [
        base(0, 54, 27, 0, 'Bread display'),
        base(1, 126, 67, 37, 'Sample table'),
        base(3, 13, 84, 90, 'Shelf rack'),
        base(10, 117, 23),
        base(11, 80, 104, 0, 'Checkout'),
        base(6, 157, 120),
        base(8, 124, 117, 0, 'Market banner'),
      ],
    }
    const html = renderToStaticMarkup(
      <main
        className="booth-planner"
        style={{ width: 'min(1320px, calc(100% - 30px))', margin: '22px auto' }}
      >
        <BoothEditor
          scope="fixture"
          detail={{
            plan: {
              ...document,
              id: crypto.randomUUID(),
              revision: 1,
              archived: false,
              createdAt: '',
              updatedAt: '',
              thumbnail: [],
            },
            document,
            editable: true,
            links: [],
          }}
          library={[]}
          catalog={[]}
          eventName={(id) => id}
          onClose={() => {}}
          onSaved={() => {}}
          onLibrary={async () => {}}
          onAction={() => {}}
        />
      </main>,
    )
    const css = await Promise.all(
      ['styles.css', 'workspace.css', 'components/booth-planner.css'].map(
        (file) => readFile(new URL(`../${file}`, import.meta.url), 'utf8'),
      ),
    )
    const target = 'docs/reviews/booth-layouts'
    await mkdir(target, { recursive: true })
    const browser = await chromium.launch({ args: ['--no-sandbox'] })
    try {
      const page = await browser.newPage()
      await page.route('**/*', (route) => route.abort())
      for (const [name, width, height] of [
        ['desktop', 1440, 940],
        ['tablet', 820, 1100],
        ['phone', 390, 844],
      ] as const) {
        await page.setViewportSize({ width, height })
        await page.setContent(
          `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css.join('\n').replace(/@import[^;]+;/g, '')}</style><body>${html}</body></html>`,
        )
        expect(await page.getByLabel('Zoom').inputValue()).toBe('100')
        expect(
          await page
            .getByRole('group', { name: 'Floor plan canvas' })
            .isVisible(),
        ).toBe(true)
        expect(
          await page.evaluate(
            () => window.document.documentElement.scrollWidth,
          ),
        ).toBe(width)
        await page.screenshot({
          path: `${target}/${name}-${width}.png`,
          fullPage: true,
        })
      }
    } finally {
      await browser.close()
    }
  },
  15000,
)
