import { launchFeatures, type FeatureId, type PlanId } from './launch-plans'
import { featureGroups, featurePresentation } from './plan-presentation'

const hiddenRows: readonly FeatureId[] = [
  'security',
  'accountEmail',
  'invitations',
  'sharedAccess',
]

export const pricingGroups = featureGroups.map((group) => ({
  ...group,
  features: group.features.filter((id) => !hiddenRows.includes(id)),
}))

export const pricingFootnotes = [
  'The 5 recipe, 5 product and 10 stock-tracked item caps apply to Free test ovens and ovens that fall back to Free after paid coverage ends.',
  'Free test ovens require tracked ingredients and packaging to complete a batch; other batch requirements still apply.',
  'Standard label access varies by setup; the Free test oven does not support label export.',
  'Receipt and vendor matching are available, but purchase orders are not part of this workflow.',
  'Fabric uses length or precut counts; other materials require verified unit conversions.',
  'New recipe imports are limited to 20 per hour and 100 active drafts per business.',
]

const futureRows: Partial<Record<FeatureId, string>> = {
  multiBatchPlanning: 'Individual batch planning is available today.',
  consolidatedRequirements: 'Requirements are available for individual runs.',
  periodComparisons: '',
  resaleMerchandise:
    'Size and color are recorded as text on a single product today.',
  salesIntegration: '',
}

type PricingCell = {
  status: string
  text: string
  note: string
  footnote?: number
  checkOnly?: boolean
}

export function pricingCell(plan: PlanId, id: FeatureId): PricingCell {
  const cell = featurePresentation(plan, id)
  const feature = launchFeatures.find((entry) => entry.id === id)!
  const available = (feature.plans as readonly PlanId[]).includes(plan)

  if (
    id === 'basicProductWorkflows' &&
    (plan === 'mixing-bowl' || plan === 'bakers-bench')
  )
    return { status: 'planned', text: 'Coming soon', note: '' }

  if (available && Object.hasOwn(futureRows, id))
    return {
      status: 'planned',
      text: 'Coming soon',
      note: futureRows[id] || '',
    }

  if (plan === 'free') {
    if (id === 'recipeCosting' || id === 'productPricing' || id === 'inventory')
      return {
        status: 'implemented',
        text: 'Included',
        note: '',
        footnote: 1,
        checkOnly: true,
      }
    if (id === 'production') return { ...cell, footnote: 2 }
    if (id === 'standardLabels') return { ...cell, footnote: 3 }
  }

  if (available && id === 'resalePurchasing')
    return { ...cell, note: '', footnote: 4 }
  if (available && id === 'craftUnits')
    return { ...cell, note: '', footnote: 5 }
  if (available && id === 'basicProductWorkflows')
    return {
      ...cell,
      note: plan === 'cottage-kitchen' ? 'Handmade goods only.' : '',
    }

  return cell
}

/** Display data only. Keep these draft terms out of plan IDs and checkout. */
export const mergedPricingLimits = [
  { label: 'Recipes', free: 25, merged: 100 },
  { label: 'Products', free: 25, merged: 100 },
  { label: 'Stock-tracked inventory items', free: 25, merged: 100 },
  { label: 'Ingredients & packaging items', free: 100, merged: 100 },
] as const

const maturityRank: Record<string, number> = {
  excluded: 0,
  launch_review: 0,
  planned: 1,
  needs_refinement: 2,
  implemented: 3,
}

export function mergedPricingCell(id: FeatureId) {
  const mixingBowl = pricingCell('mixing-bowl', id)
  const bakersBench = pricingCell('bakers-bench', id)
  return maturityRank[mixingBowl.status] > maturityRank[bakersBench.status]
    ? mixingBowl
    : bakersBench
}

export function canPreviewMergedPricing(
  context: string | undefined,
  hostname: string,
) {
  return (
    context === 'deploy-preview' ||
    (context === 'dev' &&
      ['localhost', '127.0.0.1', '[::1]'].includes(hostname))
  )
}
