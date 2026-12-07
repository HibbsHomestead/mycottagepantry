type StockActivity =
  | string
  | {
      [key: string]: unknown
      type?: string
      remnantId?: string
      parentMaterialId?: string
      productId?: string
      ingredientId?: string
    }
  | undefined

export function stockMovementDirection(activity?: StockActivity): number {
  const type = typeof activity === 'string' ? activity : activity?.type
  switch (type) {
    case 'waste':
    case 'spoilage':
    case 'usage':
    case 'batch_consumption':
    case 'assembly_consumption':
    case 'adjustment_down':
    case 'transfer_out':
    case 'sale':
    case 'prep_source':
    case 'prep_loss':
    case 'prep_reverse_output':
      return -1
    case 'opening_balance':
    case 'purchase_receipt':
    case 'production_receipt':
    case 'adjustment_up':
    case 'transfer_in':
    case 'prep_output':
    case 'prep_reverse_source':
      return 1
    case 'remnant_transfer':
      return typeof activity === 'object' && activity.remnantId
        ? -1
        : typeof activity === 'object' && activity.parentMaterialId
          ? 1
          : 0
    case 'production_reversal':
      return typeof activity === 'object' && activity.productId
        ? -1
        : typeof activity === 'object' && activity.ingredientId
          ? 1
          : 0
    case 'basket_reversal':
      return typeof activity === 'object' && typeof activity.originalMovementType === 'string' && ['usage', 'batch_consumption', 'assembly_consumption', 'production_receipt'].includes(activity.originalMovementType)
        ? -stockMovementDirection(activity.originalMovementType)
        : 0
    default:
      return 0
  }
}

export function signedStockQuantity(activity: StockActivity, change: number) {
  const direction = stockMovementDirection(activity)
  const type = typeof activity === 'string' ? activity : activity?.type
  if (!Number.isFinite(change)) throw new Error('Enter a valid stock quantity.')
  if (
    direction < 0 &&
    (change > 0 || (change === 0 && ['waste', 'spoilage'].includes(type || '')))
  )
    throw new Error(
      'This activity reduces stock. Enter a negative quantity (for example, -4).',
    )
  if (direction > 0 && change < 0)
    throw new Error('This activity cannot reduce stock.')
  return change
}
