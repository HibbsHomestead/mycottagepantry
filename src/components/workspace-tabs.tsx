import { useId, type ReactNode } from 'react'

export function WorkspaceTabs<Value extends string>({
  label,
  value,
  tabs,
  onChange,
  children,
}: {
  label: string
  value: Value
  tabs: readonly { value: Value; label: string; count?: number }[]
  onChange: (value: Value) => void
  children: ReactNode
}) {
  const id = useId()
  const selected = tabs.findIndex((tab) => tab.value === value)
  return (
    <>
      <div className="inventory-tabs" role="tablist" aria-label={label}>
        {tabs.map((tab, index) => (
          <button
            key={tab.value}
            id={`${id}-${index}`}
            type="button"
            role="tab"
            aria-controls={`${id}-panel`}
            aria-selected={index === selected}
            tabIndex={index === Math.max(0, selected) ? 0 : -1}
            onClick={() => onChange(tab.value)}
            onKeyDown={(event) => {
              const next =
                event.key === 'ArrowRight'
                  ? (index + 1) % tabs.length
                  : event.key === 'ArrowLeft'
                    ? (index + tabs.length - 1) % tabs.length
                    : event.key === 'Home'
                      ? 0
                      : event.key === 'End'
                        ? tabs.length - 1
                        : -1
              if (next < 0) return
              event.preventDefault()
              const button =
                event.currentTarget.parentElement?.querySelectorAll('button')[
                  next
                ]
              button?.focus()
              button?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
              onChange(tabs[next].value)
            }}
          >
            {tab.label}
            {tab.count !== undefined && (
              <>
                {' '}
                <span>{tab.count}</span>
              </>
            )}
          </button>
        ))}
      </div>
      <div
        id={`${id}-panel`}
        role="tabpanel"
        aria-labelledby={selected === -1 ? undefined : `${id}-${selected}`}
        aria-label={selected === -1 ? label : undefined}
        tabIndex={0}
      >
        {children}
      </div>
    </>
  )
}
