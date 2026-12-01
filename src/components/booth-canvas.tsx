import {
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'
import {
  boothAngle,
  boothGrid,
  boothRadius,
  boothSize,
  boothWarnings,
  resizeBoothItem,
  rotateBooth,
  snapBooth,
  type BoothDocument,
  type BoothItem,
  type BoothPoint,
  type BoothPreview,
} from '../lib/booth-layout'

export function BoothShape({
  item,
  ...props
}: { item: BoothPreview } & React.SVGProps<
  SVGRectElement & SVGEllipseElement
>) {
  return item.shape === 'circle' ? (
    <ellipse {...props} rx={item.width / 2} ry={item.depth / 2} />
  ) : (
    <rect
      {...props}
      x={-item.width / 2}
      y={-item.depth / 2}
      width={item.width}
      height={item.depth}
      rx={item.shape === 'rounded' ? boothRadius(item.width, item.depth) : 0}
    />
  )
}

export function BoothThumbnail({
  width,
  depth,
  thumbnail,
}: Pick<BoothDocument, 'width' | 'depth'> & { thumbnail: BoothPreview[] }) {
  const id = useId()
  return (
    <svg
      className="booth-thumbnail"
      viewBox={`0 0 ${width} ${depth}`}
      aria-hidden="true"
    >
      <defs>
        <pattern
          id={id}
          width={width / 10}
          height={depth / 10}
          patternUnits="userSpaceOnUse"
        >
          <path
            stroke="#b8c1b1"
            strokeWidth={Math.min(width, depth) / 250}
            fill="none"
            d={`M${width / 10} 0H0V${depth / 10}`}
          />
        </pattern>
      </defs>
      <rect width={width} height={depth} fill="#f5f7ee" />
      <rect width={width} height={depth} fill={`url(#${id})`} />
      {thumbnail.map((item, index) => (
        <g
          key={index}
          transform={`translate(${item.x} ${item.y}) rotate(${item.rotation})`}
        >
          <BoothShape
            item={item}
            fill={item.color}
            stroke="#3e4737"
            strokeWidth={Math.min(width, depth) / 170}
          />
        </g>
      ))}
    </svg>
  )
}

type Props = {
  layout: BoothDocument
  selected: string[]
  editable: boolean
  snap: boolean
  snapAngle: boolean
  zoom: number
  setZoom: (zoom: number) => void
  pan: boolean
  measuring: boolean
  select: (id: string | null, multi?: boolean) => void
  onGesture: (active: boolean) => void
  commit: (layout: BoothDocument) => void
  onKeyDown: (event: KeyboardEvent) => void
  finishMeasure: (points: [BoothPoint, BoothPoint]) => void
}
type Gesture = {
  start: BoothPoint
  base: BoothDocument
  mode: 'move' | 'resize' | 'rotate' | 'pan' | 'measure'
  origin: BoothPoint
  item?: BoothItem
  selected: string[]
  last?: BoothDocument
  moved: boolean
  pinch?: {
    center: BoothPoint
    distance: number
    angle: number
    zoom: number
    origin: BoothPoint
    rotate: boolean
  }
}
const distance = (first: BoothPoint, second: BoothPoint) =>
  Math.hypot(second.x - first.x, second.y - first.y)
const angle = (first: BoothPoint, second: BoothPoint) =>
  (Math.atan2(second.y - first.y, second.x - first.x) * 180) / Math.PI
const midpoint = (first: BoothPoint, second: BoothPoint) => ({
  x: (first.x + second.x) / 2,
  y: (first.y + second.y) / 2,
})

export function BoothCanvas({
  layout: savedLayout,
  selected,
  editable,
  snap,
  snapAngle,
  zoom,
  setZoom,
  pan,
  measuring,
  select,
  onGesture,
  commit,
  onKeyDown,
  finishMeasure,
}: Props) {
  const svg = useRef<SVGSVGElement>(null),
    plane = useRef<SVGGElement>(null)
  const pointers = useRef(new Map<number, BoothPoint>())
  const gesture = useRef<Gesture | null>(null)
  const [preview, setPreview] = useState<BoothDocument | null>(null)
  const layout = preview || savedLayout
  const selectedIds = useMemo(() => new Set(selected), [selected])
  const [origin, setOrigin] = useState<BoothPoint>({ x: 0, y: 0 })
  const [measureStart, setMeasureStart] = useState<BoothPoint | null>(null)
  const pattern = useId(),
    description = useId()
  const warnings = useMemo(() => boothWarnings(layout), [layout])
  const grid = boothGrid(layout.unit),
    step = snap ? grid / 4 : 0
  const marginX = Math.max(layout.width / 8, 6),
    marginY = Math.max(layout.depth / 8, 6)
  const text =
    Math.max(layout.width + marginX * 2, layout.depth + marginY * 2) / 45
  const selectedItem =
    selected.length === 1
      ? layout.items.find((item) => item.id === selected[0])
      : undefined
  function position(
    point: BoothPoint,
    layer: SVGGraphicsElement | null = plane.current,
  ) {
    const matrix = layer?.getScreenCTM()
    if (!matrix) return point
    const local = new DOMPoint(point.x, point.y).matrixTransform(
      matrix.inverse(),
    )
    return { x: local.x, y: local.y }
  }
  function start(event: PointerEvent<SVGSVGElement>) {
    if (event.button !== 0 && event.button !== 1) return
    const screen = { x: event.clientX, y: event.clientY }
    pointers.current.set(event.pointerId, screen)
    if (pointers.current.size > 2) return
    event.currentTarget.setPointerCapture(event.pointerId)
    event.currentTarget.focus({ preventScroll: true })
    if (pointers.current.size === 2 && gesture.current) {
      const [first, second] = [...pointers.current.values()]
      const current = gesture.current
      current.pinch = {
        center: midpoint(first, second),
        distance: Math.max(1, distance(first, second)),
        angle: angle(first, second),
        zoom,
        origin,
        rotate:
          editable &&
          current.mode !== 'pan' &&
          current.mode !== 'measure' &&
          !!current.selected.length,
      }
      return
    }
    const target = (event.target as Element).closest<SVGElement>(
      '[data-booth-item], [data-booth-handle]',
    )
    const item = layout.items.find(
      (candidate) => candidate.id === target?.dataset.boothItem,
    )
    const handle = target?.dataset.boothHandle as
      'resize' | 'rotate' | undefined
    const isPan = pan || event.button === 1 || event.altKey
    let moveSelection = selected
    if (!isPan && !measuring && !handle) {
      if (item) {
        const group = item.group
          ? layout.items
              .filter((candidate) => candidate.group === item.group)
              .map((candidate) => candidate.id)
          : [item.id]
        if (
          !selected.includes(item.id) ||
          event.shiftKey ||
          event.metaKey ||
          event.ctrlKey
        ) {
          const multi = event.shiftKey || event.metaKey || event.ctrlKey
          moveSelection = multi
            ? selected.includes(item.id)
              ? selected.filter((id) => !group.includes(id))
              : [...new Set([...selected, ...group])]
            : group
          select(item.id, multi)
        }
      } else {
        select(null)
        moveSelection = []
      }
    }
    gesture.current = {
      base: layout,
      start: screen,
      origin,
      selected: moveSelection,
      item: handle ? selectedItem : item,
      moved: false,
      mode: measuring
        ? 'measure'
        : isPan || (!item && !handle)
          ? 'pan'
          : handle || 'move',
    }
  }
  function move(event: PointerEvent<SVGSVGElement>) {
    const current = gesture.current
    if (!current || !pointers.current.has(event.pointerId)) return
    const screen = { x: event.clientX, y: event.clientY }
    pointers.current.set(event.pointerId, screen)
    if (current.pinch) {
      if (pointers.current.size !== 2) return
      const { pinch } = current,
        [first, second] = [...pointers.current.values()]
      const center = midpoint(first, second)
      const nextZoom = Math.max(
        0.5,
        Math.min(8, (pinch.zoom * distance(first, second)) / pinch.distance),
      )
      const initial = position(pinch.center, svg.current),
        local = position(center, svg.current)
      const focus = {
        x:
          (initial.x - pinch.origin.x - (layout.width * (1 - pinch.zoom)) / 2) /
          pinch.zoom,
        y:
          (initial.y - pinch.origin.y - (layout.depth * (1 - pinch.zoom)) / 2) /
          pinch.zoom,
      }
      setZoom(nextZoom)
      setOrigin({
        x: local.x - focus.x * nextZoom - (layout.width * (1 - nextZoom)) / 2,
        y: local.y - focus.y * nextZoom - (layout.depth * (1 - nextZoom)) / 2,
      })
      if (pinch.rotate) {
        const degrees = snapBooth(
          angle(first, second) - pinch.angle,
          snapAngle ? 15 : 0,
        )
        const members = current.base.items.filter(
          (item) => current.selected.includes(item.id) && !item.locked,
        )
        if (!members.length) return
        const pivot = {
          x: members.reduce((sum, item) => sum + item.x, 0) / members.length,
          y: members.reduce((sum, item) => sum + item.y, 0) / members.length,
        }
        current.last = {
          ...current.base,
          items: current.base.items.map((item) => {
            if (!members.includes(item)) return item
            const offset = rotateBooth(
              { x: item.x - pivot.x, y: item.y - pivot.y },
              degrees,
            )
            return {
              ...item,
              x: Math.max(-12000, Math.min(12000, pivot.x + offset.x)),
              y: Math.max(-12000, Math.min(12000, pivot.y + offset.y)),
              rotation: boothAngle(item.rotation + degrees),
            }
          }),
        }
        if (!preview) onGesture(true)
        setPreview(current.last)
      }
      current.moved = true
      return
    }
    if (distance(current.start, screen) < 3 && !current.moved) return
    current.moved = true
    if (current.mode === 'measure') return
    if (current.mode === 'pan') {
      const next = position(screen, svg.current),
        start = position(current.start, svg.current)
      setOrigin({
        x: current.origin.x + next.x - start.x,
        y: current.origin.y + next.y - start.y,
      })
      return
    }
    if (!editable) return
    const nextPoint = position(screen),
      startPoint = position(current.start)
    const items = current.base.items.map((item) => {
      if (item.locked || !current.selected.includes(item.id)) return item
      if (current.mode === 'rotate')
        return {
          ...item,
          rotation: boothAngle(
            snapBooth(angle(item, nextPoint) + 90, snapAngle ? 15 : 0),
          ),
        }
      if (current.mode === 'resize')
        return resizeBoothItem(item, nextPoint, step)
      const anchor = current.item || item
      return {
        ...item,
        x: Math.max(
          -12000,
          Math.min(
            12000,
            item.x +
              snapBooth(anchor.x + nextPoint.x - startPoint.x, step) -
              anchor.x,
          ),
        ),
        y: Math.max(
          -12000,
          Math.min(
            12000,
            item.y +
              snapBooth(anchor.y + nextPoint.y - startPoint.y, step) -
              anchor.y,
          ),
        ),
      }
    })
    current.last = { ...current.base, items }
    if (!preview) onGesture(true)
    setPreview(current.last)
  }
  function finish(event: PointerEvent<SVGSVGElement>, cancelled = false) {
    pointers.current.delete(event.pointerId)
    const current = gesture.current
    if (!current || pointers.current.size) return
    gesture.current = null
    setPreview(null)
    onGesture(false)
    if (cancelled) return
    if (current.last) commit(current.last)
    if (current.mode === 'measure' && !current.moved) {
      const point = position(current.start)
      if (measureStart) {
        finishMeasure([measureStart, point])
        setMeasureStart(null)
      } else setMeasureStart(point)
    }
  }
  const labeled = (content: ReactNode, x: number, y: number, size = text) => (
    <text
      className="booth-diagram-label"
      x={x}
      y={y}
      fontSize={size}
      textAnchor="middle"
      pointerEvents="none"
    >
      {content}
    </text>
  )
  return (
    <div className="booth-sheet">
      <svg
        ref={svg}
        aria-label="Floor plan canvas"
        aria-describedby={description}
        tabIndex={0}
        role="group"
        viewBox={`${-marginX} ${-marginY} ${layout.width + marginX * 2} ${layout.depth + marginY * 2}`}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={(event) => finish(event, true)}
        onKeyDown={onKeyDown}
      >
        <defs>
          <pattern
            id={pattern}
            width={grid}
            height={grid}
            patternUnits="userSpaceOnUse"
          >
            <path
              d={`M${grid} 0H0V${grid}`}
              fill="none"
              stroke="#b9c9b9"
              strokeWidth="0.65"
              vectorEffect="non-scaling-stroke"
            />
          </pattern>
        </defs>
        <g
          ref={plane}
          transform={`translate(${origin.x + (layout.width * (1 - zoom)) / 2} ${origin.y + (layout.depth * (1 - zoom)) / 2}) scale(${zoom})`}
        >
          <rect width={layout.width} height={layout.depth} fill="#fcfdf7" />
          <rect
            width={layout.width}
            height={layout.depth}
            fill={`url(#${pattern})`}
            stroke="#405346"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
          {labeled(layout.sides.back, layout.width / 2, -text * 0.8)}
          {labeled(
            layout.sides.front,
            layout.width / 2,
            layout.depth + text * 1.65,
          )}
          <g transform={`translate(${-text} ${layout.depth / 2}) rotate(-90)`}>
            {labeled(layout.sides.left, 0, 0)}
          </g>
          <g
            transform={`translate(${layout.width + text * 1.45} ${layout.depth / 2}) rotate(90)`}
          >
            {labeled(layout.sides.right, 0, 0)}
          </g>
          {layout.items.map((item) => {
            const chosen = selectedIds.has(item.id),
              warned =
                warnings.overlap.has(item.id) || warnings.outside.has(item.id)
            const font = Math.min(
              text * 0.9,
              item.width / Math.max(3, item.label.length * 0.57),
              item.depth * 0.28,
            )
            return (
              <g
                key={item.id}
                data-booth-item={item.id}
                transform={`translate(${item.x} ${item.y}) rotate(${item.rotation})`}
              >
                <title>
                  {item.label}: {boothSize(item.width, layout.unit)} ×{' '}
                  {boothSize(item.depth, layout.unit)}, {item.rotation}°
                  {item.locked ? ', locked' : ''}
                  {warned ? ', check placement' : ''}
                </title>
                <BoothShape
                  item={item}
                  fill={item.color}
                  stroke={chosen ? '#24545f' : '#38483b'}
                  vectorEffect="non-scaling-stroke"
                  strokeWidth={chosen ? 3 : 1.25}
                  strokeDasharray={warned ? '5 3' : undefined}
                />
                {labeled((warned ? '! ' : '') + item.label, 0, font / 4, font)}
                {chosen &&
                  labeled(
                    `${boothSize(item.width, layout.unit)} × ${boothSize(item.depth, layout.unit)}`,
                    0,
                    -item.depth / 2 - text * 0.4,
                    text * 0.7,
                  )}
              </g>
            )
          })}
          {selectedItem &&
            editable &&
            !selectedItem.locked &&
            !measuring &&
            !pan && (
              <g
                transform={`translate(${selectedItem.x} ${selectedItem.y}) rotate(${selectedItem.rotation})`}
              >
                <path
                  d={`M0 ${-selectedItem.depth / 2}v${(-text * 3) / zoom}`}
                  stroke="#24545f"
                  vectorEffect="non-scaling-stroke"
                  pointerEvents="none"
                />
                {(['rotate', 'resize'] as const).map((handle) => (
                  <g
                    key={handle}
                    data-booth-handle={handle}
                    transform={`translate(${handle === 'resize' ? selectedItem.width / 2 : 0} ${handle === 'resize' ? selectedItem.depth / 2 : -selectedItem.depth / 2 - (text * 3) / zoom}) scale(${1 / zoom})`}
                  >
                    <title>
                      {handle === 'rotate'
                        ? 'Drag to rotate'
                        : 'Drag to resize'}
                    </title>
                    <circle r={text * 3.2} fill="transparent" />
                    <circle
                      r={text * 0.95}
                      fill="#fff"
                      stroke="#24545f"
                      strokeWidth="2"
                      vectorEffect="non-scaling-stroke"
                    />
                    {labeled(
                      handle === 'rotate' ? '↻' : '↘',
                      0,
                      text * 0.45,
                      text * 1.25,
                    )}
                  </g>
                ))}
              </g>
            )}
          {layout.aisle && (
            <g pointerEvents="none">
              <line
                x1={layout.aisle[0].x}
                x2={layout.aisle[1].x}
                y1={layout.aisle[0].y}
                y2={layout.aisle[1].y}
                stroke="#224358"
                strokeWidth="3"
                strokeDasharray="5 3"
                vectorEffect="non-scaling-stroke"
              />
              {[...layout.aisle].map((point, index) => (
                <circle
                  key={index}
                  cx={point.x}
                  cy={point.y}
                  r={text * 0.55}
                  fill="#224358"
                />
              ))}
              {labeled(
                boothSize(distance(...layout.aisle), layout.unit),
                midpoint(...layout.aisle).x,
                midpoint(...layout.aisle).y - text,
                text,
              )}
            </g>
          )}
          {measuring && measureStart && (
            <circle
              cx={measureStart.x}
              cy={measureStart.y}
              r={text * 0.65}
              fill="#224358"
              pointerEvents="none"
            />
          )}
        </g>
      </svg>
      <div className="booth-sheet-footer" id={description}>
        <span>
          {boothSize(layout.width, layout.unit)} ×{' '}
          {boothSize(layout.depth, layout.unit)} · grid{' '}
          {boothSize(grid, layout.unit)}
        </span>
        <span>
          {measuring ? (
            measureStart ? (
              'Select the second measurement point'
            ) : (
              'Select the first measurement point'
            )
          ) : (
            <>
              Overlap: {warnings.overlap.size} · Outside booth:{' '}
              {warnings.outside.size}
            </>
          )}
        </span>
        <button
          type="button"
          className="btn secondary"
          onClick={() => {
            setOrigin({ x: 0, y: 0 })
            setZoom(1)
          }}
        >
          Fit view
        </button>
      </div>
    </div>
  )
}
