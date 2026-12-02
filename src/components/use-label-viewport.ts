import { useEffect, useLayoutEffect, useRef, useState } from 'react'

const clampZoom = (value: number) => Math.min(8, Math.max(0.05, value))

export function useLabelViewport(
  editing: boolean,
  width: number,
  height: number,
  selected: string,
  cancelDrag: () => void,
) {
  const stageRef = useRef<HTMLDivElement>(null)
  const toolbarRef = useRef<HTMLDivElement>(null)
  const [available, setAvailable] = useState({ width: 0, height: 0 })
  const [manualZoom, setManualZoom] = useState<number | null>(null)
  const fit = manualZoom === null
  const zoom =
    manualZoom ??
    (available.width > 0 && available.height > 0
      ? Math.min(
          8,
          available.width / ((width * 96) / 72),
          available.height / ((height * 96) / 72),
        )
      : 1)
  const view = useRef({ zoom, cancelDrag })
  view.current = { zoom, cancelDrag }
  const anchor = useRef<{
    screenX: number
    screenY: number
    paperX: number
    paperY: number
  } | null>(null)

  useLayoutEffect(() => {
    const stage = stageRef.current
    if (!editing || !stage) return
    const measure = () => {
      const style = getComputedStyle(stage)
      const width =
        stage.clientWidth -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight) -
        2
      const height =
        stage.clientHeight -
        parseFloat(style.paddingTop) -
        parseFloat(style.paddingBottom) -
        2
      setAvailable((previous) =>
        previous.width === width && previous.height === height
          ? previous
          : { width, height },
      )
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(stage)
    return () => observer.disconnect()
  }, [editing])

  useLayoutEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const point = anchor.current
    anchor.current = null
    if (fit) {
      stage.scrollTo?.(0, 0)
    } else if (point) {
      const paper = stage
        .querySelector('.studio-paper')
        ?.getBoundingClientRect()
      if (!paper) return
      stage.scrollLeft +=
        paper.left + paper.width * point.paperX - point.screenX
      stage.scrollTop += paper.top + paper.height * point.paperY - point.screenY
    }
  }, [fit, zoom])

  useLayoutEffect(() => {
    const stage = stageRef.current
    const toolbar = toolbarRef.current
    if (!stage || !toolbar || !selected) return
    const position = () => {
      const target = [...stage.querySelectorAll('[data-element]')].find(
        (entry) => entry.getAttribute('data-element') === selected,
      )
      if (!target?.getClientRects().length) return
      const bounds = stage.getBoundingClientRect()
      const selection = target.getBoundingClientRect()
      const padding = 8
      const left =
        selection.left +
        selection.width / 2 -
        bounds.left -
        toolbar.offsetWidth / 2
      const top = selection.top - bounds.top - toolbar.offsetHeight - 12
      toolbar.style.left = `${Math.max(padding, Math.min(left, bounds.width - toolbar.offsetWidth - padding))}px`
      toolbar.style.top = `${Math.max(padding, Math.min(top, bounds.height - toolbar.offsetHeight - padding))}px`
    }
    position()
    stage.addEventListener('scroll', position, { passive: true })
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(position)
        : undefined
    observer?.observe(stage)
    observer?.observe(toolbar)
    return () => {
      stage.removeEventListener('scroll', position)
      observer?.disconnect()
    }
  })

  useEffect(() => {
    const stage = stageRef.current
    if (!editing || !stage) return
    let space = false
    let pan:
      | { id: number; left: number; top: number; x: number; y: number }
      | undefined
    const touches = new Map<number, { x: number; y: number }>()
    let pinch:
      | { distance: number; zoom: number; paperX: number; paperY: number }
      | undefined
    const paperPoint = (x: number, y: number) => {
      const paper = stage
        .querySelector('.studio-paper')
        ?.getBoundingClientRect()
      return paper?.width && paper.height
        ? {
            paperX: (x - paper.left) / paper.width,
            paperY: (y - paper.top) / paper.height,
          }
        : { paperX: 0.5, paperY: 0.5 }
    }
    const zoomAt = (
      value: number,
      point: NonNullable<typeof anchor.current>,
    ) => {
      const next = clampZoom(value)
      if (next === view.current.zoom) return
      anchor.current = point
      setManualZoom(next)
    }
    const wheel = (event: WheelEvent) => {
      event.preventDefault()
      const delta =
        event.deltaY *
        (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 160 : 1)
      zoomAt(view.current.zoom * Math.exp(-delta * 0.002), {
        screenX: event.clientX,
        screenY: event.clientY,
        ...paperPoint(event.clientX, event.clientY),
      })
    }
    const releaseSpace = () => {
      space = false
      stage.removeAttribute('data-pan-ready')
    }
    const keydown = (event: KeyboardEvent) => {
      if (
        event.code !== 'Space' ||
        !(event.target instanceof Node) ||
        !stage.contains(event.target)
      )
        return
      if (
        (event.target as Element).closest(
          'input, select, textarea, button, [contenteditable]',
        )
      )
        return
      event.preventDefault()
      space = true
      stage.dataset.panReady = 'true'
    }
    const keyup = (event: KeyboardEvent) => {
      if (event.code === 'Space') releaseSpace()
    }
    const point = (event: PointerEvent) => ({
      x: event.clientX,
      y: event.clientY,
    })
    const pinchPoints = () => {
      const [first, second] = touches.values()
      return {
        distance: Math.hypot(first.x - second.x, first.y - second.y),
        x: (first.x + second.x) / 2,
        y: (first.y + second.y) / 2,
      }
    }
    const consume = (event: PointerEvent) => {
      event.preventDefault()
      event.stopPropagation()
    }
    const down = (event: PointerEvent) => {
      if (event.pointerType === 'touch') {
        touches.set(event.pointerId, point(event))
        if (touches.size >= 2) {
          if (touches.size === 2) {
            const { x, y, distance } = pinchPoints()
            pinch = {
              distance: Math.max(1, distance),
              zoom: view.current.zoom,
              ...paperPoint(x, y),
            }
            view.current.cancelDrag()
            for (const id of touches.keys()) stage.setPointerCapture?.(id)
          }
          consume(event)
          return
        }
      }
      if ((space && event.button === 0) || event.button === 1) {
        pan = {
          id: event.pointerId,
          left: stage.scrollLeft,
          top: stage.scrollTop,
          ...point(event),
        }
        stage.setPointerCapture?.(event.pointerId)
        consume(event)
      }
    }
    const move = (event: PointerEvent) => {
      if (pinch && touches.has(event.pointerId)) {
        touches.set(event.pointerId, point(event))
        if (touches.size >= 2) {
          const { x, y, distance } = pinchPoints()
          zoomAt((pinch.zoom * distance) / pinch.distance, {
            screenX: x,
            screenY: y,
            paperX: pinch.paperX,
            paperY: pinch.paperY,
          })
        }
        consume(event)
      } else if (pan && pan.id === event.pointerId) {
        stage.scrollLeft = pan.left + pan.x - event.clientX
        stage.scrollTop = pan.top + pan.y - event.clientY
        consume(event)
      } else if (touches.has(event.pointerId))
        touches.set(event.pointerId, point(event))
    }
    const up = (event: PointerEvent) => {
      if (touches.delete(event.pointerId) && pinch) {
        if (!touches.size) pinch = undefined
        consume(event)
      } else if (pan && pan.id === event.pointerId) {
        pan = undefined
        consume(event)
      }
    }
    stage.addEventListener('wheel', wheel, { passive: false })
    stage.addEventListener('pointerdown', down, true)
    stage.addEventListener('pointermove', move, true)
    stage.addEventListener('pointerup', up, true)
    stage.addEventListener('pointercancel', up, true)
    window.addEventListener('keydown', keydown)
    window.addEventListener('keyup', keyup)
    window.addEventListener('blur', releaseSpace)
    return () => {
      stage.removeEventListener('wheel', wheel)
      stage.removeEventListener('pointerdown', down, true)
      stage.removeEventListener('pointermove', move, true)
      stage.removeEventListener('pointerup', up, true)
      stage.removeEventListener('pointercancel', up, true)
      window.removeEventListener('keydown', keydown)
      window.removeEventListener('keyup', keyup)
      window.removeEventListener('blur', releaseSpace)
    }
  }, [editing])

  return {
    stageRef,
    toolbarRef,
    zoom,
    fit,
    setZoom: (value: number) => setManualZoom(clampZoom(value)),
    fitStage: () => {
      anchor.current = null
      setManualZoom(null)
    },
  }
}
