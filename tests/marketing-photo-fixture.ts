import type { Page } from '@playwright/test'
import type { Workspace } from '../src/lib/domain'

/** Real photographs in a synthetic workspace; no customer data or network APIs. */
export async function installMarketingPhotos(page: Page, workspace: Workspace) {
  const photos = [
    ['bread', 'src/test/fixtures/photos/bread.jpg'],
    ['cookies', 'src/test/fixtures/photos/cookies.jpg'],
    ['eggs', 'src/test/fixtures/eggs-unsplash.jpg'],
  ] as const
  workspace.graphic_assets ||= []
  for (const [id, path] of photos) {
    workspace.graphic_assets.push({
      id: `demo-photo-${id}`,
      name: `${id} demonstration photo`,
      fileUrl: `/demo-photo-${id}.jpg`,
    })
    await page.route(`**/demo-photo-${id}.jpg`, (route) =>
      route.fulfill({ path, contentType: 'image/jpeg' }),
    )
  }
  for (const item of workspace.products) {
    if (/bread/i.test(item.name)) item.imageAssetId = 'demo-photo-bread'
    if (/cookie/i.test(item.name)) item.imageAssetId = 'demo-photo-cookies'
  }
  for (const item of workspace.ingredients) {
    if (/egg/i.test(item.name)) item.imageAssetId = 'demo-photo-eggs'
  }
}

/** Populate the current screens without writing to a workspace. */
export function prepareMarketingWorkspace(workspace: Workspace) {
  const now = new Date()
  const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString().slice(0, 10)
  Object.assign(workspace.settings[0], {
    name: 'Sample Bakery',
    owner: '',
    email: '',
    address: '',
    jurisdiction: '',
    currentPantryView: 'grid',
  })
  for (const expense of workspace.expenses) {
    expense.vendor = expense.vendor ? 'Baking supply shop' : ''
    expense.date = date
  }
  for (const sale of workspace.sales) sale.date = date
  const eggs = workspace.ingredients.find((item) => /egg/i.test(item.name))
  if (eggs) eggs.quantity = Math.max(1, Number(eggs.threshold) - 2)
  workspace.batches = [
    {
      id: 'sample-market-run',
      name: 'Weekend market bake',
      date,
      status: 'draft',
      productionVersion: 2,
      lines: workspace.products.slice(0, 3).map((product, index) => ({
        id: `sample-run-line-${index}`,
        name: product.name,
        productId: product.id,
        recipeId: product.recipeId,
        quantity: [18, 24, 12][index],
        boardStage: ['planned', 'ingredients', 'made'][index],
        ...(index === 2 ? { output: 12 } : {}),
      })),
    },
  ]
}
