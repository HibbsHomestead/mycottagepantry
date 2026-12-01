import { z } from 'zod'

export const boothId = z.uuid()
export const boothRef = z.string().min(1).max(240)
const dimension = z.number().finite().min(0.25).max(6000)
export const boothSides = ['front', 'back', 'left', 'right'] as const
const coordinate = z.number().finite().min(-12000).max(12000)
const point = z.object({ x: coordinate, y: coordinate })
export const boothPresetSchema = z.object({
  type: z.string().min(1).max(50),
  label: z.string().trim().min(1).max(120),
  shape: z.enum(['rectangle', 'circle', 'rounded']),
  width: dimension,
  depth: dimension,
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
})
export const boothItemSchema = boothPresetSchema.extend({
  ...point.shape,
  id: boothId,
  rotation: z.number().finite().min(0).lt(360),
  locked: z.boolean(),
  group: boothId.nullable(),
  reference: z
    .object({
      kind: z.enum(['product', 'category', 'inventory']),
      id: boothRef,
    })
    .nullable(),
  count: z.number().int().min(0).max(100000),
  notes: z.string().max(1500),
})
export const boothMetadataSchema = z.object({
  name: z.string().trim().min(1).max(120),
  notes: z.string().max(3000),
  width: dimension,
  depth: dimension,
  unit: z.enum(['ft', 'in', 'cm', 'm']),
  sides: z.object({
    front: z.string().max(40),
    back: z.string().max(40),
    left: z.string().max(40),
    right: z.string().max(40),
  }),
  aisle: z.tuple([point, point]).nullable(),
})
export const boothDocumentSchema = boothMetadataSchema.extend({
  items: z
    .array(boothItemSchema)
    .max(500)
    .refine(
      (items) => new Set(items.map((item) => item.id)).size === items.length,
    ),
})
export type BoothPreset = z.infer<typeof boothPresetSchema>
export type BoothItem = z.infer<typeof boothItemSchema>
export type BoothDocument = z.infer<typeof boothDocumentSchema>
export type BoothPoint = z.infer<typeof point>
export type BoothLink = {
  planId: string
  eventId: string
  role: 'primary' | 'alternate'
  mode: 'shared' | 'copy' | 'event'
}
export type BoothPreview = Pick<
  BoothItem,
  'x' | 'y' | 'width' | 'depth' | 'shape' | 'color' | 'rotation'
>
export type BoothPlan = z.infer<typeof boothMetadataSchema> & {
  id: string
  revision: number
  archived: boolean
  createdAt: string
  updatedAt: string
  thumbnail: BoothPreview[]
}
export type BoothDraft = {
  document: BoothDocument
  base: number
  token: string
}
export const boothIsShared = (links: BoothLink[]) =>
  links.length > 1 || links.some((link) => link.mode === 'shared')
export const boothLinkLabel = (link: BoothLink) =>
  link.mode === 'shared'
    ? 'Shared'
    : link.mode === 'copy'
      ? 'Snapshot'
      : 'Event plan'
export const boothUnits = { ft: 12, in: 1, cm: 1 / 2.54, m: 100 / 2.54 }
export const emptyBooth = (): BoothDocument => ({
  name: 'Untitled booth',
  width: 120,
  depth: 120,
  unit: 'ft',
  notes: '',
  items: [],
  aisle: null,
  sides: { front: 'Front · aisle', back: 'Back', left: 'Left', right: 'Right' },
})

const preset = (
  type: string,
  label: string,
  width: number,
  depth: number,
  color: string,
  shape: BoothPreset['shape'] = 'rectangle',
): BoothPreset => ({ type, label, width, depth, color, shape })
export const boothPresets = [
  preset('table', 'Rectangle table', 72, 30, '#c8ae87'),
  preset('round-table', 'Round table', 36, 36, '#c8ae87', 'circle'),
  preset('folding-table', 'Folding table', 48, 24, '#c8ae87', 'rounded'),
  preset('rack', 'Rack', 36, 18, '#a7ad88'),
  preset('shelf', 'Shelf', 36, 14, '#a7ad88'),
  preset('grid-wall', 'Grid wall', 36, 4, '#a7ad88'),
  preset('canopy-leg', 'Canopy leg', 6, 6, '#9d9a85', 'circle'),
  preset('sign', 'Sign', 18, 10, '#e5ba8e'),
  preset('banner', 'Banner', 48, 4, '#e5ba8e'),
  preset('chair', 'Chair', 20, 20, '#b8a2ad', 'rounded'),
  preset('crate', 'Crate / storage', 24, 16, '#b89b83'),
  preset('checkout', 'Checkout', 36, 24, '#9bbcb3'),
  preset('card-reader', 'Card reader', 8, 5, '#9bbcb3', 'rounded'),
  preset('power', 'Power', 9, 9, '#edca76'),
  preset('vehicle', 'Vehicle', 180, 72, '#a7b7c4', 'rounded'),
  preset('custom', 'Custom item', 24, 18, '#acc29a'),
]
export const roundBooth = (value: number) => Math.round(value * 10000) / 10000
export const boothAngle = (value: number) =>
  roundBooth(((value % 360) + 360) % 360) % 360
export const snapBooth = (value: number, step: number) =>
  step ? roundBooth(Math.round(value / step) * step) : roundBooth(value)
