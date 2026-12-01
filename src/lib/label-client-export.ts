import { labelFontMetrics } from './label-font-metrics'
import { libraryArtwork, withLibraryArtwork } from './artwork-library'
import {
  type LabelFont,
  fontFileUrl,
  fontFaceKey,
  labelFontFailure,
} from './label-font-catalog'
import {
  labelFonts,
  elementVisible,
  labelTextElementName,
  labelTextRuns,
  type LabelData,
  type LabelDocument,
} from './label-studio'
import type { Item } from './domain'

export async function fetchLabelFont(
  key: string,
  metrics = false,
  signal?: AbortSignal,
) {
  const url = fontFileUrl(key)
  let response: Response
  try {
    response = await fetch(url + (metrics ? '&metrics=1&layout=2' : ''), {
      signal,
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new Error(
      'The font request did not reach the site. Check the connection and retry.',
    )
  }
  if (!response.ok) {
    const details = await response.json().catch(() => undefined)
    throw new Error(
      typeof details?.error === 'string'
        ? details.error
        : `The font request returned HTTP ${response.status}.`,
    )
  }
  return response
}

export async function loadLabelFontMetrics(font: LabelFont, bold: boolean) {
  const key = fontFaceKey(font, bold)
  const cached = labelFontMetrics[key]
  if (cached?.__ascent) {
    labelFontMetrics[font.name + (bold ? '-bold' : '')] = cached
    return false
  }
  const response = await fetchLabelFont(
    key,
    true,
    AbortSignal.timeout(25000),
  ).catch((error) => {
    if ((error as Error).name === 'TimeoutError')
      throw new Error('The font service did not respond within 25 seconds.')
    throw error
  })
  const metrics = await response.json().catch(() => null)
  if (
    typeof metrics?.__ascent !== 'number' ||
    typeof metrics?.__descent !== 'number'
  )
    throw new Error('The font service did not return valid layout metrics.')
  labelFontMetrics[key] = metrics
  labelFontMetrics[font.name + (bold ? '-bold' : '')] = metrics
  return true
}
/** Load real custom/online font advances before laying out a saved auto-fit design. */
export async function loadLabelFitMetrics(
  d: LabelDocument,
  data: LabelData,
  customFonts: LabelFont[] = [],
) {
  let changed = false
  const elements = [...d.elements, ...(d.back?.elements || [])].filter(
    (element) => element.autoFit && elementVisible(element, data),
  )
  const fonts = [...labelFonts, ...customFonts]
  for (const element of elements) {
    const runs = labelTextRuns(element, data)
    if (!runs.some((run) => run.text.trim())) continue
    for (const run of runs) {
      const font = fonts.find((entry) => entry.name === run.font)
      if (!font || font.source === 'bundled' || !run.text) continue
      try {
        changed =
          (await loadLabelFontMetrics(font, run.bold ?? element.bold)) ||
          changed
      } catch (error) {
        throw new Error(
          labelFontFailure(
            font.name,
            labelTextElementName(element),
            (error as Error).message,
          ),
        )
      }
    }
  }
  return changed
}
export async function assetPng(
  asset: Item,
  signal?: AbortSignal,
): Promise<Uint8Array> {
  const original = libraryArtwork(asset.id)
  if (original) {
    const response = await fetch(original.printUrl, { signal })
    if (!response.ok) throw new Error(`Cannot load ${original.name}.`)
    return new Uint8Array(await response.arrayBuffer())
  }
  const r = await fetch(asset.fileUrl, { signal })
  if (!r.ok) throw new Error(`Cannot load ${asset.name}.`)
  const blob = await r.blob(),
    bitmap = await createImageBitmap(blob),
    canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0)
  bitmap.close()
  return new Uint8Array(
    await (
      await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (b) =>
            b ? resolve(b) : reject(new Error('Image could not be decoded.')),
          'image/png',
        ),
      )
    ).arrayBuffer(),
  )
}
export function downloadLabel(bytes: Uint8Array, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type })),
    a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}
const toData = (bytes: Uint8Array) => {
  let s = ''
  for (let i = 0; i < bytes.length; i += 8192)
    s += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(s)
}

