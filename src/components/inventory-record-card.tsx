import type { MouseEvent, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { ActionTip } from './action-tip'
import { TooltipProvider } from './ui/tooltip'
import './inventory-record-card.css'

export function openInventoryRecord(
  event: MouseEvent<HTMLElement>,
  open: () => void,
) {
  if (
    !(event.target instanceof Element) ||
    !event.currentTarget.contains(event.target)
  )
    return
  if (
    event.target.closest(
      'button, a, input, label, select, textarea, [role="button"], [data-inventory-actions]',
    )
  )
    return
  open()
}

export function InventoryRecordCard({
  name,
  onOpen,
  children,
}: {
  name: string
  onOpen: () => void
  children: ReactNode
}) {
  return (
    <article
      className="panel pantry-card inventory-record-card"
      aria-label={name}
      onClick={(event) => openInventoryRecord(event, onOpen)}
    >
      {children}
    </article>
  )
}

export function InventoryRecordName({
  name,
  onOpen,
  card = false,
}: {
  name: string
  onOpen: () => void
  card?: boolean
}) {
  return (
    <button
      type="button"
      className={
        card
          ? 'pantry-card-title inventory-record-name'
          : 'item-name inventory-record-name'
      }
      title={name}
      aria-label={`View details for ${name}`}
      onClick={onOpen}
    >
      <strong>{name}</strong>
    </button>
  )
}

export function InventoryCategory({ category }: { category?: string }) {
  return category ? (
    <span className="inventory-record-category" title={category}>
      {category}
    </span>
  ) : null
}

export function InventoryQuickActions({ children }: { children: ReactNode }) {
  return (
    <TooltipProvider>
      <div
        className="inventory-quick-actions"
        data-inventory-actions
        role="group"
        aria-label="Stock actions"
      >
        {children}
      </div>
    </TooltipProvider>
  )
}

export function InventoryQuickAction({
  icon: Icon,
  label,
  onClick,
  unavailable,
}: {
  icon: LucideIcon
  label: string
  onClick: () => void
  unavailable?: string
}) {
  return (
    <ActionTip label={unavailable ? `${label}: ${unavailable}` : label}>
      <button
        type="button"
        className="btn secondary inventory-quick-action"
        aria-label={label}
        aria-disabled={unavailable ? true : undefined}
        onClick={() => {
          if (!unavailable) onClick()
        }}
      >
        <Icon size={18} aria-hidden="true" />
      </button>
    </ActionTip>
  )
}
