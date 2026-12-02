import { useId, useState } from 'react'
import { effectiveRecipeLines, type Item, type Workspace } from '@/lib/domain'
import {
  productIngredients,
  type ProductIngredientSection,
} from '@/lib/product-ingredients'
import {
  supplierLabelLimits,
  supplierLabelSource,
  type SupplierLabelSource,
} from '@/lib/supplier-label-source'
import './product-ingredients.css'
import { IngredientModeReview, LabelSourceAllergenReview, type ReviewMutation } from './label-ingredient-review'
import { combinedAllergens, containsStatement, type AllergenSelection } from '@/lib/label-ingredient-review'

const recipeUrl = (id: string) =>
  `/oven?recipe=${encodeURIComponent(id)}#Recipes`

type Props = {
  product: Item
  workspace: Workspace
  onReviewIngredient?: (item: Item) => void
  onReviewProduct?: (item: Item) => void
  onReviewRecipeLink?: () => void
  onOpenLabels?: () => void
  onSupplierChange?: (value: SupplierLabelSource) => void
  onIngredientOptionsChange?: (key: string, value: unknown) => void
  onReviewAllergens?: ReviewMutation
  isDraft?: boolean
}

export function ProductLabelCopy({ workspace, product, onReview }: Pick<Props, 'workspace' | 'product'> & { onReview: () => void }) {
  const section = productIngredients(workspace, product)
  const title = useId()
  if (section.data?.nonFood) return null
  return <section className="product-ingredients product-label-copy" aria-labelledby={title}>
    <header><div><h3 id={title}>Ingredients &amp; allergens</h3><p>Current product data · not an approved or printed label.</p></div></header>
    <ProductLabelCopySection section={section} onReview={onReview} />
  </section>
}

function ProductLabelCopySection({ section, onReview, nested }: { section: ProductIngredientSection; onReview: () => void; nested?: boolean }) {
  const [notice, setNotice] = useState('')
  const reasonsId = useId()
  const { data, product, children, issues } = section
  if (data?.nonFood) return nested ? <p>{section.name} · Non-food item</p> : null
  const saved = product?.allergenSelection as AllergenSelection | undefined
  const legacy = data?.allergenReview
  const checked = saved?.checked || (legacy?.status === 'confirmed' ? data?.allergens || [] : [])
  const omissions = data?.allergenSelection?.evidence.filter((entry) => entry.allergen && !checked.includes(entry.allergen) && (saved || legacy?.decisions[entry.allergen]?.status !== 'absent')) || []
  const confirmed = Boolean(saved || legacy?.status === 'confirmed')
  const statement = data?.values['recipe.ingredients']
  const contains = containsStatement(checked)
  const allergensNeedReview = !confirmed || omissions.length > 0
  const manufacturerNeedsReview = data?.supplierLabelSource && !data.supplierLabelSource.reviewed
  const statusLabel = !children && allergensNeedReview && !issues.length && !manufacturerNeedsReview ? 'Allergens not confirmed' : 'Needs review'
  const reasons = [...new Set([
    ...issues,
    ...(manufacturerNeedsReview ? ['Manufacturer declaration has not been reviewed.'] : []),
    ...(data?.warnings.filter((warning) => warning.includes('verify allergens')) || []),
    ...(!children && !statement ? ['An ingredient statement is not available.'] : []),
    ...(!children && !confirmed ? ['No allergen selection has been confirmed.'] : []),
    ...omissions.map((entry) => `${entry.allergen} suggested by ${entry.path.join(' → ')}.`),
  ])]
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text)
      setNotice('Copied.')
    } catch {
      setNotice('Clipboard unavailable. Select the text to copy it.')
    }
  }
  return <div className="product-label-copy-block">
    {nested && <h4>{section.name}{section.quantity ? ` ${section.quantity}` : ''}</h4>}
    {reasons.length > 0 && <div className="product-label-copy-status">
      <span className="status amber" tabIndex={0} aria-describedby={reasonsId}>{statusLabel}</span>
      <span className="product-label-copy-tooltip" id={reasonsId} role="tooltip">{reasons.join(' ')}</span>
      <button className="text-button" type="button" onClick={onReview}>Review</button>
    </div>}
    {!children && <>
      <p>{statement ? <>{!/^ingredients\s*:/i.test(statement) && <strong>Ingredients: </strong>}{statement}</> : 'Ingredient statement unavailable.'}</p>
      {statement && <button className="text-button" type="button" onClick={() => void copy(statement)}>Copy ingredients</button>}
      {contains ? <><p><strong>{contains}</strong></p><button className="text-button" type="button" onClick={() => void copy(contains)}>Copy allergens</button></>
        : statusLabel !== 'Allergens not confirmed' && <p><strong>{allergensNeedReview ? 'Allergens not confirmed' : 'No major allergens confirmed present'}</strong></p>}
      {notice && <small role="status">{notice}</small>}
    </>}
    {reasons.length === 0 && !nested && <button className="text-button" type="button" onClick={onReview}>Review</button>}
    {children?.map((child, index) => <ProductLabelCopySection key={`${child.product?.id || child.name}-${index}`} section={child} onReview={onReview} nested />)}
  </div>
}

