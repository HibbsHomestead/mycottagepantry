import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Star, Search, Check, ChevronDown } from 'lucide-react'
import { Popover, PopoverTrigger, PopoverContent } from './ui/popover'
import {
  labelFonts,
  bundledLabelFonts,
  fontFileUrl,
  fontFaceKey,
  type LabelFont,
} from '@/lib/label-font-catalog'

const fontRules = (fonts: LabelFont[], preview = false, retry = 0) =>
  fonts
    .flatMap((font) =>
      (preview || !font.weights.includes(700) ? [400] : [400, 700]).map(
        (weight) =>
          `@font-face{font-family:${JSON.stringify(font.name)};src:url("${fontFileUrl(fontFaceKey(font, weight === 700))}${retry && font.source !== 'bundled' ? `&retry=${retry}` : ''}")${font.source === 'google' ? '' : ` format('${font.browserFormat || 'truetype'}')`};font-weight:${weight};font-display:swap}`,
      ),
    )
    .join('')

export const fontCss = (
  names?: string[],
  customFonts: LabelFont[] = [],
  retry = 0,
) =>
  fontRules(
    names
      ? [...labelFonts, ...customFonts].filter((font) =>
          names.includes(font.name),
        )
      : bundledLabelFonts,
    false,
    retry,
  )

export type FontPreferences = { favorites: string[]; recent: string[] }
const filters = ['All', 'Favorites', 'Recent', 'Uploaded'] as const
const pageSize = 40
const gap = 8

export function fontPopupPosition(
  anchor: DOMRect,
  viewport: { left: number; top: number; right: number; bottom: number },
  protectedRects: DOMRect[],
) {
  const { left, top, right, bottom } = viewport
  const width = Math.min(344, right - left)
  const clamp = (value: number, min: number, max: number) =>
    Math.max(min, Math.min(value, max))
  const preferredHeight = (bottom - top) * 0.6
  const anchorX = clamp(anchor.right - width, left, right - width)
  const anchorY = clamp(anchor.top, top, bottom - preferredHeight)
  const alignments = [
    ...new Set([anchorX, clamp(anchor.left, left, right - width)]),
  ]
  const positions = [
    ...alignments.flatMap((x) => [
      {
        left: x,
        top: Math.max(top, anchor.bottom + gap),
        bottom,
        above: false,
      },
      { left: x, top, bottom: Math.min(bottom, anchor.top - gap), above: true },
    ]),
    ...[anchor.left - width - gap, anchor.right + gap]
      .filter((x) => x >= left && x + width <= right)
      .map((x) => ({ left: x, top: anchorY, bottom, above: false })),
  ]
  const fits = positions
    .flatMap((position) => {
      let spaces = [position]
      for (const rect of protectedRects) {
        if (
          rect.right + gap <= position.left ||
          rect.left - gap >= position.left + width
        )
          continue
        spaces = spaces.flatMap((space) =>
          rect.bottom + gap <= space.top || rect.top - gap >= space.bottom
            ? [space]
            : [
                { ...space, bottom: rect.top - gap },
                { ...space, top: rect.bottom + gap },
              ],
        )
      }
      return spaces.map((space) => {
        const height = Math.min(preferredHeight, space.bottom - space.top)
        const y = space.above ? space.bottom - height : space.top
        return { left: space.left, top: y, width, height }
      })
    })
    .filter((position) => position.height > 0)
  return (
    fits.find((position) => position.height === preferredHeight) ??
    fits.sort((first, second) => second.height - first.height)[0]
  )
}

function FontRow({
  font,
  children,
}: {
  font: LabelFont
  children: React.ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    if (font.source === 'bundled') return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: '60px' },
    )
    if (ref.current) observer.observe(ref.current)
    return () => observer.disconnect()
  }, [font.source])
  return (
    <div ref={ref} role="listitem" className="font-library-row">
      {visible && <style>{fontRules([font], true)}</style>}
      {children}
    </div>
  )
}

