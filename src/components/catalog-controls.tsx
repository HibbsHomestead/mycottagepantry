import { useState, type ComponentProps } from 'react'
import { ActionTip } from './action-tip'
import { Search } from 'lucide-react'
import './inventory-tools.css'
import './pantry-cards.css'
import './catalog-controls.css'

export function CatalogSearch({ label, ...props }: ComponentProps<'input'> & { label: string }) {
  return <label className="search-field catalog-search">
    <Search size={17} aria-hidden="true" />
    <input {...props} type="text" enterKeyHint="search" aria-label={label} />
  </label>
}

export function CatalogAction({
  label,
  children,
  primary,
  ...props
}: ComponentProps<'button'> & { label: string; primary?: boolean }) {
  return (
    <ActionTip label={label}>
      <button
        {...props}
        type="button"
        aria-label={label}
        className={`btn secondary responsive-action${primary ? ' catalog-primary' : ''}`}
      >
        {children}
        <span className="responsive-action-label">{label}</span>
      </button>
    </ActionTip>
  )
}

export function useCatalogView(
  savedView: string | undefined,
  onView: (view: 'cards' | 'table') => void,
) {
  const [choice, setChoice] = useState<{
    source: string | undefined
    view: 'cards' | 'table'
  } | null>(null)
  const view =
    choice?.source === savedView && choice
      ? choice.view
      : savedView === 'table'
        ? 'table'
        : 'cards'
  return [
    view,
    (next: 'cards' | 'table') => {
      setChoice({ source: savedView, view: next })
      onView(next)
    },
  ] as const
}

export function CatalogViewToggle({
  view,
  onView,
  label,
}: {
  view: 'cards' | 'table'
  onView: (view: 'cards' | 'table') => void
  label: string
}) {
  return (
    <div className="pantry-view-toggle" role="group" aria-label={label}>
      {(['cards', 'table'] as const).map((v) => (
        <button
          key={v}
          type="button"
          aria-pressed={view === v}
          onClick={() => onView(v)}
        >
          {v === 'cards' ? 'Cards' : 'Table'}
        </button>
      ))}
    </div>
  )
}