export const boothGrid = (unit: BoothDocument['unit']) =>
  unit === 'ft' || unit === 'in' ? 12 : 25 / 2.54
export function boothSize(value: number, unit: BoothDocument['unit']) {
  return `${Number((value / boothUnits[unit]).toFixed(2))} ${unit}`
}
export function rotateBooth(point: BoothPoint, degrees: number): BoothPoint {
  const radians = (degrees * Math.PI) / 180
  const cosine = Math.cos(radians),
    sine = Math.sin(radians)
  return {
    x: point.x * cosine - point.y * sine,
    y: point.x * sine + point.y * cosine,
  }
}
export function boothCorner(item: BoothPreview, side = 1) {
  const delta = rotateBooth(
    { x: (side * item.width) / 2, y: (side * item.depth) / 2 },
    item.rotation,
  )
  return { x: item.x + delta.x, y: item.y + delta.y }
}
export function resizeBoothItem(
  item: BoothItem,
  pointer: BoothPoint,
  step: number,
) {
  const anchor = boothCorner(item, -1)
  const delta = rotateBooth(
    { x: pointer.x - anchor.x, y: pointer.y - anchor.y },
    -item.rotation,
  )
  const width = Math.max(0.25, Math.min(6000, snapBooth(delta.x, step)))
  const depth = Math.max(0.25, Math.min(6000, snapBooth(delta.y, step)))
  const center = rotateBooth({ x: width / 2, y: depth / 2 }, item.rotation)
  return {
    ...item,
    width,
    depth,
    x: Math.max(-12000, Math.min(12000, roundBooth(anchor.x + center.x))),
    y: Math.max(-12000, Math.min(12000, roundBooth(anchor.y + center.y))),
  }
}
export const boothRadius = (width: number, depth: number) =>
  Math.min(width, depth) * 0.2
export function boothPolygon(item: BoothPreview): BoothPoint[] {
  const halfWidth = item.width / 2,
    halfDepth = item.depth / 2
  const corners = [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ]
  const radius = boothRadius(item.width, item.depth)
  const outline =
    item.shape === 'circle'
      ? Array.from({ length: 32 }, (_, index) => {
          const angle = (index / 32) * 2 * Math.PI
          return {
            x: Math.cos(angle) * halfWidth,
            y: Math.sin(angle) * halfDepth,
          }
        })
      : corners.flatMap(([horizontal, vertical], index) =>
          item.shape === 'rounded'
            ? Array.from({ length: 7 }, (_, segment) => {
                const angle = ((index + segment / 6) * Math.PI) / 2
                return {
                  x:
                    horizontal * (halfWidth - radius) +
                    Math.cos(angle) * radius,
                  y: vertical * (halfDepth - radius) + Math.sin(angle) * radius,
                }
              })
            : [{ x: horizontal * halfWidth, y: vertical * halfDepth }],
        )
  return outline.map((point) => {
    const moved = rotateBooth(point, item.rotation)
    return { x: moved.x + item.x, y: moved.y + item.y }
  })
}
export function boothBounds(points: BoothPoint[]) {
  return {
    left: Math.min(...points.map((point) => point.x)),
    right: Math.max(...points.map((point) => point.x)),
    top: Math.min(...points.map((point) => point.y)),
    bottom: Math.max(...points.map((point) => point.y)),
  }
}
export function boothPolygonsOverlap(
  first: BoothPoint[],
  second: BoothPoint[],
) {
  for (const shape of [first, second]) {
    for (const [index, point] of shape.entries()) {
      const next = shape[(index + 1) % shape.length]
      const normalX = next.y - point.y,
        normalY = point.x - next.x
      let firstMin = Infinity,
        firstMax = -Infinity,
        secondMin = Infinity,
        secondMax = -Infinity
      for (const vertex of first) {
        const projection = vertex.x * normalX + vertex.y * normalY
        firstMin = Math.min(firstMin, projection)
        firstMax = Math.max(firstMax, projection)
      }
      for (const vertex of second) {
        const projection = vertex.x * normalX + vertex.y * normalY
        secondMin = Math.min(secondMin, projection)
        secondMax = Math.max(secondMax, projection)
      }
      if (firstMax <= secondMin + 1e-7 || secondMax <= firstMin + 1e-7)
        return false
    }
  }
  return true
}
export function boothWarnings(document: BoothDocument) {
  const overlap = new Set<string>(),
    outside = new Set<string>()
  const shapes = document.items
    .map((item) => {
      const polygon = boothPolygon(item),
        bounds = boothBounds(polygon)
      if (
        bounds.left < -0.01 ||
        bounds.top < -0.01 ||
        bounds.right > document.width + 0.01 ||
        bounds.bottom > document.depth + 0.01
      )
        outside.add(item.id)
      return { id: item.id, polygon, ...bounds }
    })
    .sort((first, second) => first.left - second.left)
  for (const [index, first] of shapes.entries()) {
    for (let other = index + 1; other < shapes.length; other++) {
      const second = shapes[other]
      if (second.left >= first.right) break
      if (
        second.top >= first.bottom ||
        second.bottom <= first.top ||
        (overlap.has(first.id) && overlap.has(second.id))
      )
        continue
      if (!boothPolygonsOverlap(first.polygon, second.polygon)) continue
      overlap.add(first.id)
      overlap.add(second.id)
    }
  }
  return { overlap, outside }
}