export function FontPicker({
  value,
  customFonts = [],
  onChange,
  onUploadRequest,
  preferences: savedPreferences = { favorites: [], recent: [] },
  onPreferences,
  disabled = false,
  compact = false,
  displayValue,
  selectedRects,
  pdfRequiresSfnt,
  nonEmbeddableFonts,
}: {
  value: string
  customFonts?: LabelFont[]
  onChange: (font: string) => void
  onUploadRequest?: () => void
  preferences?: FontPreferences
  onPreferences?: (preferences: FontPreferences) => void
  disabled?: boolean
  compact?: boolean
  displayValue?: string
  selectedRects?: () => DOMRect[]
  pdfRequiresSfnt?: boolean
  nonEmbeddableFonts?: ReadonlySet<string>
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<(typeof filters)[number]>('All')
  const [limit, setLimit] = useState(pageSize)
  const [active, setActive] = useState(-1)
  const [preferences, setPreferences] = useState(savedPreferences)
  const [position, setPosition] =
    useState<ReturnType<typeof fontPopupPosition>>()
  const trigger = useRef<HTMLButtonElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const more = useRef<HTMLDivElement>(null)
  const id = useId()
  const savedSignature = JSON.stringify(savedPreferences)
  useEffect(() => setPreferences(savedPreferences), [savedSignature])

  useLayoutEffect(() => {
    if (!open) return
    function update() {
      if (!trigger.current) return
      const visual = window.visualViewport
      const left = visual?.offsetLeft ?? 0
      const top = visual?.offsetTop ?? 0
      const header =
        trigger.current.closest('.workspace')?.querySelector('.topbar') ??
        document.querySelector('.topbar')
      const headerBottom = header?.getBoundingClientRect().bottom ?? 0
      const mobileNav = document
        .querySelector('.mobile-bottom-nav')
        ?.getBoundingClientRect()
      const bottom = top + (visual?.height ?? window.innerHeight)
      const next = fontPopupPosition(
        trigger.current.getBoundingClientRect(),
        {
          left: left + gap,
          top: Math.max(top, headerBottom) + gap,
          right: left + (visual?.width ?? window.innerWidth) - gap,
          bottom:
            Math.min(bottom, mobileNav?.height ? mobileNav.top : bottom) - gap,
        },
        selectedRects?.() ?? [],
      )
      setPosition((previous) =>
        JSON.stringify(previous) === JSON.stringify(next) ? previous : next,
      )
    }
    update()
    window.addEventListener('scroll', update, true)
    window.addEventListener('resize', update)
    window.visualViewport?.addEventListener('resize', update)
    window.visualViewport?.addEventListener('scroll', update)
    return () => {
      window.removeEventListener('scroll', update, true)
      window.removeEventListener('resize', update)
      window.visualViewport?.removeEventListener('resize', update)
      window.visualViewport?.removeEventListener('scroll', update)
    }
  }, [open, selectedRects])

  const fonts = open
    ? [...labelFonts, ...customFonts]
        .filter(
          (font) =>
            font.name.toLowerCase().includes(query.trim().toLowerCase()) &&
            (filter === 'All' ||
              (filter === 'Uploaded' && font.source === 'custom') ||
              (filter === 'Favorites' &&
                preferences.favorites.includes(font.name)) ||
              (filter === 'Recent' && preferences.recent.includes(font.name))),
        )
        .sort((first, second) =>
          filter === 'Recent'
            ? preferences.recent.indexOf(first.name) -
              preferences.recent.indexOf(second.name)
            : Number(second.name === value) - Number(first.name === value),
        )
    : []

  useEffect(() => {
    if (!more.current) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setLimit((count) => count + pageSize)
      },
      { root: list.current, rootMargin: '60px' },
    )
    observer.observe(more.current)
    return () => observer.disconnect()
  }, [open, limit, fonts.length, query, filter])

  function resetList() {
    setActive(-1)
    setLimit(pageSize)
    if (list.current) list.current.scrollTop = 0
  }
  function updatePreferences(next: FontPreferences) {
    setPreferences(next)
    onPreferences?.(next)
  }
  function applyFont(font: LabelFont) {
    onChange(font.name)
    if (preferences.recent[0] !== font.name)
      updatePreferences({
        ...preferences,
        recent: [
          font.name,
          ...preferences.recent.filter((name) => name !== font.name),
        ].slice(0, 16),
      })
    setOpen(false)
  }
  useEffect(() => {
    if (active >= 0)
      document
        .getElementById(`${id}-${active}`)
        ?.scrollIntoView?.({ block: 'nearest' })
  }, [active, id])

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) resetList()
        setOpen(next)
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          ref={trigger}
          className={`font-picker-trigger${compact ? ' font-picker-compact' : ''}`}
          disabled={disabled}
          aria-label={`Font: ${displayValue || value}`}
          title={`Font family: ${displayValue || value}`}
        >
          <span className="font-picker-value">{displayValue || value}</span>
          {compact ? (
            <ChevronDown size={12} aria-hidden="true" />
          ) : (
            <span>Browse fonts</span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="font-library"
        aria-label="Font library"
        avoidCollisions={false}
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          search.current?.focus({ preventScroll: true })
        }}
        style={
          position
            ? {
                left: position.left,
                top: position.top,
                width: position.width,
                height: position.height,
              }
            : undefined
        }
        onKeyDown={(event) => {
          if (!['ArrowDown', 'ArrowUp'].includes(event.key) || !fonts.length)
            return
          event.preventDefault()
          const focused =
            event.target instanceof HTMLElement
              ? event.target.closest<HTMLElement>('[data-font-index]')
              : null
          const index = focused ? Number(focused.dataset.fontIndex) : active
          const next = Math.max(
            0,
            Math.min(
              fonts.length - 1,
              index + (event.key === 'ArrowDown' ? 1 : -1),
            ),
          )
          if (next >= limit)
            setLimit(Math.ceil((next + 1) / pageSize) * pageSize)
          setActive(next)
          search.current?.focus({ preventScroll: true })
        }}
      >
        <div className="font-search">
          <Search size={16} aria-hidden="true" />
          <input
            ref={search}
            aria-label="Search fonts"
            placeholder="Search fonts"
            value={query}
            aria-describedby={active >= 0 ? `${id}-highlight` : undefined}
            onChange={(event) => {
              setQuery(event.target.value)
              resetList()
            }}
            onKeyDown={(event) => {
              if (
                event.key === 'Enter' &&
                !event.nativeEvent.isComposing &&
                fonts[active < 0 ? 0 : active]
              ) {
                event.preventDefault()
                applyFont(fonts[active < 0 ? 0 : active])
              }
            }}
          />
        </div>
        <span className="sr-only" id={`${id}-highlight`} role="status">
          {fonts[active]?.name}
        </span>
        <div className="font-filters" role="group" aria-label="Filter fonts">
          {filters.map((name) => (
            <button
              type="button"
              key={name}
              aria-pressed={filter === name}
              onClick={() => {
                setFilter(name)
                resetList()
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <div
          className="font-library-list"
          role="list"
          aria-label="Fonts"
          ref={list}
        >
          {fonts.slice(0, limit).map((font, index) => {
            const favorite = preferences.favorites.includes(font.name)
            const badge =
              !font.embedding || nonEmbeddableFonts?.has(font.name)
                ? 'Not print-safe'
                : pdfRequiresSfnt && font.browserFormat?.startsWith('woff')
                  ? 'PDF limited'
                  : font.source === 'custom'
                    ? 'Uploaded'
                    : font.source === 'google'
                      ? 'On demand'
                      : undefined
            const selected = font.name === (displayValue || value)
            const details = `${font.readability} · ${font.minimumPt} pt+ · Weights ${font.weights.join(', ')} · ${font.license}`
            return (
              <FontRow key={font.name} font={font}>
                <button
                  type="button"
                  className="font-option"
                  id={`${id}-${index}`}
                  data-font-index={index}
                  aria-label={`Use ${font.name}`}
                  aria-describedby={badge ? `${id}-badge-${index}` : undefined}
                  aria-pressed={selected}
                  data-active={active === index}
                  title={details}
                  onClick={() => applyFont(font)}
                >
                  <span style={{ fontFamily: JSON.stringify(font.name) }}>
                    {font.name}
                  </span>
                  {selected && <Check size={14} aria-hidden="true" />}
                  {badge && <small id={`${id}-badge-${index}`}>{badge}</small>}
                </button>
                <div className="font-row-actions">
                  <button
                    type="button"
                    className="font-favorite"
                    aria-label={`Favorite ${font.name}`}
                    aria-pressed={favorite}
                    disabled={!onPreferences}
                    onClick={() =>
                      updatePreferences({
                        ...preferences,
                        favorites: favorite
                          ? preferences.favorites.filter(
                              (name) => name !== font.name,
                            )
                          : [...preferences.favorites, font.name],
                      })
                    }
                  >
                    <Star
                      size={16}
                      fill={favorite ? 'currentColor' : 'none'}
                      aria-hidden="true"
                    />
                  </button>
                  {font.source !== 'custom' && (
                    <a
                      className="font-license-link"
                      href={
                        'https://fonts.google.com/specimen/' +
                        encodeURIComponent(font.name).replace(/%20/g, '+')
                      }
                      target="_blank"
                      rel="noreferrer"
                      title={details}
                      aria-label={`${font.name} details and license`}
                    >
                      Details &amp; license
                    </a>
                  )}
                </div>
              </FontRow>
            )
          })}
          {fonts.length > limit && <div ref={more} aria-hidden="true" />}
          {!fonts.length && (
            <p className="font-empty">
              {query
                ? 'No matching fonts.'
                : `No ${filter.toLowerCase()} fonts yet.`}
            </p>
          )}
        </div>
        {onUploadRequest && (
          <button
            type="button"
            className="font-upload-link"
            onClick={() => {
              setOpen(false)
              onUploadRequest()
            }}
          >
            Upload font
          </button>
        )}
      </PopoverContent>
    </Popover>
  )
}