function issueCount(section: ProductIngredientSection): number {
  return (
    Number(section.issues.length > 0) +
    (section.children || []).reduce(
      (count, child) => count + issueCount(child),
      0,
    )
  )
}

function sectionAllergens(section: ProductIngredientSection): string[] {
  return section.children ? combinedAllergens(section.children.map(sectionAllergens)) : section.data?.allergens || []
}

export function ProductIngredients(props: Props) {
  const { product, workspace, onOpenLabels, onSupplierChange, isDraft } = props
  const title = useId()
  const section = productIngredients(workspace, product)
  if (section.data?.nonFood) return null
  const issues = issueCount(section)
  return (
    <section className="product-ingredients" aria-labelledby={title}>
      <header>
        <div>
          <h3 id={title}>Ingredients &amp; allergens</h3>
          <p>
            {isDraft ? 'Draft product sources' : 'Current product sources'} ·
            not an approved or printed label snapshot.
          </p>
        </div>
        {onOpenLabels && (
          <button type="button" className="text-button" onClick={onOpenLabels}>
            Open Label Studio
          </button>
        )}
      </header>
      {section.children && issues > 0 && (
        <p className="product-ingredients-status">
          {issues} {issues === 1 ? 'entry needs' : 'entries need'} source
          review. Expand an entry for details.
        </p>
      )}
      <SourceDetails section={section} props={props} />
      {section.children && <p><strong>Combined allergens</strong> — {containsStatement(sectionAllergens(section)) || 'None declared'}</p>}
      {section.data?.ingredientMerge && <IngredientModeReview preview={section.data.ingredientMerge} value={product.labelIngredientMode} change={props.onIngredientOptionsChange} />}
      {onSupplierChange && product.workflow === 'resale' && (
        <details><summary>Advanced · Manufacturer source</summary><SupplierSourceFields product={product} change={onSupplierChange} /></details>
      )}
    </section>
  )
}

