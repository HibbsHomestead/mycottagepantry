import { elementText, elementVisible, type LabelData, type LabelDocument, type LabelElement } from './label-studio'
import { labelSide, labelSides } from './label-sets'
import type { Item } from './domain'

export type StillMissingId = 'netWeight' | 'business' | 'disclaimer' | 'ingredients' | 'allergens'
export type StillMissingItem = {
  id: StillMissingId
  label: string
  /** `source`: the saved data is empty or unreviewed. `label`: the data exists but no element shows it. */
  missing: 'source' | 'label'
  /** Dynamic field that places this information on the label. */
  binding?: string
}

const normalize = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase()

/**
 * The short general checklist shown in the Label Studio check panel. It
 * names only the information and gives no legal determination.
 */
export function labelStillMissing(doc: LabelDocument, data: LabelData, product?: Item): StillMissingItem[] {
  const elements = labelSides(doc)
    .flatMap((side) => labelSide(doc, side).elements)
    .filter((e) => e.type === 'text' && elementVisible(e, data))
  const shown = (bindings: string[], text?: (value: string) => boolean) =>
    elements.some((e: LabelElement) =>
      e.binding ? bindings.includes(e.binding) : !!text?.(normalize(elementText(e, data))),
    )
  const value = (key: string) => (data.values[key] || '').trim()
  const contains = (key: string) => (text: string) => !!value(key) && text.includes(normalize(value(key)))
  const items: StillMissingItem[] = []
  const check = (item: Omit<StillMissingItem, 'missing'>, hasValue: boolean, onLabel: boolean) => {
    if (!hasValue) items.push({ ...item, missing: 'source' })
    else if (!onLabel) items.push({ ...item, missing: 'label' })
  }

  check(
    { id: 'netWeight', label: 'Net weight', binding: 'product.netQuantity' },
    !!value('product.netQuantity'),
    shown(['product.netQuantity'], (text) => /\bnet\s*(wt|weight)\b/.test(text) || contains('product.netQuantity')(text)),
  )
  const name = shown(['business.name'], contains('business.name'))
  const address = shown(['business.address'], contains('business.address'))
  check(
    { id: 'business', label: 'Business name and address', binding: name ? 'business.address' : 'business.name' },
    !!value('business.name') && !!value('business.address'),
    name && address,
  )
  const disclaimer = value('business.cottageFoodDisclaimer') || value('business.disclaimer')
  check(
    { id: 'disclaimer', label: 'Cottage-food disclaimer', binding: 'business.cottageFoodDisclaimer' },
    !!disclaimer,
    shown(['business.cottageFoodDisclaimer', 'business.disclaimer'], (text) => !!disclaimer && text.includes(normalize(disclaimer))),
  )
  if (!data.nonFood) {
    check(
      { id: 'ingredients', label: 'Ingredients', binding: 'recipe.ingredients' },
      !!value('recipe.ingredients'),
      shown(['recipe.ingredients'], (text) => text.startsWith('ingredients:')),
    )
    // Reviewed means the baker saved the product's allergen checkboxes (or a
    // still-current review from the earlier allergen workflow).
    if (data.allergenSelection && product && product.workflow !== 'kit' && !product.allergenSelection && data.allergenReview?.status !== 'confirmed')
      items.push({ id: 'allergens', label: 'Allergens reviewed', missing: 'source' })
  }
  return items
}
