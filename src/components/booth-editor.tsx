import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Hand,
  MousePointer2,
  Plus,
  Redo2,
  RotateCw,
  Ruler,
  Trash2,
  Undo2,
} from 'lucide-react'
import { BoothCanvas } from './booth-canvas'
import {
  boothAngle,
  boothBounds,
  boothDocumentSchema,
  boothIsShared,
  boothLinkLabel,
  boothPolygon,
  boothPresets,
  boothSides,
  boothUnits,
  roundBooth,
  type BoothDocument,
  type BoothDraft,
  type BoothItem,
  type BoothLink,
  type BoothPlan,
  type BoothPreset,
} from '../lib/booth-layout'
import { boothRequest, trackBoothSave } from '../lib/booth-session'
import {
  boothChecklistCsv,
  boothPage,
  exportBooth,
  type BoothExportOptions,
  type BoothReferenceName,
} from '../lib/booth-export'
import { useEditorLeaveGuard } from '../lib/editor-checkpoint'
import { FormErrorNotice } from './form-error-notice'

export type BoothDetail = {
  plan: BoothPlan
  document: BoothDocument
  links: BoothLink[]
  draft?: BoothDraft | null
  editable: boolean
}
export type BoothLibraryEntry = { id: string; preset: BoothPreset }
export type BoothCatalog = { value: string; label: string }[]
type Props = {
  scope: string
  detail: BoothDetail
  library: BoothLibraryEntry[]
  eventId?: string
  eventName: (id: string) => string
  onClose: () => void
  onSaved: () => void
  onLibrary: (preset: BoothPreset) => Promise<void>
  catalog: BoothCatalog
  onAction: (
    action: 'copy' | 'copy-event' | 'link' | 'archive' | 'unlink',
    draft?: BoothDraft,
    event?: string,
  ) => void
}
type SaveResult = {
  revision?: number
  draft?: BoothDraft
  links: BoothLink[]
  conflict?: boolean
  issue?: string
}
const button = 'btn secondary'
const clipPrefix = 'Cottage Pantry floor plan items\n'
const describeError = (error: unknown) =>
  error instanceof Error ? error.message : 'Could not save the floor plan.'
const clampPosition = (value: number) =>
  Math.min(12000, Math.max(-12000, value))

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="booth-field">
      <span>{label}</span>
      {children}
    </label>
  )
}
function NumberField({
  label,
  value,
  commit,
  min,
  max,
  step = 'any',
}: {
  label: string
  value: number
  commit: (value: number) => void
  min?: number
  max?: number
  step?: string | number
}) {
  return (
    <Field label={label}>
      <input
        key={value}
        type="number"
        defaultValue={Number(value.toFixed(4))}
        min={min}
        max={max}
        step={step}
        onBlur={(event) => {
          const input = event.currentTarget
          const next = input.valueAsNumber
          if (!input.validity.valid || !Number.isFinite(next)) {
            input.value = String(Number(value.toFixed(4)))
            return
          }
          if (next !== Number(value.toFixed(4))) commit(next)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur()
        }}
      />
    </Field>
  )
}

