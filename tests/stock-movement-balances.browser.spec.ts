import { expect, test } from '@playwright/test'
import { demoData } from '../src/lib/demo'
import {
  installWorkspaceFixture,
  workspaceFixtureUrl,
} from './workspace-fixture'

test('shows the signed fixture movements and the same quantity and value in Inventory and details', async ({
  page,
}) => {
  const workspace = demoData()
  const ingredientId = 'fixture-stock-balance'
  const cost = (36 * (20.23 / 40) + 2) / 40
  const name = 'Fixture four-pack clamshell'
  workspace.ingredients = [
    {
      id: ingredientId,
      name,
      usedAs: 'packaging',
      unit: 'each',
      storageUnit: 'each',
      quantity: 27,
      threshold: 30,
      cost,
      currentCost: cost,
      conversions: [
        {
          from: 'case',
          to: 'each',
          amountFrom: 1,
          amountTo: 4,
          verified: true,
        },
      ],
    },
  ]
  workspace.ledger = [
    { type: 'opening_balance', quantity: 40, amount: 20.23 },
    {
      type: 'waste',
      quantity: -4,
      amount: -(20.23 / 40) * 4,
      inventoryUnit: 'each',
      inventoryQuantity: -4,
      previousInventoryQuantity: 40,
      resultingInventoryQuantity: 36,
    },
    { type: 'purchase_receipt', quantity: 4, amount: 2 },
    {
      type: 'adjustment',
      quantity: -1,
      amount: -cost,
      inventoryUnit: 'each',
      inventoryQuantity: -1,
      previousInventoryQuantity: 40,
      resultingInventoryQuantity: 39,
    },
    { type: 'batch_consumption', quantity: -12, amount: -12 * cost },
  ].map((movement, index) => ({
    ...movement,
    id: `fixture-movement-${index}`,
    ingredientId,
    name,
    unit: 'each',
    date: `2026-11-2${index}`,
  }))
  await installWorkspaceFixture(page)
  await page.route('**/api/workspace*', (route) => {
    expect(route.request().method()).toBe('GET')
    return route.fulfill({ json: { workspace, role: 'Owner', demo: false } })
  })
  await page.goto(workspaceFixtureUrl('Inventory/Packaging'))
  const card = page.getByRole('article', { name })
  await expect(card.getByText('27 each', { exact: true })).toBeVisible()
  await expect(card.getByText('$13.64', { exact: true })).toBeVisible()
  await expect(card.getByText('Low stock', { exact: true })).toBeVisible()
  await card.getByRole('button', { name, exact: true }).click()
  const details = page.getByRole('dialog', { name })
  await expect(
    details.getByText('$13.64', { exact: true }).first(),
  ).toBeVisible()
  await details.getByText('Inventory ledger & purchase history').click()
  const waste = details.getByRole('row', { name: /\bwaste\b/ })
  await expect(waste).toContainText('-4 each')
  await expect(waste).toContainText('Balance: 36 each')
  await expect(
    details.getByRole('row').filter({ hasText: 'batch_consumption' }),
  ).toContainText('-12 each')
  await expect(
    details.getByRole('row').filter({ hasText: 'purchase_receipt' }),
  ).toContainText('4 each')
  await expect(
    details.getByRole('row').filter({ hasText: 'opening_balance' }),
  ).toContainText('40 each')
  await expect(
    details.getByRole('row').filter({ hasText: 'adjustment' }),
  ).toContainText('Balance: 39 each')
})
