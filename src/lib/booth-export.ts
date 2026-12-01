import { PDFDocument, StandardFonts } from 'pdf-lib'
import {
  boothBounds,
  boothGrid,
  boothPolygon,
  boothRadius,
  boothSides,
  boothSize,
  type BoothDocument,
} from './booth-layout'
import { csv } from './domain'

export const boothPaper = { letter: [792, 612], a4: [841.89, 595.28] } as const
export type BoothExportOptions = {
  paper: keyof typeof boothPaper
  portrait: boolean
  scaleLabel: boolean
  checklist: boolean
  scale: number | null
}
export type BoothReferenceName = (
  reference: NonNullable<BoothDocument['items'][number]['reference']>,
) => string

export function boothPage(
  document: BoothDocument,
  options: BoothExportOptions,
) {
  const [long, short] = boothPaper[options.paper]
  const [width, height] = options.portrait ? [short, long] : [long, short]
  const bounds = boothBounds([
    { x: 0, y: 0 },
    { x: document.width, y: document.depth },
    ...document.items.flatMap(boothPolygon),
    ...(document.aisle || []),
  ])
  const minimum = Math.ceil(
    Math.max(
      ((bounds.right - bounds.left) * 72) / (width - 112),
      ((bounds.bottom - bounds.top) * 72) / (height - 160),
    ),
  )
  const denominator = options.scale ?? Math.max(5, Math.ceil(minimum / 5) * 5)
  if (!Number.isFinite(denominator) || denominator < minimum)
    throw new Error(
      `This layout needs a scale of 1:${minimum} or smaller to fit the page.`,
    )
  return {
    width,
    height,
    denominator,
    unit: 72 / denominator,
    left: 56 - (bounds.left * 72) / denominator,
    top: 83 - (bounds.top * 72) / denominator,
    bottom: 83 + ((bounds.bottom - bounds.top) * 72) / denominator,
  }
}

export function boothChecklist(
  document: BoothDocument,
  referenceName: BoothReferenceName,
) {
  return document.items.map(
    (item) =>
      [
        item.label,
        `${boothSize(item.width, document.unit)} × ${boothSize(item.depth, document.unit)}`,
        `${item.rotation}°`,
        item.reference ? referenceName(item.reference) : '',
        item.count,
        item.notes,
      ] as const,
  )
}
export function boothChecklistCsv(
  document: BoothDocument,
  referenceName: BoothReferenceName,
) {
  const protect = (field: string | number) =>
    typeof field === 'string' && /^[\s]*[=+\-@]/.test(field)
      ? `'${field}`
      : field
  return csv(
    boothChecklist(document, referenceName).map(
      ([label, dimensions, rotation, attachment, count, notes]) => ({
        'Display item': protect(label),
        Dimensions: dimensions,
        Rotation: rotation,
        Attachment: protect(attachment),
        'Planned quantity': count,
        Notes: protect(notes),
      }),
    ),
  )
}

export function paintBoothPage(
  layout: BoothDocument,
  options: BoothExportOptions,
  referenceName: BoothReferenceName,
) {
  const page = boothPage(layout, options)
  const { width, height, unit, left, top, denominator } = page
  const canvas = document.createElement('canvas')
  const pixels = 216 / 72
  canvas.width = Math.round(width * pixels)
  canvas.height = Math.round(height * pixels)
  const context = canvas.getContext('2d')!
  context.scale(pixels, pixels)
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, width, height)
  context.fillStyle = '#242b21'
  context.font = 'bold 20px Georgia'
  context.fillText(layout.name, 32, 34, width - 64)
  context.font = '10px sans-serif'
  context.fillText(
    `Booth: ${boothSize(layout.width, layout.unit)} × ${boothSize(layout.depth, layout.unit)}${options.scaleLabel ? `  /  Scale 1:${denominator} · print at 100%` : ''}`,
    32,
    51,
  )
  const run = layout.width * unit,
    rise = layout.depth * unit
  const grid = boothGrid(layout.unit)
  context.strokeStyle = '#e2e7df'
  context.lineWidth = 0.4
  context.beginPath()
  const spaced = grid * Math.max(1, Math.ceil(3 / (grid * unit)))
  for (let value = spaced; value < layout.width; value += spaced) {
    context.moveTo(left + value * unit, top)
    context.lineTo(left + value * unit, top + rise)
  }
  for (let value = spaced; value < layout.depth; value += spaced) {
    context.moveTo(left, top + value * unit)
    context.lineTo(left + run, top + value * unit)
  }
  context.stroke()
  context.strokeStyle = '#303b30'
  context.lineWidth = 1
  context.strokeRect(left, top, run, rise)
  context.save()
  for (const [index, item] of layout.items.entries()) {
    context.save()
    context.translate(left + item.x * unit, top + item.y * unit)
    context.rotate((item.rotation * Math.PI) / 180)
    const wide = item.width * unit,
      deep = item.depth * unit
    context.beginPath()
    if (item.shape === 'circle')
      context.ellipse(0, 0, wide / 2, deep / 2, 0, 0, Math.PI * 2)
    else if (item.shape === 'rounded')
      context.roundRect(
        -wide / 2,
        -deep / 2,
        wide,
        deep,
        boothRadius(wide, deep),
      )
    else context.rect(-wide / 2, -deep / 2, wide, deep)
    context.fillStyle = item.color
    context.fill()
    context.lineWidth = 0.65
    context.stroke()
    if (wide >= 9 && deep >= 7) {
      context.fillStyle = '#141914'
      context.fillRect(-wide / 2, -4, wide, 8)
      context.fillStyle = '#ffffff'
      context.font = '6px sans-serif'
      context.textAlign = 'center'
      context.fillText(`${index + 1}. ${item.label}`, 0, 2, wide - 2)
    }
    context.restore()
  }
  if (layout.aisle) {
    const [first, second] = layout.aisle
    context.strokeStyle = '#3b4965'
    context.setLineDash([3, 2])
    context.beginPath()
    context.moveTo(left + first.x * unit, top + first.y * unit)
    context.lineTo(left + second.x * unit, top + second.y * unit)
    context.stroke()
  }
  context.restore()
  context.fillStyle = '#303b30'
  context.font = '8px sans-serif'
  boothSides.forEach((side, index) => {
    const labels = [
      [left, top + rise + 14],
      [left, top - 8],
      [7, top + rise / 2],
      [left + run + 5, top + rise / 2],
    ]
    context.fillText(
      layout.sides[side],
      labels[index][0],
      labels[index][1],
      index < 2 ? width - left - 30 : 44,
    )
  })
  const aisle = layout.aisle
  const measure = aisle
    ? ` · Aisle: ${boothSize(Math.hypot(aisle[1].x - aisle[0].x, aisle[1].y - aisle[0].y), layout.unit)}`
    : ''
  const legendAt = Math.max(page.bottom + 29, 135)
  context.fillText(
    `Grid spacing: ${boothSize(spaced, layout.unit)}${measure}`,
    left,
    legendAt,
  )
  if (options.checklist) {
    const lines = boothChecklist(layout, referenceName)
    const available = Math.max(0, Math.floor((height - legendAt - 32) / 11))
    context.font = 'bold 8px sans-serif'
    context.fillText('SETUP LIST', left, legendAt + 15)
    context.font = '8px sans-serif'
    const visible =
      lines.length > available ? Math.max(0, available - 1) : available
    lines
      .slice(0, visible)
      .forEach(([label, size, rotation, reference, count], index) =>
        context.fillText(
          `${index + 1}. ${label}  ·  ${size}  ·  ${rotation}${reference ? `  ·  ${reference} (${count})` : ''}`,
          left,
          legendAt + 27 + index * 11,
          width - left - 25,
        ),
      )
    if (lines.length > visible)
      context.fillText(
        `+ ${lines.length - visible} more; see the full checklist.`,
        left,
        legendAt + 27 + visible * 11,
      )
  }
  return { canvas, ...page }
}

