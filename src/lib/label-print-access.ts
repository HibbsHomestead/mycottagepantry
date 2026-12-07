import { useSyncExternalStore } from 'react'

const enableCompactLabelPrinting = false
const compactDevice = '(max-width: 1024px), (pointer: coarse)'

function subscribe(onChange: () => void) {
  const media = window.matchMedia?.(compactDevice)
  media?.addEventListener?.('change', onChange)
  return () => media?.removeEventListener?.('change', onChange)
}

export function labelPrintingAllowed() {
  return (
    enableCompactLabelPrinting ||
    (typeof window !== 'undefined' &&
      !window.matchMedia?.(compactDevice)?.matches)
  )
}

export function useLabelPrintingAllowed() {
  return useSyncExternalStore(
    subscribe,
    labelPrintingAllowed,
    () => enableCompactLabelPrinting,
  )
}