export function labelArtworkPreparation(
  assets: Item[],
  customFonts: LabelFont[],
  signal?: AbortSignal,
  share = false,
) {
  const catalog = new Map(
    withLibraryArtwork(assets).map((asset) => [asset.fileUrl, asset]),
  )
  const faces = new Map<string, Promise<string>>()
  const images = new Map<string, Promise<string>>()
  const objectUrls = new Set<string>()
  const names = [...labelFonts, ...customFonts]
  return {
    font(name: string, bold: boolean, element: string) {
      const font = names.find((entry) => entry.name === name)
      if (!font)
        throw new Error(
          labelFontFailure(
            name,
            element,
            'This font is not in the oven’s library.',
          ),
        )
      const weight = bold && font.weights.includes(700) ? 700 : 400
      const key = fontFaceKey(font, weight === 700)
      if (!faces.has(key))
        faces.set(
          key,
          (async () => {
            const response = await fetchLabelFont(key, false, signal)
            const bytes = new Uint8Array(await response.arrayBuffer())
            const format = (
              { OTTO: 'otf', wOFF: 'woff', wOF2: 'woff2' } as Record<
                string,
                string
              >
            )[String.fromCharCode(...bytes.subarray(0, 4))]
            if (
              !format &&
              !(
                bytes[0] === 0 &&
                bytes[1] === 1 &&
                bytes[2] === 0 &&
                bytes[3] === 0
              )
            ) {
              throw new Error(
                'The font service returned data that is not a supported font file.',
              )
            }
            return `@font-face{font-family:${JSON.stringify(name)};src:url(data:font/${format || 'ttf'};base64,${toData(bytes)});font-weight:${weight}}`
          })(),
        )
      return faces.get(key)!.catch((error) => {
        throw new Error(
          labelFontFailure(name, element, (error as Error).message),
        )
      })
    },
    image(url: string) {
      const asset = catalog.get(url)
      if (!asset) return Promise.resolve(url)
      if (!images.has(url))
        images.set(
          url,
          assetPng(asset, signal).then((bytes) => {
            signal?.throwIfAborted()
            if (!share) return 'data:image/png;base64,' + toData(bytes)
            const objectUrl = URL.createObjectURL(
              new Blob([bytes as BlobPart], { type: 'image/png' }),
            )
            objectUrls.add(objectUrl)
            return objectUrl
          }),
        )
      return images.get(url)!
    },
    async css() {
      return (await Promise.all(faces.values())).join('')
    },
    dispose() {
      for (const url of objectUrls) URL.revokeObjectURL(url)
      objectUrls.clear()
    },
  }
}

export async function inlineLabelSvg(
  svg: SVGSVGElement,
  d: LabelDocument,
  assets: Item[],
  customFonts: LabelFont[] = [],
  shared?: ReturnType<typeof labelArtworkPreparation>,
): Promise<SVGSVGElement> {
  const clone = svg.cloneNode(true) as SVGSVGElement
  clone.querySelectorAll('[data-editor-only]').forEach((n) => n.remove())
  clone.setAttribute('width', String((d.width / 72) * 300))
  clone.setAttribute('height', String((d.height / 72) * 300))
  const preparation = shared || labelArtworkPreparation(assets, customFonts)
  const used = [...clone.querySelectorAll('[data-element]')].flatMap(
    (group) => {
      const element = d.elements.find(
        (entry) => entry.id === group.getAttribute('data-element'),
      )
      if (!element || element.type !== 'text') return []
      return [...group.querySelectorAll('text')].flatMap((text) => {
        if (!text.textContent?.trim()) return []
        const runs = [...text.querySelectorAll('tspan[font-family]')]
        return (runs.length ? runs : [text])
          .filter((run) => run.textContent)
          .map((run) => ({
            name: (run.getAttribute('font-family') || element.font).replace(
              /^"|"$/g,
              '',
            ),
            bold:
              (run.getAttribute('font-weight') ||
                text.getAttribute('font-weight')) === '700',
            element: labelTextElementName(element),
          }))
      })
    },
  )
  await Promise.all([
    ...used.map(({ name, bold, element }) =>
      preparation.font(name, bold, element),
    ),
    ...[...clone.querySelectorAll('image')].map(async (image) => {
      const url = image.getAttribute('href')
      if (url) image.setAttribute('href', await preparation.image(url))
    }),
  ])
  if (!shared) {
    const style = document.createElementNS(
      'http://www.w3.org/2000/svg',
      'style',
    )
    style.textContent = await preparation.css()
    clone.prepend(style)
  }
  return clone
}
export async function exportLabelPng(
  svg: SVGSVGElement,
  d: LabelDocument,
  assets: Item[],
  customFonts: LabelFont[] = [],
): Promise<Uint8Array> {
  const clone = await inlineLabelSvg(svg, d, assets, customFonts)
  const url = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(clone)], {
        type: 'image/svg+xml;charset=utf-8',
      }),
    ),
    image = new Image()
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve()
      image.onerror = () =>
        reject(new Error('PNG rendering failed. Try PDF export.'))
      image.src = url
    })
    const canvas = document.createElement('canvas')
    canvas.width = (d.width / 72) * 300
    canvas.height = (d.height / 72) * 300
    canvas.getContext('2d')!.drawImage(image, 0, 0)
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('PNG export failed.'))),
        'image/png',
      ),
    )
    return new Uint8Array(await blob.arrayBuffer())
  } finally {
    URL.revokeObjectURL(url)
  }
}