function withPhysicalResolution(png: Uint8Array, dpi: number) {
  const chunk = new Uint8Array(21),
    view = new DataView(chunk.buffer)
  const density = Math.round(dpi / 0.0254)
  view.setUint32(0, 9)
  chunk.set([112, 72, 89, 115], 4)
  view.setUint32(8, density)
  view.setUint32(12, density)
  chunk[16] = 1
  let crc = 0xffffffff
  for (const byte of chunk.slice(4, 17)) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit++)
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  view.setUint32(17, (crc ^ 0xffffffff) >>> 0)
  const chunks = [png.slice(0, 33), chunk]
  for (let offset = 33; offset < png.length;) {
    const length =
      new DataView(png.buffer, png.byteOffset + offset).getUint32(0) + 12
    if (String.fromCharCode(...png.slice(offset + 4, offset + 8)) !== 'pHYs')
      chunks.push(png.slice(offset, offset + length))
    offset += length
  }
  return new Blob(chunks as BlobPart[], { type: 'image/png' })
}

export async function exportBooth(
  layout: BoothDocument,
  options: BoothExportOptions,
  referenceName: BoothReferenceName,
  type: 'png' | 'pdf',
) {
  const { canvas, width, height } = paintBoothPage(
    layout,
    options,
    referenceName,
  )
  const image = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (result) =>
        result
          ? resolve(result)
          : reject(new Error('Could not render the floor plan.')),
      'image/png',
    ),
  )
  if (type === 'png')
    return withPhysicalResolution(
      new Uint8Array(await image.arrayBuffer()),
      216,
    )
  const pdf = await PDFDocument.create()
  const diagram = pdf.addPage([width, height])
  diagram.drawImage(await pdf.embedPng(await image.arrayBuffer()), {
    x: 0,
    y: height - canvas.height / 3,
    width: canvas.width / 3,
    height: canvas.height / 3,
  })
  const lines = boothChecklist(layout, referenceName)
  if (options.checklist && lines.length) {
    const font = await pdf.embedFont(StandardFonts.Helvetica)
    const printable = (value: string) =>
      Array.from(value)
        .map((character) => {
          try {
            font.encodeText(character)
            return character
          } catch {
            return '?'
          }
        })
        .join('')
    const perPage = Math.floor((height - 85) / 25)
    for (let offset = 0; offset < lines.length; offset += perPage) {
      const sheet = pdf.addPage([width, height])
      sheet.drawText('Booth setup checklist', {
        x: 30,
        y: height - 37,
        size: 16,
        font,
      })
      lines
        .slice(offset, offset + perPage)
        .forEach(([label, size, rotation, reference, count, notes], index) => {
          const line = printable(
            `${offset + index + 1}. ${label} | ${size} | ${rotation}${reference ? ` | ${reference} (${count})` : ''}${notes ? ` | ${notes.length > 80 ? `${notes.slice(0, 77)}…` : notes}` : ''}`,
          ).replace(/[\r\n]/g, ' ')
          sheet.drawText(line, {
            x: 30,
            y: height - 65 - index * 25,
            size: 9,
            font,
            maxWidth: width - 60,
            lineHeight: 10,
          })
        })
    }
  }
  return new Blob([(await pdf.save()) as BlobPart], {
    type: 'application/pdf',
  })
}
