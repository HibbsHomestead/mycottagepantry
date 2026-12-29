import type { Item } from '../../src/lib/domain'

/** Free includes manual sales and basic entries, not the entire Finance catalog. */
export function freeFinanceWriteAllowed(body: Partial<Item> | null | undefined) {
  return (
    body?.action === 'simpleSale' ||
    (body?.action === 'save' &&
      (body.table === 'sales' || body.table === 'expenses')) ||
    (body?.action === 'financeEntry' && body.data?.kind === 'expense') ||
    (body?.action === 'financeBookEntry' &&
      (body.data?.kind === 'income' || body.data?.kind === 'expense'))
  )
}