function SourceDetails({
  section,
  props,
}: {
  section: ProductIngredientSection
  props: Props
}) {
  const {
    workspace,
    onReviewIngredient,
    onReviewProduct,
    onReviewRecipeLink,
    onSupplierChange,
  } = props
  const { data, issues, recipe, product, children } = section
  const [copyStatus, setCopyStatus] = useState('')
  const statement = data?.values['recipe.ingredients']
  const supplier = data?.supplierLabelSource
  const sourceIssues = Object.entries(data?.sourceRecords || {}).flatMap(
    ([warning, source]) => {
      if (
        warning.startsWith('Net weight needs review:') ||
        source.kind !== 'ingredient'
      )
        return []
      return workspace.ingredients.filter((item) => item.id === source.id)
    },
  )
  let lines: ReturnType<typeof effectiveRecipeLines> = []
  if (recipe && !supplier) {
    try {
      lines = effectiveRecipeLines(recipe, workspace.recipes)
    } catch {
      lines = []
    }
  }
  if (data?.nonFood)
    return <p>Non-food item · food declarations do not apply.</p>
  return (
    <div className="product-ingredients-source">
      {issues.length > 0 && (
        <ul className="product-ingredients-status">
          {issues.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
      )}
      {recipe && !supplier && (
        <p className="product-ingredients-origin">
          Source recipe:{' '}
          <a href={recipeUrl(recipe.id)} target="_blank" rel="noreferrer">
            {recipe.name} · Review recipe (new tab)
          </a>
        </p>
      )}
      {supplier?.source && (
        <p className="product-ingredients-origin">
          Manufacturer source: {supplier.source}
        </p>
      )}
      {product &&
        onReviewProduct &&
        (section.quantity ||
          product.workflow === 'resale' ||
          (!recipe && !children)) && (
          <button
            type="button"
            className="text-button"
            onClick={() => onReviewProduct(product)}
          >
            {section.quantity
              ? 'Open source product'
              : product.workflow === 'resale'
                ? 'Review manufacturer source'
                : 'Review product recipe link'}
          </button>
        )}
      {!recipe && data && !children && onReviewRecipeLink && (
        <button
          type="button"
          className="text-button"
          onClick={onReviewRecipeLink}
        >
          Review product recipe link
        </button>
      )}
      {onReviewIngredient &&
        [...new Set(sourceIssues)].map((item) => (
          <button
            key={item.id}
            type="button"
            className="text-button"
            onClick={() => onReviewIngredient(item)}
          >
            Review {item.name}
          </button>
        ))}
      {statement && (
        <div>
          <h4>
            {supplier
              ? 'Manufacturer ingredient statement'
              : 'Generated ingredient statement'}
          </h4>
          <p className="product-ingredients-statement">{statement}</p>
          {!!data?.ingredientStatementOverrides?.length && (
            <p className="product-ingredients-origin">
              Uses saved wording overrides for{' '}
              {data.ingredientStatementOverrides
                .map((item) => item.name)
                .join(', ')}
              .
            </p>
          )}
          <button
            type="button"
            className="text-button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(statement)
                setCopyStatus('Ingredient statement copied.')
              } catch {
                setCopyStatus(
                  'Clipboard unavailable. Select and copy the statement text.',
                )
              }
            }}
          >
            Copy ingredient statement
          </button>{' '}
          <small role="status">{copyStatus}</small>
        </div>
      )}
      {data && product && !props.isDraft && <LabelSourceAllergenReview workspace={workspace} source={{ kind: 'product', id: product.id }} data={data} mutate={props.onReviewAllergens} />}
      {lines.length > 0 && (
        <details>
          <summary>Recipe breakdown · internal quantities</summary>
          <ul>
            {lines.map((line, index) => {
              const ingredient = workspace.ingredients.find(
                (item) => item.id === line.ingredientId,
              )
              const prep = workspace.recipes.find(
                (recipe) => recipe.id === ingredient?.compoundRecipeId,
              )
              return (
                <li key={index}>
                  {ingredient?.name || 'Unavailable ingredient'} —{' '}
                  {line.quantity} {line.unit}
                  {prep && (
                    <>
                      {' '}
                      ·{' '}
                      <a
                        href={recipeUrl(prep.id)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {prep.name} (new tab)
                      </a>
                    </>
                  )}
                </li>
              )
            })}
          </ul>
        </details>
      )}
      {children?.map((child, index) => (
        <details
          className="product-ingredients-entry"
          key={`${child.product?.id || 'missing'}:${index}`}
          open={children.length <= 2 ? true : undefined}
        >
          <summary>
            <strong>{child.name}</strong> {child.quantity}{' '}
            <small>
              {child.data?.nonFood
                ? 'Non-food'
                : issueCount(child)
                  ? 'Needs review'
                  : ''}
            </small>
          </summary>
          <SourceDetails
            section={child}
            props={{ ...props, onSupplierChange: undefined }}
          />
        </details>
      ))}
      {!onReviewProduct &&
        !onReviewRecipeLink &&
        !onSupplierChange &&
        !recipe &&
        data &&
        !supplier && <p>Review the linked source in the product record.</p>}
    </div>
  )
}

function SupplierSourceFields({
  product,
  change,
}: {
  product: Item
  change: (value: SupplierLabelSource) => void
}) {
  const value = supplierLabelSource(product) || {
    source: '',
    declaration: '',
    contains: '',
    advisory: '',
    reviewed: false,
  }
  return (
    <fieldset className="product-supplier-source">
      <legend>Review manufacturer source</legend>
      <p>
        Copy the current manufacturer wording. Editing any field clears its
        review.
      </p>
      {(
        [
          ['source', 'Manufacturer reference (package, revision, or URL)'],
          ['declaration', 'Manufacturer ingredient statement'],
          ['contains', 'Manufacturer contains statement'],
          ['advisory', 'Manufacturer cross-contact advisory'],
        ] as const
      ).map(([key, label]) => (
        <label className="field" key={key}>
          {label}
          <textarea
            rows={key === 'declaration' ? 3 : 1}
            maxLength={supplierLabelLimits[key]}
            value={product.supplierLabelSource?.[key] || ''}
            onChange={(event) =>
              change({
                ...value,
                ...product.supplierLabelSource,
                [key]: event.target.value,
                reviewed: false,
              })
            }
          />
        </label>
      ))}
      {!value.contains && <label>
        <input type="checkbox" checked={value.noMajorAllergens === true} onChange={(event) => change({ ...value, reviewed: false, noMajorAllergens: event.target.checked })} />{' '}
        The manufacturer explicitly confirms absence of the major allergens.
      </label>}
      <label>
        <input
          type="checkbox"
          checked={value.reviewed}
          disabled={!value.source || !value.declaration}
          onChange={(event) =>
            change({ ...value, reviewed: event.target.checked })
          }
        />{' '}
        I reviewed the manufacturer’s ingredient and allergen information
        against this source.
      </label>
    </fieldset>
  )
}
