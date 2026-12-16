import { formatNetWeight, gramsPerWeightOunce } from './net-weight'

/**
 * Live label fields that fill at print time. They only affect designs that
 * use one of these bindings; every other label prints exactly as before.
 */
export const printDateBindings = ['print.today', 'print.packedDate', 'print.bestBy'] as const
export const printWeightBinding = 'print.weight'
export const printBindings = [...printDateBindings, printWeightBinding] as const
export const printBindingNames: Record<string, string> = {
  'print.today': "Today's date (at print)",
  'print.packedDate': 'Packed date (at print)',
  'print.bestBy': 'Best by (packed date + product days)',
  'print.weight': 'Weight (at print)',
}

export const labelDateFormats = {
  short: 'Dec 15, 2026',
  us: '12/15/2026',
  dmy: '15/12/2026',
  iso: '2026-12-15',
  long: 'December 15, 2026',
  monthYear: 'Dec 2026',
} as const
export type LabelDateFormat = keyof typeof labelDateFormats

const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const isoDate = /^(\d{4})-(\d{2})-(\d{2})$/

/** Calendar dates are formatted from their parts, never through timezone parsing. */
export function formatLabelDate(value: string, format: LabelDateFormat = 'short') {
  const match = isoDate.exec(value || '')
  if (!match) return value || ''
  const [, y, m, d] = match
  const month = months[Number(m) - 1] || ''
  switch (format) {
    case 'iso': return value
    case 'us': return `${m}/${d}/${y}`
    case 'dmy': return `${d}/${m}/${y}`
    case 'long': return `${month} ${Number(d)}, ${y}`
    case 'monthYear': return `${month.slice(0, 3)} ${y}`
    default: return `${month.slice(0, 3)} ${Number(d)}, ${y}`
  }
}

export function addDays(value: string, days: number) {
  const match = isoDate.exec(value)
  if (!match) return ''
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days))
  return date.toISOString().slice(0, 10)
}

/** Whole days 0–3650; anything else means "not set". */
export function bestByDays(value: unknown) {
  const days = Number(value)
  return value !== '' && value != null && Number.isInteger(days) && days >= 0 && days <= 3650 ? days : undefined
}

/**
 * Parses a typed weight. A bare number is read in ounces (the product net
 * weight unit); "g", "oz" and "lb" are converted. Returns ounces or null.
 */
export function parseLabelWeight(text: string): number | null {
  const match = /^\s*(\d+(?:\.\d+)?|\.\d+)\s*(oz|ounces?|g|grams?|lb|lbs|pounds?)?\.?\s*$/i.exec(text || '')
  if (!match) return null
  const amount = Number(match[1])
  const unit = (match[2] || 'oz').toLowerCase()
  const ounces = unit.startsWith('g') ? amount / gramsPerWeightOunce : unit.startsWith('l') || unit.startsWith('p') ? amount * 16 : amount
  return Number.isFinite(ounces) && ounces > 0 ? Math.round(ounces * 100) / 100 : null
}

export type PrintValues = {
  /** Packed date, yyyy-mm-dd. Defaults to today. */
  packedDate?: string
  /** Typed weight for this label, e.g. "12.4", "352 g". Blank keeps the product net weight. */
  weight?: string
}

/** Values every resolved label gets so the editor preview shows real dates. */
export function defaultPrintValues(today: string, product?: Record<string, unknown>, netWeight = '') {
  const days = bestByDays(product?.bestByDays)
  return {
    'print.today': today,
    'print.packedDate': today,
    'print.bestBy': days === undefined ? '' : addDays(today, days),
    'print.weight': netWeight,
  }
}

/** Validates client input for the server; throws a user-facing message. */
export function validatePrintValues(input: unknown): PrintValues {
  if (input == null) return {}
  if (typeof input !== 'object') throw new Error('Invalid print-time values.')
  const { packedDate, weight } = input as Record<string, unknown>
  const result: PrintValues = {}
  if (packedDate !== undefined && packedDate !== '') {
    if (typeof packedDate !== 'string' || !isoDate.test(packedDate) || !addDays(packedDate, 0))
      throw new Error('Choose a valid packed date.')
    result.packedDate = packedDate
  }
  if (weight !== undefined && weight !== '') {
    if (typeof weight !== 'string' || weight.length > 40 || parseLabelWeight(weight) == null)
      throw new Error('Enter each weight as a number in ounces, or with g, oz or lb.')
    result.weight = weight
  }
  return result
}

/** Applies print-time values to a resolved label snapshot (client preview and server job alike). */
export function applyPrintValues<T extends { values: Record<string, string>; bestByDays?: number }>(data: T, input: PrintValues = {}): T {
  const values = { ...data.values }
  if (input.packedDate) {
    values['print.packedDate'] = input.packedDate
    values['print.bestBy'] = data.bestByDays === undefined ? '' : addDays(input.packedDate, data.bestByDays)
  }
  if (input.weight) {
    const ounces = parseLabelWeight(input.weight)
    if (ounces != null) values['print.weight'] = formatNetWeight(ounces)
  }
  return { ...data, values }
}

/** Groups a weight list into print jobs, keeping order; identical neighbours share one job. */
export function weightJobs(weights: string[]) {
  const jobs: { weight: string; copies: number }[] = []
  for (const weight of weights.map((w) => w.trim()).filter(Boolean)) {
    const last = jobs.at(-1)
    if (last && last.weight === weight) last.copies++
    else jobs.push({ weight, copies: 1 })
  }
  return jobs
}

export function usesPrintBindings(elements: { binding?: string; hidden?: boolean }[]) {
  const used = new Set(elements.filter((e) => !e.hidden && e.binding).map((e) => e.binding!))
  return {
    dates: printDateBindings.some((binding) => used.has(binding)),
    packed: used.has('print.packedDate') || used.has('print.bestBy'),
    weight: used.has(printWeightBinding),
  }
}

/**
 * Future scale input plugs in here. A reader returns a weight string the
 * typed weight field accepts (e.g. "352 g"). None is registered today, so
 * the label print screen shows a normal typed weight field.
 */
export type ScaleWeightReader = {
  name: string
  available: () => boolean
  read: () => Promise<string>
}
export const scaleWeightReaders: ScaleWeightReader[] = []
