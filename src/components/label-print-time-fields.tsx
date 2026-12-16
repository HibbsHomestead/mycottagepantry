import {
  parseLabelWeight,
  scaleWeightReaders,
  usesPrintBindings,
  weightJobs,
  type PrintValues,
} from '@/lib/label-print-values'
import type { LabelDocument } from '@/lib/label-studio'
import './label-print-time-fields.css'
import { labelSide, labelSides } from '@/lib/label-sets'

export type PrintTimeState = {
  packedDate: string
  weightMode: 'same' | 'list'
  weight: string
  weightList: string
}
export const blankPrintTime = (): PrintTimeState => ({ packedDate: '', weightMode: 'same', weight: '', weightList: '' })

export function documentPrintUses(doc?: LabelDocument | null) {
  if (!doc) return { dates: false, packed: false, weight: false }
  return usesPrintBindings(labelSides(doc).flatMap((side) => labelSide(doc, side).elements))
}

/**
 * One output job per distinct consecutive weight. A label without live
 * print fields always gets a single job with the chosen copies.
 */
export function printTimeJobs(doc: LabelDocument | null | undefined, state: PrintTimeState, copies: number): { copies: number; printValues: PrintValues }[] {
  const uses = documentPrintUses(doc)
  const packedDate = uses.packed && state.packedDate ? state.packedDate : undefined
  if (uses.weight && state.weightMode === 'list') {
    const jobs = weightJobs(state.weightList.split(/[\n,]+/))
    if (jobs.length) return jobs.map((job) => ({ copies: job.copies, printValues: { packedDate, weight: job.weight } }))
  }
  return [{ copies, printValues: { packedDate, weight: uses.weight && state.weight.trim() ? state.weight.trim() : undefined } }]
}

export function printTimeError(doc: LabelDocument | null | undefined, state: PrintTimeState) {
  const uses = documentPrintUses(doc)
  if (!uses.weight) return ''
  const weights = state.weightMode === 'list' ? state.weightList.split(/[\n,]+/).map((w) => w.trim()).filter(Boolean) : [state.weight.trim()].filter(Boolean)
  if (state.weightMode === 'list' && !weights.length) return 'Enter at least one weight, one per label.'
  const bad = weights.find((w) => parseLabelWeight(w) == null)
  return bad ? `“${bad}” is not a weight. Use a number in ounces, or add g, oz or lb.` : ''
}

/** Print-time date and weight inputs. Renders nothing for labels without live print fields. */
export function LabelPrintTimeFields({
  doc,
  value,
  onChange,
  defaultWeight,
  today,
}: {
  doc?: LabelDocument | null
  value: PrintTimeState
  onChange: (next: PrintTimeState) => void
  defaultWeight: string
  today: string
}) {
  const uses = documentPrintUses(doc)
  if (!uses.packed && !uses.weight) return null
  const count = weightJobs(value.weightList.split(/[\n,]+/)).reduce((sum, job) => sum + job.copies, 0)
  const error = printTimeError(doc, value)
  // Scale input plugs in through scaleWeightReaders; none is registered yet.
  const readers = scaleWeightReaders.filter((reader) => reader.available())
  return (
    <fieldset className="label-print-time">
      <legend>Filled in at print</legend>
      {uses.packed && (
        <label>
          Packed date
          <input type="date" value={value.packedDate || today} onChange={(event) => onChange({ ...value, packedDate: event.target.value })} />
        </label>
      )}
      {uses.weight && (
        <>
          <div className="label-print-time-mode" role="radiogroup" aria-label="Weight">
            <label><input type="radio" name="label-weight-mode" checked={value.weightMode === 'same'} onChange={() => onChange({ ...value, weightMode: 'same' })} /> Same weight</label>
            <label><input type="radio" name="label-weight-mode" checked={value.weightMode === 'list'} onChange={() => onChange({ ...value, weightMode: 'list' })} /> Weight list</label>
          </div>
          {value.weightMode === 'same' ? (
            <label>
              Weight
              <input inputMode="decimal" value={value.weight} placeholder={defaultWeight || 'e.g. 12.5 or 354 g'} onChange={(event) => onChange({ ...value, weight: event.target.value })} />
              <small>Blank uses the product net weight{defaultWeight ? ` (${defaultWeight})` : ''}. A plain number is ounces.</small>
            </label>
          ) : (
            <label>
              Weights, one per label
              <textarea rows={4} value={value.weightList} placeholder={'12.4\n12.6\n352 g'} onChange={(event) => onChange({ ...value, weightList: event.target.value })} />
              <small>{count ? `Prints ${count} label${count === 1 ? '' : 's'}, each with its own weight.` : 'A plain number is ounces.'}</small>
            </label>
          )}
          {readers.map((reader) => (
            <button key={reader.name} type="button" className="btn secondary" onClick={async () => onChange({ ...value, weight: await reader.read() })}>
              Read from {reader.name}
            </button>
          ))}
          {error && <p className="error-text" role="alert">{error}</p>}
        </>
      )}
    </fieldset>
  )
}
