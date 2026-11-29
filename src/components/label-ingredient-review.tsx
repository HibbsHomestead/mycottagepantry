import { useState } from 'react'
import type { Workspace } from '@/lib/domain'
import {
  resolveLabelData,
  type LabelData,
  type LabelSource,
} from '@/lib/label-studio'
import {
  majorAllergens,
  type AllergenSelection,
  type MajorAllergen,
} from '@/lib/label-ingredient-review'
import './allergen-checkboxes.css'

export function IngredientModeReview({ preview, value, change }: {
  preview: NonNullable<LabelData['ingredientMerge']>
  value?: string
  change?: (key: string, value: unknown) => void
}) {
  return (
    <div className="label-review-section">
      {change && <label className="field">
        <span>Merge compound ingredients</span>
        <select value={value || ''} onChange={(event) => change('labelIngredientMode', event.target.value || undefined)}>
          <option value="">Default (always for mixes)</option>
          <option value="merged">Always</option>
          <option value="parenthetical">Never</option>
        </select>
      </label>}
      <p>{preview.merged || preview.parenthetical || 'Source statement unavailable.'}</p>
    </div>
  )
}

export type ReviewMutation = (
  action: string,
  table: string,
  data: Record<string, unknown>,
) => Promise<unknown>

export function LabelSourceAllergenReview({
  workspace,
  source,
  data = resolveLabelData(workspace, source),
  mutate,
  showHint = true,
}: {
  workspace: Workspace
  source: LabelSource
  data?: LabelData
  mutate?: ReviewMutation
  showHint?: boolean
}) {
  const [dismissed, setDismissed] = useState('')
  const product = workspace.products.find(
    (entry) => entry.id === (source.kind === 'product' ? source.id : source.productId),
  )
  const selection = data.allergenSelection
  if (!selection || product?.workflow === 'kit') return null
  const names = product ? [product.name, product.flavor, product.variant] : [data.values['product.name']]
  const name = [...new Set(names.filter(Boolean))].join(' · ')
  return <AllergenCheckboxes
    key={JSON.stringify([source, selection.checked, selection.advisory])}
    name={name}
    selection={selection}
    dismissed={dismissed}
    dismiss={setDismissed}
    showHint={showHint}
    save={product && mutate ? async (next) => { await mutate('productAllergenSelection', 'products', { id: product.id, ...next }) } : undefined}
  />
}

function AllergenCheckboxes({ name, selection, dismissed, dismiss, showHint, save }: {
  name: string
  selection: NonNullable<LabelData['allergenSelection']>
  dismissed: string
  dismiss: (hint: string) => void
  showHint: boolean
  save?: (selection: AllergenSelection) => Promise<void>
}) {
  const [checked, setChecked] = useState(selection.checked)
  const [advisory, setAdvisory] = useState(selection.advisory)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const evidenceFor = (allergen: MajorAllergen) => selection.evidence.filter((entry) => entry.allergen === allergen)
  const omitted = majorAllergens.find((allergen) => !checked.includes(allergen) && evidenceFor(allergen).length)
  const hintSource = omitted && evidenceFor(omitted)[0].path.at(-1)
  const hint = omitted && hintSource ? `${omitted} detected in ${hintSource}. Not checked.` : ''
  const dirty = advisory !== selection.advisory || checked.length !== selection.checked.length || checked.some((name) => !selection.checked.includes(name))
  return (
    <fieldset className="label-review-section allergen-checkboxes">
      <legend>{name ? `Major allergens · ${name}` : 'Major allergens'}</legend>
      <div className="allergen-checkbox-grid">
        {majorAllergens.map((allergen) => {
          const paths = evidenceFor(allergen)
          return <div key={allergen} className="allergen-checkbox-option">
            <label><input type="checkbox" checked={checked.includes(allergen)} disabled={!save || saving} onChange={(event) => setChecked(event.target.checked ? [...checked, allergen] : checked.filter((entry) => entry !== allergen))} /> {allergen}</label>
            {paths.length > 0 && <details>
              <summary aria-label={`Why was this suggested? ${allergen}`}>Why was this suggested?</summary>
              <ul>{paths.map(({ path }) => <li key={JSON.stringify(path)}>{path.join(' → ')}</li>)}</ul>
            </details>}
            {showHint && allergen === omitted && hint && hint !== dismissed && <div className="allergen-checkbox-hint" role="status">
              <span>{hint}</span> <button type="button" className="text-button" onClick={() => dismiss(hint)}>Dismiss</button>
            </div>}
          </div>
        })}
      </div>
      <label className="allergen-advisory">Cross-contact advisory (optional)
        <input value={advisory} maxLength={500} disabled={!save || saving} onChange={(event) => setAdvisory(event.target.value)} />
      </label>
      {save && <button type="button" className="btn secondary" disabled={!dirty || saving} onClick={async () => {
        setSaving(true)
        setError('')
        try { await save({ checked, advisory: advisory.trim() }) }
        catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not save allergens.') }
        finally { setSaving(false) }
      }}>{saving ? 'Saving…' : 'Save allergens'}</button>}
      {error && <p role="alert">{error}</p>}
    </fieldset>
  )
}
