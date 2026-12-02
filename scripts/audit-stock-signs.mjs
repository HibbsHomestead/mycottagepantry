import { getDatabase } from '@netlify/database'
import { stockMovementDirection } from '../src/lib/stock-movement.ts'

const business = process.argv[2]
if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(business || '')) {
  console.error(
    'Usage: node scripts/audit-stock-signs.mjs <authorized-business-uuid>',
  )
  process.exit(2)
}

let db, client
try {
  db = getDatabase()
  client = await db.pool.connect()
  await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')
  await client.query(
    "SELECT set_config('app.business_id', $1, true), set_config('statement_timeout', '30000', true)",
    [business],
  )
  const { rows: items } = await client.query(
    `
    SELECT 'ingredient' AS kind, id, data->>'name' AS name, data->>'unit' AS unit, quantity, cost
      FROM ingredients WHERE business_id = $1
    UNION ALL
    SELECT 'product', id, data->>'name', 'each', quantity, cost
      FROM products WHERE business_id = $1 AND (quantity <> 0 OR EXISTS (
        SELECT 1 FROM ledger WHERE ledger.business_id = products.business_id AND ledger.product_id = products.id))
    ORDER BY kind, id`,
    [business],
  )
  if (!items.length)
    throw new Error('No stock visible for the selected business')
  const { rows: movements } = await client.query(
    `
    SELECT id, CASE WHEN ingredient_id IS NULL THEN 'product' ELSE 'ingredient' END AS kind,
      COALESCE(ingredient_id, product_id) AS item_id, data
    FROM ledger WHERE business_id = $1 ORDER BY data->>'date', data->>'occurredAt', id`,
    [business],
  )
  const entriesByItem = Map.groupBy(
    movements,
    (movement) => `${movement.kind}:${movement.item_id}`,
  )
  const result = {
    itemsScanned: items.length,
    ledgerRowsScanned: movements.length,
    decreaseRowsIncreasing: 0,
    storedLedgerMismatches: 0,
    incompleteHistory: 0,
    affected: [],
  }
  for (const item of items) {
    const entries = entriesByItem.get(`${item.kind}:${item.id}`) || []
    const observedQuantity = Number(item.quantity)
    const cost = Number(item.cost)
    let postedSum = 0,
      signedSum = 0
    const issues = [],
      incompatible = []
    for (const { id, data } of entries) {
      const quantity = Number(data.quantity)
      const prior = data.previousQuantity ?? data.previousInventoryQuantity
      const resulting =
        data.resultingQuantity ?? data.resultingInventoryQuantity
      const direction = stockMovementDirection(data)
      if (
        direction < 0 &&
        (quantity > 0 ||
          (prior != null &&
            resulting != null &&
            Number(resulting) > Number(prior)))
      ) {
        result.decreaseRowsIncreasing++
        issues.push({
          id,
          date: data.date,
          type: data.type,
          quantity,
          unit: data.unit,
          amount: data.amount,
          before: prior,
          after: resulting,
          expectedAfter:
            data.previousQuantity != null && quantity > 0
              ? Number(data.previousQuantity) - quantity
              : undefined,
        })
      }
      if (
        !Number.isFinite(quantity) ||
        data.quantity == null ||
        data.unit !== item.unit
      ) {
        incompatible.push(id)
        continue
      }
      postedSum += quantity
      signedSum += direction === 0 ? quantity : direction * Math.abs(quantity)
    }
    const differs = (left, right) => Math.abs(left - right) > 0.000001
    const comparable =
      incompatible.length === 0 &&
      (entries.length > 0 || observedQuantity === 0)
    const mismatch = comparable && differs(observedQuantity, postedSum)
    if (mismatch) result.storedLedgerMismatches++
    if (!comparable) result.incompleteHistory++
    if (
      issues.length ||
      mismatch ||
      !comparable ||
      differs(postedSum, signedSum)
    ) {
      const counts = comparable
        ? { postedSum, signedSum, signedSumAtCurrentCost: signedSum * cost }
        : {}
      result.affected.push({
        id: item.id,
        kind: item.kind,
        name: item.name,
        unit: item.unit,
        observedQuantity,
        observedValue: observedQuantity * cost,
        ...counts,
        historyNeedsReview: mismatch || !comparable,
        incompatible,
        issues,
      })
    }
  }
  console.log(JSON.stringify(result, null, 2))
} catch (error) {
  console.error('Stock sign audit did not complete:', error.code || error.name)
  process.exitCode = 1
} finally {
  if (client) {
    await client.query('ROLLBACK').catch(() => {})
    client.release()
  }
  if (db?.pool) await db.pool.end().catch(() => {})
}
