import { describe, expect, it } from 'vitest'
import { assortmentLabel } from './assortment-labels'
import { validateLabelRunContent } from './label-sets'
import {
  blankLabel,
  newElement,
  resolveLabelData,
  resolveRecipeAllergens,
} from './label-studio'
import {
  componentSources,
  majorAllergens,
  mergeWeightedIngredients,
  validateAllergenDecisions,
  type AllergenDecisions,
} from './label-ingredient-review'
import {
  confirmFixtureAllergens,
  labelIngredientReviewFixture,
} from '../test/fixtures/label-ingredient-review'
import { mixedPackFixture } from '../test/fixtures/mixed-pack'

const document = {
  ...blankLabel(),
  elements: [newElement('text', '', 'recipe.ingredients')],
}

describe('shared ingredient declaration and allergen review', () => {
  it('expands purchased mixes at their recipe weight and keeps package order without percentages', () => {
    const { workspace, product, mix, recipe } = labelIngredientReviewFixture()
    const source = { kind: 'product', id: product.id } as const
    delete product.labelIngredientMode
    delete mix.labelComponentWeights
    mix.name = mix.statement = 'Peanut Butter Cookie Mix'
    mix.subingredients = 'Ingredients: Wheat flour, peanuts, leavening (baking soda, starch (corn, potato)). contains 2% or less of: salt, soy lecithin'
    recipe.lines = [{ ingredientId: 'oil', quantity: 150, unit: 'g' }, ...recipe.lines.filter((line: { ingredientId: string }) => line.ingredientId !== 'oil')]
    const data = resolveLabelData(workspace, source)
    expect(data.values['recipe.ingredients']).toBe('Ingredients: Oil, Wheat flour, peanuts, leavening (baking soda, starch (corn, potato)); contains 2% or less of: salt, soy lecithin; Eggs, Natural flavor')
    expect(data.values['recipe.allergens']).toBe('Contains: Eggs, Peanuts, Wheat, Soybeans')
    expect(data.ingredientMerge).toMatchObject({ mode: 'merged', issues: [] })
    expect(() => validateLabelRunContent(document, data, ['front'])).not.toThrow()
    const never = resolveLabelData(workspace, source, undefined, { productId: product.id, mode: 'parenthetical', standardIds: [] })
    expect(never.values['recipe.ingredients']).toContain('Peanut Butter Cookie Mix (Ingredients: Wheat flour, peanuts, leavening')
    expect(never.values['recipe.allergens']).toEqual(data.values['recipe.allergens'])
    expect(resolveLabelData(workspace, source).values).toEqual(data.values)
    workspace.ingredients.push({ id: 'salt', name: 'Salt', unit: 'g' })
    recipe.lines.push({ ingredientId: 'salt', quantity: 110, unit: 'g' })
    expect(resolveLabelData(workspace, source).values['recipe.ingredients']).toBe('Ingredients: Oil, Salt, Wheat flour, peanuts, leavening (baking soda, starch (corn, potato)); contains 2% or less of: soy lecithin; Eggs, Natural flavor')
  })

  it('deduplicates direct ingredients at their earliest position and ignores obsolete supplier weight data', () => {
    const { workspace, mix, product, recipe } = labelIngredientReviewFixture()
    const source = { kind: 'product', id: product.id } as const
    product.labelIngredientMode = 'merged'
    recipe.lines.find((line: { ingredientId: string }) => line.ingredientId === 'flour').quantity = 200
    mix.subingredients = 'Peanuts, Wheat flour, cane sugar, leavening (baking soda, cornstarch)'
    expect(resolveLabelData(workspace, source).values['recipe.ingredients']).toBe('Ingredients: wheat flour, Peanuts, cane sugar, leavening (baking soda, cornstarch), Eggs, Oil, Natural flavor')
    delete mix.labelComponentWeights
    expect(resolveLabelData(workspace, source).values['recipe.ingredients']).toMatch(/^Ingredients: wheat flour, Peanuts,/)
  })

  it('uses a strict less-than threshold and rejects supplier wording it cannot safely split', () => {
    const result = mergeWeightedIngredients(
      [
        { name: 'flour', weight: 97, contributions: [] },
        { name: 'at cutoff', weight: 2, contributions: [] },
        { name: 'below cutoff', weight: 1, contributions: [] },
      ],
      true,
    )
    expect(result.text).toBe(
      'Ingredients: flour, at cutoff. Contains less than 2% of: below cutoff',
    )
    expect(componentSources('leavening (salt, baking soda')).toBeNull()
    expect(componentSources('flour, contains less than 2% of: salt')).toBeNull()
  })

  it('requires a reason for a false positive and exposes evidence and changed sources without rewriting a snapshot', () => {
    const { workspace, product, recipe, mix } = labelIngredientReviewFixture()
    const source = { kind: 'product', id: product.id } as const
    const review = resolveRecipeAllergens(workspace, recipe)!
    expect(review.evidence).toContainEqual(
      expect.objectContaining({
        allergen: 'Soybeans',
        path: [recipe.name, 'Muffin mix', 'soy lecithin (soy)'],
      }),
    )
    expect(review.evidence).toContainEqual(
      expect.objectContaining({
        confidence: 'needs review',
        path: [recipe.name, 'Natural flavor'],
      }),
    )
    workspace.ingredients.find((item) => item.id === 'oil')!.name =
      'Highly refined peanut oil'
    const oilReview = resolveRecipeAllergens(workspace, recipe)!
    const rejected: AllergenDecisions = Object.fromEntries(
      majorAllergens.map((name) => [
        name,
        {
          status: ['Wheat', 'Eggs', 'Soybeans'].includes(name)
            ? 'present'
            : 'absent',
        },
      ]),
    )
    expect(() =>
      validateAllergenDecisions(rejected, oilReview.evidence),
    ).toThrow(/Record a reason/)
    confirmFixtureAllergens(workspace, product, ['Wheat', 'Eggs', 'Soybeans'])
    expect(
      validateAllergenDecisions(
        product.allergenReview.decisions,
        oilReview.evidence,
      ).Peanuts,
    ).toMatchObject({
      status: 'absent',
      reason: 'Synthetic fixture supplier verified',
    })
    expect(() =>
      validateAllergenDecisions(
        {
          ...product.allergenReview.decisions,
          Soybeans: { status: 'absent', reason: 'fixture' },
        },
        oilReview.evidence,
      ),
    ).toThrow(/reviewed ingredient source/)
    const before = structuredClone(resolveLabelData(workspace, source))
    mix.subingredients = ''
    const changed = resolveLabelData(workspace, source)
    expect(changed.allergenReview?.status).toBe('changed')
    expect(changed.allergenReview?.changed.join(' ')).toContain('Muffin mix')
    expect(
      changed.allergenReview?.evidence.some(
        (entry) => entry.confidence === 'incomplete data',
      ),
    ).toBe(true)
    expect(changed.values['recipe.allergens']).toBe(before.values['recipe.allergens'])
    expect(before.values['recipe.allergens']).toBe(
      'Contains: Eggs, Wheat, Soybeans',
    )
  })

  it('detects circular prep and keeps merge and checkbox selections scoped to each mixed pack flavor', () => {
    const { workspace, outputs, recipes, ingredients, pack, template, labels } =
      mixedPackFixture()
    outputs[0].labelIngredientMode = 'merged'
    ingredients[1].subingredients = 'blueberries, cane sugar'
    ingredients[1].labelComponentWeights = {
      text: ingredients[1].subingredients,
      shares: { '1': '90', '2': '10' },
    }
    confirmFixtureAllergens(workspace, outputs[0], ['Wheat'])
    delete outputs[1].allergenReview
    const spec = {
      productId: pack.id,
      batchId: '',
      group: '',
      templateId: template.id,
      packagingId: labels.id,
      mode: 'fixed' as const,
      expectedLoose: 6,
      expectedPackages: 0,
      containers: 10,
      copies: 10,
      componentId: '',
      name: pack.name,
      lines: outputs.map((output) => ({
        productId: output.id,
        quantity: 3,
        unit: 'loose' as const,
      })),
    }
    const suggested = assortmentLabel(workspace, spec).snapshot
    expect(suggested.warnings).toEqual([])
    expect(suggested.combinedContains).toBe('Contains: Milk, Wheat')
    confirmFixtureAllergens(workspace, outputs[1], ['Wheat', 'Milk'])
    const { snapshot } = assortmentLabel(workspace, spec)
    expect(snapshot.warnings).toHaveLength(0)
    expect(snapshot.sections).toMatchObject([
      {
        declaration: 'Ingredients: Muffin flour, blueberries, cane sugar',
        sourceRevision: { ingredientMode: 'merged' },
        checkedAllergens: ['Wheat'],
      },
      {
        declaration: 'Ingredients: Muffin flour, cranberry fruit',
        sourceRevision: { ingredientMode: 'parenthetical' },
        checkedAllergens: ['Milk', 'Wheat'],
      },
    ])
    delete ingredients[1].labelComponentWeights
    const missing = assortmentLabel(workspace, spec).snapshot
    expect(missing.warnings).toEqual([])
    expect(missing.sections[1].declaration).toBe(snapshot.sections[1].declaration)
    outputs[0].labelStandardIngredientIds = [ingredients[1].id]
    expect(assortmentLabel(workspace, spec).snapshot.warnings).toEqual([])
    outputs[0].labelStandardIngredientIds = []
    ingredients[1].compoundRecipeId = recipes[0].id
    const cyclic = resolveLabelData(workspace, {
      kind: 'product',
      id: outputs[0].id,
    })
    expect(cyclic.warnings.join(' ')).toMatch(/cyclic/)
    expect(cyclic.allergenReview?.status).toBe('changed')
  })
})
