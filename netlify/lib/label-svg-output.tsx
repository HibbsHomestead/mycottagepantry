import { labelFontMetrics } from '../../src/lib/label-font-metrics'
import fontkit from '@pdf-lib/fontkit'
import { load } from 'cheerio'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Resvg } from '@resvg/resvg-js'
import { concatTransformationMatrix, PDFDocument } from 'pdf-lib'
import {
  checkPrinterSize,
  pdfPrintMatrix,
  printerSize,
  type PrinterProfile,
} from '../../src/lib/label-printers'
import { calibrationMarkup } from '../../src/lib/label-calibration'
import { readFile, mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { LabelCanvas } from '../../src/components/label-canvas'
import {
  labelFonts,
  elementAssetId,
  elementVisible,
  labelTextRuns,
  labelTextElementName,
  type LabelData,
  type LabelDocument,
} from '../../src/lib/label-studio'
import {
  withLibraryArtwork,
  libraryArtwork,
} from '../../src/lib/artwork-library'
import {
  validateSheet,
  type SheetLayout,
} from '../../src/lib/label-print-layout'
import {
  fontFaceKey,
  labelFontFailure,
  type LabelFont,
} from '../../src/lib/label-font-catalog'
import type { Item } from '../../src/lib/domain'

export async function exportCalibrationPdf(profile: PrinterProfile) {
  const { width, height } = printerSize(profile)
  const png = new Resvg(calibrationMarkup(profile), {
    fitTo: { mode: 'width', value: Math.ceil((width * 300) / 72) },
    font: {
      fontFiles: [resolve('public/label-fonts/dm-sans.ttf')],
      loadSystemFonts: false,
      defaultFontFamily: 'DM Sans',
    },
  })
    .render()
    .asPng()
  const pdf = await PDFDocument.create()
  const page = pdf.addPage([width, height])
  page.drawImage(await pdf.embedPng(png), { x: 0, y: 0, width, height })
  return pdf.save()
}

/** The same SVG used by the editor, rasterized at 300 DPI with explicit fonts/assets. */
export async function exportSvgLabelPdf(
  documents: LabelDocument[],
  data: LabelData,
  assets: Item[],
  layout: SheetLayout,
  loaders: {
    fonts: LabelFont[]
    font: (key: string) => Promise<Uint8Array>
    image: (asset: Item) => Promise<Uint8Array>
  },
  profile?: PrinterProfile,
) {
  if (!documents.length || documents.length > 200)
    throw new Error('Choose 1–200 individual labels per run.')
  const first = documents[0]
  for (const document of documents) {
    if (
      document.width !== first.width ||
      document.height !== first.height ||
      document.round !== first.round
    )
      throw new Error('Different stock sizes require separate print runs.')
    validateSheet(document, layout)
  }
  const pdf = await PDFDocument.create()
  const images = new Map<string, Awaited<ReturnType<typeof pdf.embedPng>>>()
  const available = [...labelFonts, ...loaders.fonts]
  for (const document of documents) {
    const key = JSON.stringify(document)
    if (images.has(key)) continue
    const fontKeys = new Map<string, { name: string; element: string }>()
    for (const element of document.elements.filter(
      (e) => e.type === 'text' && elementVisible(e, data),
    )) {
      for (const run of labelTextRuns(element, data)) {
        const name = run.font
        const font = available.find((f) => f.name === name)
        if (!run.text) continue
        const elementName = labelTextElementName(element)
        if (!font)
          throw new Error(
            labelFontFailure(
              name,
              elementName,
              'This font is not in the oven’s library.',
            ),
          )
        fontKeys.set(fontFaceKey(font, run.bold ?? element.bold), {
          name,
          element: elementName,
        })
      }
    }
    const fontNames = new Map<string, string>()
    const fontBuffers = await Promise.all(
      [...fontKeys].map(async ([key, { name, element }]) => {
        try {
          const bytes = Buffer.from(await loaders.font(key))
          if (
            bytes.length < 4 ||
            !(
              bytes.readUInt32BE(0) === 0x00010000 ||
              bytes.toString('ascii', 0, 4) === 'OTTO'
            )
          )
            throw new Error(
              'This PDF renderer needs a TTF or OTF font. Your design is preserved; use browser printing or PNG for uploaded WOFF/WOFF2 fonts.',
            )
          const face = fontkit.create(bytes)
          const alias = available.find(
            (f) => key === f.file || key === f.file + '-bold',
          )?.name
          if (!face.familyName)
            throw new Error('The selected font has no usable family metadata.')
          if (alias) {
            fontNames.set(alias, face.familyName)
            const metrics: Record<string, number> = {}
            for (const code of face.characterSet)
              metrics[String(code)] =
                face.glyphForCodePoint(code).advanceWidth / face.unitsPerEm
            metrics.__ascent =
              Math.max(face.ascent, face.bbox.maxY) / face.unitsPerEm
            metrics.__descent =
              Math.max(-face.descent, -face.bbox.minY) / face.unitsPerEm
            labelFontMetrics[alias + (key.endsWith('-bold') ? '-bold' : '')] ||=
              metrics
          }
          return bytes
        } catch (error) {
          throw new Error(
            labelFontFailure(name, element, (error as Error).message),
          )
        }
      }),
    )
    const inlined: Item[] = []
    for (const id of new Set(
      document.elements
        .filter((e) => e.type === 'image' && elementVisible(e, data))
        .map((e) => elementAssetId(e, data))
        .filter(Boolean),
    )) {
      const asset = withLibraryArtwork(assets).find((a) => a.id === id)
      if (!asset) throw new Error('Label artwork is unavailable.')
      const original = libraryArtwork(id)
      const bytes = original
        ? await readFile(resolve('public', original.printUrl.slice(1)))
        : await loaders.image(asset)
      inlined.push({
        ...asset,
        fileUrl: `data:image/png;base64,${Buffer.from(bytes).toString('base64')}`,
      })
    }
    const markup = renderToStaticMarkup(
      createElement(LabelCanvas, { document, data, assets: inlined }),
    )
    const xml = load(markup, { xml: true })
    xml('[font-family]').each((_, node) => {
      const name = (xml(node).attr('font-family') || '').replace(/^"|"$/g, '')
      if (fontNames.has(name))
        xml(node).attr('font-family', JSON.stringify(fontNames.get(name)))
    })
    const svg = xml.xml()
    const fontDirectory = await mkdtemp(join(tmpdir(), 'cottage-label-fonts-'))
    try {
      const fontFiles = await Promise.all(
        fontBuffers.map(async (bytes, i) => {
          // mkdtemp already returns an absolute path. Resolving its unknown
          // directory against cwd makes file tracers glob the whole repository
          // for TTF files, including copies inside generated function packages.
          const path = join(fontDirectory, `${i}.ttf`)
          await writeFile(path, bytes)
          return path
        }),
      )
      const rendered = new Resvg(svg, {
        fitTo: {
          mode: 'width',
          value: Math.ceil((document.width / 72) * 300),
        },
        font: { fontFiles, loadSystemFonts: false },
      }).render()
      images.set(key, await pdf.embedPng(rendered.asPng()))
    } finally {
      await rm(fontDirectory, { recursive: true, force: true })
    }
  }
  const sheet = layout.mode === 'sheet'
  const capacity = sheet ? layout.rows * layout.columns : 1
  if (profile) checkPrinterSize(first, profile)
  const media = profile ? printerSize(profile) : first
  for (let start = 0; start < documents.length; start += capacity) {
    const page = pdf.addPage(
      sheet
        ? [layout.pageWidth, layout.pageHeight]
        : [media.width, media.height],
    )
    if (profile)
      page.pushOperators(
        concatTransformationMatrix(...pdfPrintMatrix(first, profile)),
      )
    for (let i = 0; i < Math.min(capacity, documents.length - start); i++) {
      page.drawImage(images.get(JSON.stringify(documents[start + i]))!, {
        x:
          (sheet
            ? layout.margin +
              (i % layout.columns) * (first.width + layout.gutter)
            : 0) + (layout.offsetX || 0),
        y:
          (profile ? first.height : page.getHeight()) -
          first.height -
          (sheet
            ? layout.margin +
              Math.floor(i / layout.columns) * (first.height + layout.gutter)
            : 0) -
          (layout.offsetY || 0),
        width: first.width,
        height: first.height,
      })
    }
  }
  return pdf.save()
}
