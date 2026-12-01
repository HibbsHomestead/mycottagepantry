import { createCanvas } from '@napi-rs/canvas'
import { PDFDocument } from 'pdf-lib'
import { Buffer } from 'node:buffer'
import { expect, it, vi } from 'vitest'
import {
  boothBounds,
  boothCorner,
  boothPolygon,
  boothPolygonsOverlap,
  boothPresets,
  boothWarnings,
  emptyBooth,
  resizeBoothItem,
  type BoothItem,
} from './booth-layout'
import {
  boothChecklistCsv,
  boothPage,
  exportBooth,
  type BoothExportOptions,
} from './booth-export'

const object = (patch: Partial<BoothItem> = {}): BoothItem => ({
  ...boothPresets[0],
  id: crypto.randomUUID(),
  x: 60,
  y: 60,
  rotation: 37,
  group: null,
  locked: false,
  reference: null,
  count: 0,
  notes: '',
  ...patch,
})

it('distinguishes true rotated intersections from overlapping bounding boxes', () => {
  const one = object({ x: 36, y: 40, width: 60, depth: 5, rotation: 45 })
  const two = object({ x: 36, y: 49, width: 60, depth: 5, rotation: 45 })
  expect(boothBounds(boothPolygon(one)).bottom).toBeGreaterThan(
    boothBounds(boothPolygon(two)).top,
  )
  expect(boothPolygonsOverlap(boothPolygon(one), boothPolygon(two))).toBe(false)
  const obstacle = object({
    x: 36,
    y: 44,
    width: 12,
    depth: 8,
    rotation: 37,
    shape: 'rounded',
  })
  expect(
    boothWarnings({ ...emptyBooth(), items: [one, two, obstacle] }).overlap,
  ).toEqual(new Set([one.id, obstacle.id, two.id]))
  const circle = object({ width: 12, depth: 12, shape: 'circle', x: 0 })
  expect(
    boothWarnings({ ...emptyBooth(), items: [circle] }).outside.has(circle.id),
  ).toBe(true)
  expect(
    boothWarnings({
      ...emptyBooth(),
      width: 500,
      depth: 500,
      items: Array.from({ length: 200 }, (_, index) =>
        object({
          width: 8,
          depth: 8,
          x: 15 + (index % 20) * 22,
          y: 15 + Math.floor(index / 20) * 22,
        }),
      ),
    }).overlap.size,
  ).toBe(0)
})

it('resizes in the rotated frame without moving the fixed corner', () => {
  const item = object(),
    expected = object({ ...item, width: 82, depth: 38, x: 60, y: 60 })
  const originalAnchor = boothCorner(item, -1),
    intendedCorner = boothCorner(expected)
  const result = resizeBoothItem(item, intendedCorner, 0)
  const resizedAnchor = boothCorner(result, -1)
  expect(resizedAnchor.x).toBeCloseTo(originalAnchor.x, 3)
  expect(resizedAnchor.y).toBeCloseTo(originalAnchor.y, 3)
  expect(boothCorner(result).x).toBeCloseTo(intendedCorner.x, 3)
  expect(boothCorner(result).y).toBeCloseTo(intendedCorner.y, 3)
})

it('exports rotated geometry at the requested physical scale and keeps print and checklist settings', async () => {
  const canvas = createCanvas(1, 1)
  const realCreate = document.createElement.bind(document)
  const create = vi
    .spyOn(document, 'createElement')
    .mockImplementation((tag, options) =>
      tag === 'canvas'
        ? (canvas as unknown as HTMLCanvasElement)
        : realCreate(tag, options),
    )
  try {
    const layout = {
      ...emptyBooth(),
      items: [
        object({
          width: 60,
          depth: 10,
          color: '#f20212',
          label: '=Rotated table',
        }),
      ],
    }
    const options: BoothExportOptions = {
      scale: 24,
      portrait: true,
      paper: 'letter',
      checklist: true,
      scaleLabel: true,
    }
    const dimensions = boothPage(layout, options)
    expect(dimensions).toMatchObject({
      width: 612,
      height: 792,
      denominator: 24,
      unit: 3,
    })
    expect(() => boothPage(layout, { ...options, scale: 5 })).toThrow(
      'fit the page',
    )
    const blob = await exportBooth(layout, options, () => '', 'png')
    const png = Buffer.from(await blob.arrayBuffer())
    expect(png.readUInt32BE(16)).toBe(612 * 3)
    expect(png.readUInt32BE(20)).toBe(792 * 3)
    expect(png.toString('ascii', 37, 41)).toBe('pHYs')
    expect(png.readUInt32BE(41)).toBeCloseTo(8504, 0)
    const context = canvas.getContext('2d')
    const sample = (x: number, y: number) =>
      context.getImageData(Math.round(x * 3), Math.round(y * 3), 1, 1).data[1]
    const cx = dimensions.left + 60 * 3,
      cy = dimensions.top + 60 * 3
    const radians = (37 * Math.PI) / 180
    expect(
      sample(
        cx + 70 * Math.cos(radians) - 7 * Math.sin(radians),
        cy + 70 * Math.sin(radians) + 7 * Math.cos(radians),
      ),
    ).toBeLessThan(35)
    expect(sample(cx + 70, cy + 7)).toBeGreaterThan(100)
    const pdf = await PDFDocument.load(
      await (await exportBooth(layout, options, () => '', 'pdf')).arrayBuffer(),
    )
    expect(pdf.getPages().map((page) => page.getSize())).toEqual([
      { width: 612, height: 792 },
      { width: 612, height: 792 },
    ])
    expect(boothChecklistCsv(layout, () => '')).toContain("'=Rotated table")
  } finally {
    create.mockRestore()
  }
})