export function BoothEditor({
  scope,
  detail,
  library,
  eventId,
  eventName,
  onClose,
  onSaved,
  onAction,
  onLibrary,
  catalog,
}: Props) {
  const [layout, setLayout] = useState(
    detail.draft?.document || detail.document,
  )
  const [gesturing, setGesturing] = useState(false)
  const [selected, setSelected] = useState<string[]>([])
  const [links, setLinks] = useState(detail.links)
  const [draft, setDraft] = useState(detail.draft || null)
  const [sharedEditing, setSharedEditing] = useState(false)
  const [conflict, setConflict] = useState(
    !!detail.draft && detail.draft.base !== detail.plan.revision,
  )
  const [pending, setPending] = useState(false)
  const [status, setStatus] = useState(
    detail.draft ? 'Recovery draft restored' : 'Saved',
  )
  const [error, setError] = useState('')
  const [tool, setTool] = useState('select')
  const [zoom, setZoom] = useState(1)
  const [snap, setSnap] = useState(true),
    [snapAngle, setSnapAngle] = useState(false)
  const [preset, setPreset] = useState(boothPresets[0].type)
  const [showTools, setShowTools] = useState(false)
  const [showExport, setShowExport] = useState(false)
  const [options, setOptions] = useState<BoothExportOptions>({
    paper: 'letter',
    portrait: false,
    checklist: true,
    scaleLabel: true,
    scale: null,
  })
  const [history, setHistory] = useState<{
    past: BoothDocument[]
    future: BoothDocument[]
  }>({
    past: [],
    future: [],
  })
  const clipboard = useRef<BoothItem[]>([])
  const detailsRef = useRef<HTMLDetailsElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const autosave = useRef({
    desired: layout,
    confirmed: layout,
    base: detail.draft?.base || detail.plan.revision,
    token: detail.draft?.token || (null as string | null),
    acknowledged: undefined as string[] | undefined,
    inFlight: null as Promise<boolean> | null,
    republish: false,
    untrack: null as (() => void) | null,
  })
  const readOnly = !detail.editable || detail.plan.archived
  const shared = boothIsShared(links)
  const editable = !readOnly && (!shared || sharedEditing)
  const current = layout.items.find(
    (item) => selected.length === 1 && item.id === selected[0],
  )
  const unit = boothUnits[layout.unit]
  const catalogNames = useMemo(
    () => new Map(catalog.map(({ value, label }) => [value, label])),
    [catalog],
  )
  const referenceName: BoothReferenceName = (reference) =>
    catalogNames.get(`${reference.kind}:${reference.id}`) ||
    'Unavailable catalog record'
  useEditorLeaveGuard(pending || gesturing)
  const save = useCallback(
    async function saveLatest(flush = false): Promise<boolean> {
      const state = autosave.current
      if (state.inFlight) {
        const success = await state.inFlight
        return success && flush ? saveLatest(true) : success
      }
      if (state.desired === state.confirmed && !state.republish) {
        if (state.untrack) {
          state.untrack()
          state.untrack = null
          setPending(false)
          setStatus(state.token ? 'Private recovery draft saved' : 'Saved')
        }
        return true
      }
      const document = state.desired
      state.republish = false
      const valid = boothDocumentSchema.safeParse(document)
      if (!valid.success) {
        setError(
          'Enter a plan and item name, and keep all dimensions within the allowed range.',
        )
        return false
      }
      setStatus('Saving…')
      setError('')
      const publish: Promise<boolean> = boothRequest<SaveResult>(
        scope,
        undefined,
        {
          action: 'save',
          id: detail.plan.id,
          document: valid.data,
          base: state.base,
          token: state.token,
          acknowledged: state.acknowledged,
        },
      )
        .then((result) => {
          state.confirmed = document
          state.token = result.draft?.token || null
          if (result.revision) state.base = result.revision
          setLinks(result.links)
          if (
            result.draft &&
            boothIsShared(result.links) &&
            !result.issue &&
            !result.conflict
          ) {
            state.acknowledged = undefined
            setSharedEditing(false)
          }
          setDraft(result.draft || null)
          setConflict(!!result.conflict)
          if (result.issue) setError(result.issue)
          setStatus(result.draft ? 'Private recovery draft saved' : 'Saved')
          if (state.desired === document && !state.republish) {
            setPending(false)
            state.untrack?.()
            state.untrack = null
          }
          return true
        })
        .catch((reason: unknown) => {
          state.republish = true
          setStatus('Not yet saved')
          setError(describeError(reason))
          return false
        })
        .finally(() => {
          state.inFlight = null
        })
      state.inFlight = publish
      const success = await publish
      return success && flush ? saveLatest(true) : success
    },
    [scope, detail.plan.id],
  )
  function markPending() {
    const state = autosave.current
    if (!state.untrack) state.untrack = trackBoothSave(() => save(true))
    setPending(true)
    setStatus('Changes pending')
  }
  useEffect(() => {
    if (!pending) return
    const timer = window.setTimeout(() => {
      void save(true)
    }, 450)
    const retry = () => {
      void save(true)
    }
    window.addEventListener('online', retry)
    window.addEventListener('cottage.workspace.reconnected', retry)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('online', retry)
      window.removeEventListener('cottage.workspace.reconnected', retry)
    }
  }, [layout, pending, save])
  useEffect(() => {
    const state = autosave.current
    return () => state.untrack?.()
  }, [])
  function apply(next: BoothDocument, record = true) {
    const state = autosave.current
    if (
      next === state.desired ||
      JSON.stringify(next) === JSON.stringify(state.desired)
    )
      return
    if (record) {
      const previous = state.desired
      setHistory(({ past }) => ({
        past: [...past.slice(-59), previous],
        future: [],
      }))
    }
    state.desired = next
    setLayout(next)
    markPending()
  }
  function undo(redo = false) {
    if (!editable) return
    const source = redo ? history.future : history.past
    const next = source.at(-1)
    if (!next) return
    const previous = autosave.current.desired
    setHistory(
      redo
        ? { past: [...history.past, previous], future: source.slice(0, -1) }
        : { past: source.slice(0, -1), future: [...history.future, previous] },
    )
    apply(next, false)
  }
  function beginSharedEdit() {
    autosave.current.acknowledged = links.map((link) => link.eventId)
    setSharedEditing(true)
    if (draft && !conflict) {
      autosave.current.republish = true
      markPending()
      void save()
    }
  }
  function select(id: string | null, multi = false) {
    if (!id) return setSelected([])
    const item = layout.items.find((candidate) => candidate.id === id)
    if (!item) return
    const group = item.group
      ? layout.items
          .filter((candidate) => candidate.group === item.group)
          .map((candidate) => candidate.id)
      : [id]
    setSelected((previous) =>
      multi
        ? previous.includes(id)
          ? previous.filter((value) => !group.includes(value))
          : [...new Set([...previous, ...group])]
        : group,
    )
  }
  const selectedItems = layout.items.filter((item) =>
    selected.includes(item.id),
  )
  const movable = selectedItems.filter((item) => !item.locked)
  const patchItems = (
    update: (item: BoothItem) => BoothItem,
    allowLocked = false,
  ) => {
    if (editable)
      apply({
        ...layout,
        items: layout.items.map((item) =>
          selected.includes(item.id) && (allowLocked || !item.locked)
            ? update(item)
            : item,
        ),
      })
  }
  const remove = () => {
    if (editable)
      apply({
        ...layout,
        items: layout.items.filter(
          (item) => !selected.includes(item.id) || item.locked,
        ),
      })
    setSelected((ids) =>
      ids.filter((id) => !movable.some((item) => item.id === id)),
    )
  }
  function add() {
    if (!editable) return
    const source =
      boothPresets.find((item) => item.type === preset) ||
      library.find((item) => `library:${item.id}` === preset)?.preset
    if (!source) return
    if (layout.items.length >= 500)
      return setError('This plan already has 500 items.')
    const item: BoothItem = {
      ...source,
      x: layout.width / 2,
      y: layout.depth / 2,
      id: crypto.randomUUID(),
      rotation: 0,
      group: null,
      locked: false,
      reference: null,
      count: 0,
      notes: '',
    }
    apply({ ...layout, items: [...layout.items, item] })
    setSelected([item.id])
  }
  function paste(items: BoothItem[]) {
    if (!editable || !items.length) return
    if (layout.items.length + items.length > 500)
      return setError('Pasting these items would exceed the 500-item limit.')
    const groups = new Map<string, string>()
    const copies = items.map((item) => {
      if (item.group && !groups.has(item.group))
        groups.set(item.group, crypto.randomUUID())
      return {
        ...item,
        id: crypto.randomUUID(),
        x: clampPosition(item.x + 3),
        y: clampPosition(item.y + 3),
        locked: false,
        group: item.group ? groups.get(item.group)! : null,
      }
    })
    apply({ ...layout, items: [...layout.items, ...copies] })
    setSelected(copies.map((item) => item.id))
  }
  const rotate = (degrees: number) =>
    patchItems((item) => ({
      ...item,
      rotation: boothAngle(item.rotation + degrees),
    }))
  function order(forward: boolean) {
    if (!editable) return
    const items = [...layout.items]
    const chosen = (item: BoothItem) =>
      !item.locked && selected.includes(item.id)
    for (
      let index = forward ? items.length - 2 : 1;
      forward ? index >= 0 : index < items.length;
      index += forward ? -1 : 1
    ) {
      const other = index + (forward ? 1 : -1)
      if (chosen(items[index]) && !chosen(items[other]))
        [items[index], items[other]] = [items[other], items[index]]
    }
    apply({ ...layout, items })
  }
  function align(axis: 'left' | 'top' | 'x' | 'y', distribute = false) {
    if (movable.length < (distribute ? 3 : 2)) return
    const value = (item: BoothItem) =>
      axis === 'x' || axis === 'y'
        ? item[axis]
        : boothBounds(boothPolygon(item))[axis]
    const sorted = [...movable].sort(
      (first, second) => value(first) - value(second),
    )
    const first = value(sorted[0]),
      last = value(sorted[sorted.length - 1])
    patchItems((item) => {
      const rank = sorted.findIndex((entry) => entry.id === item.id)
      const shift =
        (distribute
          ? first + ((last - first) * rank) / (sorted.length - 1)
          : first) - value(item)
      const key = axis === 'left' || axis === 'x' ? 'x' : 'y'
      return { ...item, [key]: clampPosition(roundBooth(item[key] + shift)) }
    })
  }
  async function copySelection() {
    clipboard.current = selectedItems
    try {
      await navigator.clipboard.writeText(
        clipPrefix + JSON.stringify(selectedItems),
      )
    } catch {
      return
    }
  }
  async function pasteSelection() {
    if (clipboard.current.length) return paste(clipboard.current)
    try {
      const text = await navigator.clipboard.readText()
      if (!text.startsWith(clipPrefix) || text.length > 1_000_000) return
      const result = boothDocumentSchema.shape.items.safeParse(
        JSON.parse(text.slice(clipPrefix.length)),
      )
      if (result.success)
        paste(result.data.map((item) => ({ ...item, reference: null })))
    } catch {
      return
    }
  }
  function keyboard(event: KeyboardEvent) {
    if (
      event.altKey ||
      (event.target as Element).closest('input,textarea,select')
    )
      return
    const key = event.key.toLowerCase(),
      modifier = event.metaKey || event.ctrlKey
    if (modifier && key === 'a') {
      event.preventDefault()
      setSelected(layout.items.map((item) => item.id))
      return
    }
    if (modifier && key === 'c' && selected.length) {
      event.preventDefault()
      void copySelection()
      return
    }
    if (!editable) return
    if (modifier && key === 'z') {
      event.preventDefault()
      undo(event.shiftKey)
    } else if (modifier && key === 'y') {
      event.preventDefault()
      undo(true)
    } else if (modifier && key === 'v') {
      event.preventDefault()
      void pasteSelection()
    } else if (modifier && key === 'd') {
      event.preventDefault()
      paste(selectedItems)
    } else if (selected.length && ['backspace', 'delete'].includes(key)) {
      event.preventDefault()
      remove()
    } else if (selected.length && key === 'r') {
      event.preventDefault()
      rotate(event.shiftKey ? -15 : 15)
    } else if (
      selected.length &&
      ['arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(key)
    ) {
      event.preventDefault()
      const distance = event.shiftKey ? 6 : 1
      patchItems((item) => ({
        ...item,
        x: clampPosition(
          item.x +
            (key === 'arrowleft'
              ? -distance
              : key === 'arrowright'
                ? distance
                : 0),
        ),
        y: clampPosition(
          item.y +
            (key === 'arrowup'
              ? -distance
              : key === 'arrowdown'
                ? distance
                : 0),
        ),
      }))
    }
  }
  async function close() {
    if (await save(true)) onClose()
  }
  async function discard() {
    if (!draft || !(await save(true))) return
    try {
      await boothRequest(scope, undefined, {
        action: 'discard',
        id: detail.plan.id,
        token: autosave.current.token,
      })
      onSaved()
      onClose()
    } catch (reason) {
      setError(describeError(reason))
    }
  }
  async function runExport(type: 'png' | 'pdf' | 'print' | 'csv') {
    setError('')
    const print = type === 'print' ? window.open('', '_blank') : null
    if (type === 'print' && !print)
      return setError('Allow a new tab to open the print-ready PDF.')
    try {
      const file =
        type === 'csv'
          ? new Blob([boothChecklistCsv(layout, referenceName)], {
              type: 'text/csv',
            })
          : await exportBooth(
              layout,
              options,
              referenceName,
              type === 'png' ? 'png' : 'pdf',
            )
      const url = URL.createObjectURL(file)
      if (print) print.location.href = url
      else {
        const link = document.createElement('a')
        link.href = url
        link.download = `${layout.name.replace(/[^a-z0-9_-]+/gi, '-').slice(0, 90) || 'booth'}.${type}`
        link.click()
      }
      window.setTimeout(() => URL.revokeObjectURL(url), 300_000)
    } catch (reason) {
      print?.close()
      setError(describeError(reason))
    }
  }
  let scaleLabel = ''
  if (showExport) {
    try {
      scaleLabel = `1:${boothPage(layout, options).denominator}`
    } catch {
      scaleLabel = 'Does not fit'
    }
  }
  function savePreset() {
    if (!current) return
    const { label, shape, width, depth, color } = current
    void onLibrary({ type: 'custom', label, shape, width, depth, color }).catch(
      (reason: unknown) => setError(describeError(reason)),
    )
  }
  const selectedGroup =
    movable.length > 1 &&
    movable.every((item) => item.group && item.group === movable[0].group)
  const copyForEvent = () => {
    if (draft) onAction(eventId ? 'copy-event' : 'copy', draft, eventId)
  }
  return (
    <section className="booth-editor" aria-label="Floor plan editor">
      <header className="booth-editor-heading">
        <div>
          <button type="button" className={button} onClick={() => void close()}>
            ← Floor plans
          </button>
          <p className="booth-eyebrow">MARKET SETUP / PLAN EDITOR</p>
          <h2>{layout.name || 'Untitled booth'}</h2>
        </div>
        <div className="booth-save" role="status">
          <span>{detail.plan.archived ? 'Archived · read-only' : status}</span>
          {pending && (
            <button
              className={button}
              type="button"
              onClick={() => void save(true)}
            >
              Retry / save now
            </button>
          )}
          {!pending && draft && editable && !conflict && (
            <button
              className={button}
              type="button"
              onClick={() => {
                autosave.current.republish = true
                markPending()
                void save(true)
              }}
            >
              Publish draft
            </button>
          )}
        </div>
      </header>
      <FormErrorNotice message={error} />
      {!!links.length && (
        <aside className="booth-notice">
          <strong>
            {shared ? 'Used by events' : boothLinkLabel(links[0])}
          </strong>
          <span>
            {links
              .map(
                (link) =>
                  `${eventName(link.eventId)} (${link.role}, ${boothLinkLabel(link).toLowerCase()})`,
              )
              .join(' · ')}
          </span>
          {!readOnly && shared && !sharedEditing && (
            <>
              <p>
                Editing this plan affects every event listed here. Work on an
                independent copy to leave the original unchanged.
              </p>
              <div className="button-row">
                <button className="btn" type="button" onClick={beginSharedEdit}>
                  Edit linked plan
                </button>
                <button
                  className={button}
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    onAction('copy-event', draft || undefined, eventId)
                  }
                >
                  Save as copy for this event
                </button>
              </div>
            </>
          )}
        </aside>
      )}
      {conflict && (
        <aside className="booth-notice">
          <strong>The saved plan changed elsewhere.</strong>
          <p>
            Your changes are in a private recovery draft. Copy the draft to
            preserve your work, or discard it and reopen the saved plan.
          </p>
        </aside>
      )}
      {draft && (
        <div className="button-row">
          <button
            className={button}
            type="button"
            disabled={pending}
            onClick={copyForEvent}
          >
            Save recovery draft as a copy
          </button>
          <button
            className={button}
            type="button"
            disabled={pending}
            onClick={() => setTool('discard')}
          >
            Discard recovery draft…
          </button>
        </div>
      )}
      {tool === 'discard' && (
        <div className="booth-notice">
          <span>
            Discard your private draft? The published plan is unchanged.
          </span>
          <div className="button-row">
            <button
              type="button"
              className={button}
              onClick={() => void discard()}
            >
              Confirm discard
            </button>
            <button
              type="button"
              className={button}
              onClick={() => setTool('select')}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      <div className="booth-toolbar" aria-label="Canvas tools">
        <button
          type="button"
          className={button}
          aria-pressed={tool === 'select'}
          aria-label="Select or move items"
          onClick={() => setTool('select')}
        >
          <MousePointer2 size={16} />
        </button>
        <button
          type="button"
          className={button}
          aria-pressed={tool === 'pan'}
          aria-label="Pan canvas"
          onClick={() => setTool('pan')}
        >
          <Hand size={16} />
        </button>
        <button
          type="button"
          className={button}
          disabled={!editable}
          aria-pressed={tool === 'measure'}
          onClick={() => setTool(tool === 'measure' ? 'select' : 'measure')}
        >
          <Ruler size={16} /> Measure
        </button>
        <button
          type="button"
          className={button}
          aria-label="Undo"
          disabled={!editable || !history.past.length}
          onClick={() => undo()}
        >
          <Undo2 size={16} />
        </button>
        <button
          type="button"
          className={button}
          aria-label="Redo"
          disabled={!editable || !history.future.length}
          onClick={() => undo(true)}
        >
          <Redo2 size={16} />
        </button>
        <label className="booth-zoom">
          Zoom{' '}
          <select
            value={Math.round(zoom * 100)}
            onChange={(event) => setZoom(Number(event.target.value) / 100)}
          >
            {[
              ...new Set([
                50,
                75,
                100,
                125,
                150,
                200,
                300,
                400,
                800,
                Math.round(zoom * 100),
              ]),
            ]
              .sort((first, second) => first - second)
              .map((percent) => (
                <option key={percent} value={percent}>
                  {percent}%
                </option>
              ))}
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={snap}
            onChange={(event) => setSnap(event.target.checked)}
          />{' '}
          Snap to grid
        </label>
        <label>
          <input
            type="checkbox"
            checked={snapAngle}
            onChange={(event) => setSnapAngle(event.target.checked)}
          />{' '}
          Snap 15°
        </label>
      </div>
      <div className="booth-editor-main">
        <BoothCanvas
          layout={layout}
          selected={selected}
          editable={editable}
          snap={snap}
          snapAngle={snapAngle}
          zoom={zoom}
          setZoom={setZoom}
          pan={tool === 'pan'}
          measuring={tool === 'measure' && editable}
          select={select}
          onGesture={setGesturing}
          commit={apply}
          onKeyDown={keyboard}
          finishMeasure={(points) => {
            apply({
              ...layout,
              aisle: points.map((point) => ({
                x: clampPosition(point.x),
                y: clampPosition(point.y),
              })) as typeof points,
            })
            setTool('select')
          }}
        />
        <aside className="booth-inspector">
          <h3>Add to layout</h3>
          <div className="booth-add">
            <Field label="Item preset">
              <select
                value={preset}
                onChange={(event) => setPreset(event.target.value)}
              >
                <optgroup label="Standard presets">
                  {boothPresets.map((item) => (
                    <option key={item.type} value={item.type}>
                      {item.label}
                    </option>
                  ))}
                </optgroup>
                {!!library.length && (
                  <optgroup label="My library">
                    {library.map((entry) => (
                      <option key={entry.id} value={`library:${entry.id}`}>
                        {entry.preset.label}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </Field>
            <button
              type="button"
              className="btn"
              disabled={!editable}
              onClick={add}
            >
              <Plus size={16} /> Add item
            </button>
          </div>
          <h3>
            Objects <small>{layout.items.length}</small>
          </h3>
          <div
            className="booth-object-list"
            role="group"
            aria-label="Plan objects"
            onKeyDown={keyboard}
          >
            {!layout.items.length && (
              <p className="form-hint">
                Add a preset or create a custom object to get started.
              </p>
            )}
            {layout.items.map((item, index) => (
              <button
                key={item.id}
                className={button}
                type="button"
                aria-pressed={selected.includes(item.id)}
                onClick={(event) =>
                  select(
                    item.id,
                    event.shiftKey || event.metaKey || event.ctrlKey,
                  )
                }
              >
                <span>
                  {index + 1}. {item.label}
                </span>
                {item.locked && <small>Locked</small>}
              </button>
            ))}
          </div>
          <button
            type="button"
            className={button}
            aria-pressed={showTools}
            onClick={() => setShowTools(!showTools)}
          >
            Multi-select
          </button>
          {showTools && (
            <div
              className="booth-object-list"
              role="group"
              aria-label="Select multiple objects"
              onKeyDown={keyboard}
            >
              {layout.items.map((item) => (
                <label key={item.id}>
                  <input
                    type="checkbox"
                    checked={selected.includes(item.id)}
                    onChange={() => select(item.id, true)}
                  />{' '}
                  {item.label}
                </label>
              ))}
            </div>
          )}
          {!!selectedItems.length && (
            <>
              <h3>
                {selectedItems.length === 1
                  ? 'Selected object'
                  : `${selectedItems.length} selected`}
              </h3>
              <div className="booth-command-grid">
                <button
                  type="button"
                  className={button}
                  disabled={!editable}
                  onClick={() =>
                    patchItems(
                      (item) => ({ ...item, locked: movable.length > 0 }),
                      true,
                    )
                  }
                >
                  {movable.length ? 'Lock' : 'Unlock'}
                </button>
                <button
                  type="button"
                  className={button}
                  disabled={!editable}
                  onClick={() => paste(selectedItems)}
                >
                  <Copy size={14} /> Duplicate
                </button>
                <button
                  type="button"
                  className={button}
                  onClick={() => void copySelection()}
                >
                  Copy
                </button>
                <button
                  type="button"
                  className={button}
                  disabled={!editable || !movable.length}
                  onClick={remove}
                >
                  <Trash2 size={14} /> Delete
                </button>
                <button
                  type="button"
                  className={button}
                  disabled={!editable || !movable.length}
                  onClick={() => order(true)}
                >
                  <ArrowUp size={14} /> Forward
                </button>
                <button
                  type="button"
                  className={button}
                  disabled={!editable || !movable.length}
                  onClick={() => order(false)}
                >
                  <ArrowDown size={14} /> Backward
                </button>
                <button
                  type="button"
                  className={button}
                  disabled={!editable || movable.length < 2 || selectedGroup}
                  onClick={() => {
                    const group = crypto.randomUUID()
                    patchItems((item) => ({ ...item, group }))
                  }}
                >
                  Group
                </button>
                <button
                  type="button"
                  className={button}
                  disabled={!editable || !movable.some((item) => item.group)}
                  onClick={() =>
                    patchItems((item) => ({ ...item, group: null }))
                  }
                >
                  Ungroup
                </button>
                <button
                  type="button"
                  className={button}
                  disabled={!editable || movable.length < 2}
                  onClick={() => align('left')}
                >
                  Align left
                </button>
                <button
                  type="button"
                  className={button}
                  disabled={!editable || movable.length < 2}
                  onClick={() => align('top')}
                >
                  Align top
                </button>
                <button
                  type="button"
                  className={button}
                  disabled={!editable || movable.length < 3}
                  onClick={() => align('x', true)}
                >
                  Space across
                </button>
                <button
                  type="button"
                  className={button}
                  disabled={!editable || movable.length < 3}
                  onClick={() => align('y', true)}
                >
                  Space down
                </button>
              </div>
            </>
          )}
          <button
            type="button"
            className={button}
            disabled={!editable}
            onClick={() => void pasteSelection()}
          >
            Paste items
          </button>
          {current && (
            <fieldset
              className="booth-fields"
              disabled={!editable || current.locked}
            >
              <Field label="Item label">
                <input
                  value={current.label}
                  maxLength={120}
                  onChange={(event) =>
                    patchItems((item) => ({
                      ...item,
                      label: event.target.value,
                    }))
                  }
                />
              </Field>
              <Field label="Shape">
                <select
                  value={current.shape}
                  onChange={(event) =>
                    patchItems((item) => ({
                      ...item,
                      shape: event.target.value as BoothItem['shape'],
                    }))
                  }
                >
                  <option value="rectangle">Rectangle</option>
                  <option value="circle">Circle / oval</option>
                  <option value="rounded">Rounded rectangle</option>
                </select>
              </Field>
              <NumberField
                label={`Width (${layout.unit})`}
                value={current.width / unit}
                min={0.25 / unit}
                max={6000 / unit}
                commit={(width) =>
                  patchItems((item) => ({
                    ...item,
                    width: Math.max(0.25, roundBooth(width * unit)),
                  }))
                }
              />
              <NumberField
                label={`Depth (${layout.unit})`}
                value={current.depth / unit}
                min={0.25 / unit}
                max={6000 / unit}
                commit={(depth) =>
                  patchItems((item) => ({
                    ...item,
                    depth: Math.max(0.25, roundBooth(depth * unit)),
                  }))
                }
              />
              <NumberField
                label={`Center X (${layout.unit})`}
                value={current.x / unit}
                min={-12000 / unit}
                max={12000 / unit}
                commit={(x) =>
                  patchItems((item) => ({
                    ...item,
                    x: clampPosition(roundBooth(x * unit)),
                  }))
                }
              />
              <NumberField
                label={`Center Y (${layout.unit})`}
                value={current.y / unit}
                min={-12000 / unit}
                max={12000 / unit}
                commit={(y) =>
                  patchItems((item) => ({
                    ...item,
                    y: clampPosition(roundBooth(y * unit)),
                  }))
                }
              />
              <NumberField
                label="Rotation (degrees)"
                value={current.rotation}
                commit={(rotation) =>
                  patchItems((item) => ({
                    ...item,
                    rotation: boothAngle(rotation),
                  }))
                }
              />
              <Field label="Fill color">
                <input
                  type="color"
                  value={current.color}
                  onChange={(event) =>
                    patchItems((item) => ({
                      ...item,
                      color: event.target.value,
                    }))
                  }
                />
              </Field>
              <div className="button-row booth-span">
                <button
                  type="button"
                  className={button}
                  onClick={() => rotate(45)}
                >
                  <RotateCw size={14} /> +45°
                </button>
                <button
                  type="button"
                  className={button}
                  onClick={() => rotate(90)}
                >
                  +90°
                </button>
                <button
                  type="button"
                  className={button}
                  onClick={() =>
                    patchItems((item) => ({
                      ...item,
                      rotation: boothAngle(Math.ceil(item.rotation / 15) * 15),
                    }))
                  }
                >
                  Snap up to 15° step
                </button>
              </div>
              <div className="booth-span">
                <Field label="Product, category or supply">
                  <select
                    value={
                      current.reference
                        ? `${current.reference.kind}:${current.reference.id}`
                        : ''
                    }
                    onChange={(event) => {
                      const [kind, ...id] = event.target.value.split(':')
                      patchItems((item) => ({
                        ...item,
                        reference: kind
                          ? {
                              kind: kind as NonNullable<
                                BoothItem['reference']
                              >['kind'],
                              id: id.join(':'),
                            }
                          : null,
                      }))
                    }}
                  >
                    <option value="">No attachment</option>
                    {current.reference &&
                      !catalogNames.has(
                        `${current.reference.kind}:${current.reference.id}`,
                      ) && (
                        <option
                          value={`${current.reference.kind}:${current.reference.id}`}
                        >
                          Unavailable catalog record
                        </option>
                      )}
                    {catalog.map(({ value, label }) => (
                      <option value={value} key={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <NumberField
                label="Planned quantity"
                min={0}
                max={100000}
                step={1}
                value={current.count}
                commit={(count) => patchItems((item) => ({ ...item, count }))}
              />
              <div className="booth-span">
                <Field label="Setup notes">
                  <textarea
                    value={current.notes}
                    maxLength={1500}
                    onChange={(event) =>
                      patchItems((item) => ({
                        ...item,
                        notes: event.target.value,
                      }))
                    }
                  />
                </Field>
              </div>
              <button
                type="button"
                className={`${button} booth-span`}
                onClick={savePreset}
              >
                Save to my item library
              </button>
            </fieldset>
          )}
        </aside>
      </div>
      <p className="form-hint">
        Keyboard: select in Objects; Shift-click or use Multi-select. Arrow keys
        nudge (Shift: larger steps), R rotates (Shift+R reverses), Delete
        removes unlocked items. On touch, pinch to zoom or twist two fingers
        over a selection to rotate.
      </p>
      <details className="booth-details" ref={detailsRef}>
        <summary>Plan details &amp; booth sides</summary>
        <fieldset className="booth-fields" disabled={!editable}>
          <Field label="Plan name">
            <input
              ref={nameRef}
              value={layout.name}
              maxLength={120}
              onChange={(event) =>
                apply({ ...layout, name: event.target.value })
              }
            />
          </Field>
          <Field label="Measurement units">
            <select
              value={layout.unit}
              onChange={(event) =>
                apply({
                  ...layout,
                  unit: event.target.value as BoothDocument['unit'],
                })
              }
            >
              <option value="ft">Feet</option>
              <option value="in">Inches</option>
              <option value="cm">Centimeters</option>
              <option value="m">Meters</option>
            </select>
          </Field>
          <NumberField
            label={`Booth width (${layout.unit})`}
            value={layout.width / unit}
            min={0.25 / unit}
            max={6000 / unit}
            commit={(width) =>
              apply({
                ...layout,
                width: Math.max(0.25, roundBooth(width * unit)),
              })
            }
          />
          <NumberField
            label={`Booth depth (${layout.unit})`}
            value={layout.depth / unit}
            min={0.25 / unit}
            max={6000 / unit}
            commit={(depth) =>
              apply({
                ...layout,
                depth: Math.max(0.25, roundBooth(depth * unit)),
              })
            }
          />
          {boothSides.map((side) => (
            <Field
              key={side}
              label={`${side[0].toUpperCase()}${side.slice(1)} side label`}
            >
              <input
                value={layout.sides[side]}
                maxLength={40}
                onChange={(event) =>
                  apply({
                    ...layout,
                    sides: { ...layout.sides, [side]: event.target.value },
                  })
                }
              />
            </Field>
          ))}
          <div className="booth-span">
            <Field label="Plan notes">
              <textarea
                value={layout.notes}
                maxLength={3000}
                onChange={(event) =>
                  apply({ ...layout, notes: event.target.value })
                }
              />
            </Field>
          </div>
          {layout.aisle && (
            <button
              className={button}
              type="button"
              onClick={() => apply({ ...layout, aisle: null })}
            >
              Remove aisle measurement
            </button>
          )}
        </fieldset>
      </details>
      <div className="button-row booth-actions">
        {editable && (
          <button
            type="button"
            className={button}
            onClick={() => {
              if (detailsRef.current) detailsRef.current.open = true
              nameRef.current?.focus()
            }}
          >
            Rename plan
          </button>
        )}
        <button
          className={button}
          type="button"
          aria-expanded={showExport}
          onClick={() => setShowExport(!showExport)}
        >
          Export &amp; print
        </button>
        {detail.editable && (
          <>
            <button
              className={button}
              type="button"
              disabled={pending || detail.plan.archived}
              onClick={() => onAction('link', undefined, eventId)}
            >
              Link to event
            </button>
            <button
              className={button}
              type="button"
              disabled={pending}
              onClick={() => onAction('copy-event', undefined, eventId)}
            >
              Copy to event
            </button>
            <button
              className={button}
              type="button"
              disabled={pending}
              onClick={() => onAction('copy')}
            >
              Duplicate plan
            </button>
            <button
              className={button}
              type="button"
              disabled={pending || detail.plan.archived}
              onClick={() => onAction('archive')}
            >
              Archive…
            </button>
            {eventId && links.some((link) => link.eventId === eventId) && (
              <button
                type="button"
                className={button}
                disabled={pending}
                onClick={() => onAction('unlink', undefined, eventId)}
              >
                Unlink from event…
              </button>
            )}
          </>
        )}
      </div>
      {showExport && (
        <div className="booth-notice">
          <h3>Scale &amp; paper</h3>
          <p>
            Print the PDF at Actual size (100%). The PNG embeds print
            resolution; enable that setting in your image software.
          </p>
          <div className="booth-fields">
            <Field label="Paper">
              <select
                value={options.paper}
                onChange={(event) =>
                  setOptions({
                    ...options,
                    paper: event.target.value as BoothExportOptions['paper'],
                  })
                }
              >
                <option value="letter">US Letter</option>
                <option value="a4">A4</option>
              </select>
            </Field>
            <Field label="Orientation">
              <select
                value={String(options.portrait)}
                onChange={(event) =>
                  setOptions({
                    ...options,
                    portrait: event.target.value === 'true',
                  })
                }
              >
                <option value="false">Landscape</option>
                <option value="true">Portrait</option>
              </select>
            </Field>
            <NumberField
              label={`Scale denominator (0 = auto: ${scaleLabel})`}
              value={options.scale ?? 0}
              min={0}
              max={10000}
              step={1}
              commit={(scale) =>
                setOptions({ ...options, scale: scale || null })
              }
            />
            <label>
              <input
                type="checkbox"
                checked={options.scaleLabel}
                onChange={(event) =>
                  setOptions({ ...options, scaleLabel: event.target.checked })
                }
              />{' '}
              Show scale label
            </label>
            <label>
              <input
                type="checkbox"
                checked={options.checklist}
                onChange={(event) =>
                  setOptions({ ...options, checklist: event.target.checked })
                }
              />{' '}
              Include item list
            </label>
          </div>
          <div className="button-row">
            {(['png', 'pdf', 'print', 'csv'] as const).map((type) => (
              <button
                className={button}
                type="button"
                key={type}
                onClick={() => void runExport(type)}
              >
                {type === 'print'
                  ? 'Open print PDF'
                  : type === 'csv'
                    ? 'Checklist CSV'
                    : `Download ${type.toUpperCase()}`}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
