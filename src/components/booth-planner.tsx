import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Archive, Grid2X2, Link2, Plus } from 'lucide-react'
import {
  BoothEditor,
  type BoothDetail,
  type BoothLibraryEntry,
} from './booth-editor'
import { BoothThumbnail } from './booth-canvas'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from './ui/dialog'
import { FormErrorNotice } from './form-error-notice'
import {
  boothLinkLabel,
  boothSize,
  type BoothDraft,
  type BoothLink,
  type BoothPlan,
  type BoothPreset,
} from '../lib/booth-layout'
import { boothRequest } from '../lib/booth-session'
import type { Workspace } from '../lib/domain'
import type { ProductCategory } from '../lib/product-categories'
import './booth-planner.css'

type BoothIndex = {
  plans: BoothPlan[]
  links: BoothLink[]
  drafts: string[]
  library: BoothLibraryEntry[]
  editable: boolean
  limit: number | null
}
type Choice = {
  kind: 'create' | 'copy' | 'copy-event' | 'link' | 'archive' | 'unlink'
  plan: string
  event: string
  draft?: BoothDraft
  requestId: string
}
const button = 'btn secondary'
const message = (error: unknown) =>
  error instanceof Error ? error.message : 'Floor plans could not be loaded.'

export function BoothPlanner({
  state,
  eventId,
}: {
  state: Workspace
  eventId?: string
}) {
  const scope = state.settings[0]?.labelEditorScope as string | undefined
  return scope ? (
    <BoothWorkspace
      key={`${scope}:${eventId || 'all'}`}
      scope={scope}
      state={state}
      eventId={eventId}
    />
  ) : (
    <p className="form-hint">Connect to your oven to open floor plans.</p>
  )
}

function BoothWorkspace({
  scope,
  state,
  eventId,
}: {
  scope: string
  state: Workspace
  eventId?: string
}) {
  const [index, setIndex] = useState<BoothIndex | null>(null)
  const [detail, setDetail] = useState<BoothDetail | null>(null)
  const [editorSession, setEditorSession] = useState(0)
  const [choice, setChoice] = useState<Choice | null>(null)
  const [search, setSearch] = useState(''),
    [pickerSearch, setPickerSearch] = useState('')
  const [role, setRole] = useState<'primary' | 'alternate'>('primary')
  const [archived, setArchived] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const sequence = useRef(0)
  const events = state.events || []
  const eventName = (id: string) =>
    events.find((event) => event.id === id)?.name || 'Unavailable event'
  const catalog = useMemo(
    () =>
      [
        ...state.products.map((record) => ({
          value: `product:${record.id}`,
          label: `Product · ${record.name}`,
        })),
        ...(
          (state.settings[0]?.productCategories || []) as ProductCategory[]
        ).map((record) => ({
          value: `category:${record.id}`,
          label: `Category · ${record.name}`,
        })),
        ...state.ingredients.map((record) => ({
          value: `inventory:${record.id}`,
          label: `${record.usedAs === 'packaging' ? 'Packaging' : 'Supply / inventory'} · ${record.name}`,
        })),
      ].sort((left, right) => left.label.localeCompare(right.label)),
    [state.products, state.ingredients, state.settings],
  )
  const load = useCallback(() => {
    const current = ++sequence.current
    return boothRequest<BoothIndex>(scope)
      .then((loaded) => {
        if (sequence.current === current) setIndex(loaded)
      })
      .catch((reason: unknown) => {
        if (sequence.current === current) setError(message(reason))
      })
  }, [scope])
  useEffect(() => {
    void load()
  }, [load])
  const active = index?.plans.filter((plan) => !plan.archived).length || 0
  const maxed = index?.limit != null && active >= index.limit
  function choose(
    kind: Choice['kind'],
    plan = '',
    event = '',
    draft?: BoothDraft,
  ) {
    setError('')
    setPickerSearch('')
    setRole(
      index?.links.some(
        (link) =>
          link.eventId === event &&
          link.role === 'primary' &&
          link.planId !== plan,
      )
        ? 'alternate'
        : 'primary',
    )
    setChoice({ kind, plan, event, draft, requestId: crypto.randomUUID() })
  }
  async function open(id: string) {
    setBusy(true)
    setError('')
    try {
      setDetail(await boothRequest<BoothDetail>(scope, id))
      setEditorSession((previous) => previous + 1)
    } catch (reason) {
      setError(message(reason))
    } finally {
      setBusy(false)
    }
  }
  async function run() {
    if (!choice || busy) return
    setBusy(true)
    setError('')
    try {
      const { kind, plan, event, requestId, draft } = choice
      const target = event ? { eventId: event, role } : undefined
      const command =
        kind === 'create'
          ? { action: 'create', id: requestId, target }
          : kind === 'copy' || kind === 'copy-event'
            ? {
                action: 'copy',
                id: requestId,
                source: plan,
                target,
                draftToken: draft?.token,
              }
            : kind === 'archive'
              ? { action: kind, id: plan }
              : kind === 'unlink'
                ? { action: kind, id: plan, eventId: event }
                : { action: 'link', id: plan, target }
      const result = await boothRequest<{ id: string }>(
        scope,
        undefined,
        command,
      )
      setChoice(null)
      void load()
      if (
        kind === 'archive' ||
        kind === 'unlink' ||
        (eventId && target && target.eventId !== eventId)
      )
        setDetail(null)
      else await open(result.id)
    } catch (reason) {
      setError(message(reason))
    } finally {
      setBusy(false)
    }
  }
  async function saveLibrary(preset: BoothPreset) {
    await boothRequest(scope, undefined, {
      action: 'library',
      id: crypto.randomUUID(),
      preset,
    })
    await load()
  }
  const eventLinks =
    index?.links.filter((link) => link.eventId === eventId) || []
  const visible = (index?.plans || []).filter(
    (plan) =>
      (eventId
        ? eventLinks.some((link) => link.planId === plan.id)
        : archived || !plan.archived) &&
      (plan.name.toLowerCase().includes(search.toLowerCase()) ||
        plan.notes.toLowerCase().includes(search.toLowerCase())),
  )
  const needsPlan =
    choice &&
    ['link', 'copy-event'].includes(choice.kind) &&
    !!eventId &&
    !detail
  const needsEvent =
    choice &&
    ['link', 'copy-event'].includes(choice.kind) &&
    (!eventId || !!detail)
  const hasTarget =
    choice &&
    !!choice.event &&
    ['create', 'link', 'copy-event'].includes(choice.kind)
  const dialogTitle =
    choice &&
    {
      create: eventId
        ? 'Create a plan for this event'
        : 'Create an independent plan',
      copy: 'Duplicate floor plan',
      'copy-event': 'Copy plan to an event',
      link: 'Link a shared plan',
      archive: 'Archive floor plan',
      unlink: 'Unlink floor plan',
    }[choice.kind]
  const dialogDescription =
    choice &&
    {
      create:
        'Start with a blank 10 × 10 ft plan. Change dimensions and units in the editor.',
      copy: 'Creates an independent plan with its own objects and history.',
      'copy-event':
        'Creates a snapshot that can be edited without changing the original, and vice versa.',
      link: 'The event references this plan; future edits to it are visible to every event that uses it.',
      archive:
        'The plan and all event links are preserved. Archived plans are read-only and do not count toward the active limit.',
      unlink:
        'Removes only this relationship. The event, plan, and other event links are preserved.',
    }[choice.kind]
  return (
    <div className="booth-planner">
      {!choice && <FormErrorNotice message={error} />}
      {detail && index ? (
        <BoothEditor
          key={editorSession}
          scope={scope}
          detail={detail}
          library={index.library}
          catalog={catalog}
          eventId={eventId}
          eventName={eventName}
          onClose={() => {
            setDetail(null)
            void load()
          }}
          onSaved={load}
          onLibrary={saveLibrary}
          onAction={(kind, draft, event) =>
            choose(kind, detail.plan.id, event, draft)
          }
        />
      ) : (
        <>
          <header className="booth-library-heading">
            <div>
              <p className="booth-eyebrow">
                <Grid2X2 size={15} /> MARKET SETUP
              </p>
              <h2>{eventId ? 'Event floor plans' : 'Booth Layouts'}</h2>
              <p>
                Draw a booth to scale, try different setups, and bring the right
                plan to market.
              </p>
            </div>
            {index?.editable && (
              <div className="button-row">
                <button
                  className="btn"
                  type="button"
                  disabled={maxed || busy}
                  onClick={() => choose('create', '', eventId)}
                >
                  <Plus size={17} />{' '}
                  {eventId
                    ? 'Create new plan for this event'
                    : 'New floor plan'}
                </button>
                {eventId && (
                  <>
                    <button
                      type="button"
                      className={button}
                      onClick={() => choose('link', '', eventId)}
                    >
                      Link existing plan
                    </button>
                    <button
                      type="button"
                      className={button}
                      disabled={maxed}
                      onClick={() => choose('copy-event', '', eventId)}
                    >
                      Copy plan to this event
                    </button>
                  </>
                )}
              </div>
            )}
          </header>
          {index?.limit != null && (
            <p className="booth-notice">
              <strong>
                {active} of {index.limit} active plans.
              </strong>
              {maxed
                ? ' You can still open, edit and export existing plans. Archive a plan or upgrade to save more.'
                : ' Archived plans do not count toward this oven’s limit.'}
            </p>
          )}
          {!index && !error && <p role="status">Loading floor plans…</p>}
          {!index && error && (
            <button
              className={button}
              type="button"
              onClick={() => void load()}
            >
              Retry
            </button>
          )}
          {index && (
            <>
              <div className="booth-toolbar">
                <label className="booth-search">
                  Search plans{' '}
                  <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </label>
                {!eventId && (
                  <label>
                    <input
                      type="checkbox"
                      checked={archived}
                      onChange={(event) => setArchived(event.target.checked)}
                    />{' '}
                    Show archived
                  </label>
                )}
              </div>
              {!visible.length && (
                <div className="booth-empty">
                  <Grid2X2 size={26} />
                  <h3>
                    {search
                      ? 'No matching floor plans'
                      : eventId
                        ? 'No plans for this event yet'
                        : 'No floor plans yet'}
                  </h3>
                  <p>
                    {search
                      ? 'Try another name or note.'
                      : eventId
                        ? 'Create a plan, link a shared layout, or copy a plan for this market.'
                        : 'Create a standalone mockup now and attach it to an event when you’re ready.'}
                  </p>
                </div>
              )}
              <div className="booth-plan-grid">
                {visible.map((plan) => {
                  const usage = index.links.filter(
                    (link) => link.planId === plan.id,
                  )
                  const eventLink = eventLinks.find(
                    (link) => link.planId === plan.id,
                  )
                  return (
                    <article key={plan.id} className="booth-plan-card">
                      <div className="booth-preview">
                        <BoothThumbnail {...plan} />
                      </div>
                      <div className="booth-card-content">
                        <h3>{plan.name}</h3>
                        <span>
                          {boothSize(plan.width, plan.unit)} ×{' '}
                          {boothSize(plan.depth, plan.unit)}
                        </span>
                        {plan.archived && (
                          <span>
                            <Archive size={13} /> Archived
                          </span>
                        )}
                        {index.drafts.includes(plan.id) && (
                          <span>Private recovery draft available</span>
                        )}
                        <span>
                          {eventLink ? (
                            `${eventLink.role === 'primary' ? 'Primary' : 'Alternate'} · ${boothLinkLabel(eventLink)}`
                          ) : usage.length ? (
                            <>
                              <Link2 size={13} /> Used by {usage.length}{' '}
                              {usage.length === 1 ? 'event' : 'events'}
                            </>
                          ) : (
                            'Standalone mockup'
                          )}
                        </span>
                        <button
                          className={button}
                          type="button"
                          disabled={busy}
                          onClick={() => void open(plan.id)}
                          aria-label={`Open ${plan.name}`}
                        >
                          Open plan
                        </button>
                      </div>
                    </article>
                  )
                })}
              </div>
            </>
          )}
        </>
      )}
      <Dialog
        open={!!choice}
        onOpenChange={(value) => {
          if (!value && !busy) {
            setChoice(null)
            setError('')
          }
        }}
      >
        {choice && (
          <DialogContent className="app-dialog booth-action-dialog">
            <DialogTitle>{dialogTitle}</DialogTitle>
            <DialogDescription>{dialogDescription}</DialogDescription>
            {needsEvent && (
              <>
                <label className="booth-field">
                  <span>Search events</span>
                  <input
                    type="search"
                    value={pickerSearch}
                    onChange={(event) => setPickerSearch(event.target.value)}
                  />
                </label>
                <label className="booth-field">
                  <span>Event</span>
                  <select
                    value={choice.event}
                    onChange={(event) => {
                      const id = event.target.value
                      setChoice({ ...choice, event: id })
                      setRole(
                        index?.links.some(
                          (link) =>
                            link.eventId === id && link.role === 'primary',
                        )
                          ? 'alternate'
                          : 'primary',
                      )
                    }}
                  >
                    <option value="">Choose an event</option>
                    {events
                      .filter(
                        (event) =>
                          event.id === choice.event ||
                          `${event.name} ${event.startDate || ''}`
                            .toLowerCase()
                            .includes(pickerSearch.toLowerCase()),
                      )
                      .map((event) => (
                        <option key={event.id} value={event.id}>
                          {event.name}
                          {event.startDate ? ` · ${event.startDate}` : ''}
                        </option>
                      ))}
                  </select>
                </label>
              </>
            )}
            {needsPlan && (
              <>
                <label className="booth-field">
                  <span>Search floor plans</span>
                  <input
                    type="search"
                    value={pickerSearch}
                    onChange={(event) => setPickerSearch(event.target.value)}
                  />
                </label>
                <label className="booth-field">
                  <span>Floor plan</span>
                  <select
                    value={choice.plan}
                    onChange={(event) =>
                      setChoice({ ...choice, plan: event.target.value })
                    }
                  >
                    <option value="">Choose a saved plan</option>
                    {index?.plans
                      .filter(
                        (plan) =>
                          (choice.kind !== 'link' || !plan.archived) &&
                          (plan.id === choice.plan ||
                            plan.name
                              .toLowerCase()
                              .includes(pickerSearch.toLowerCase())),
                      )
                      .map((plan) => (
                        <option key={plan.id} value={plan.id}>
                          {plan.name}
                          {plan.archived ? ' (archived)' : ''}
                        </option>
                      ))}
                  </select>
                </label>
              </>
            )}
            {hasTarget && (
              <label className="booth-field">
                <span>Role for {eventName(choice.event)}</span>
                <select
                  value={role}
                  onChange={(event) =>
                    setRole(event.target.value as typeof role)
                  }
                >
                  <option value="primary">Primary plan</option>
                  <option value="alternate">Alternate plan</option>
                </select>
              </label>
            )}
            {hasTarget &&
              role === 'primary' &&
              index?.links.some(
                (link) =>
                  link.eventId === choice.event && link.role === 'primary',
              ) && (
                <p className="booth-notice">
                  The current primary plan becomes an alternate. No plan is
                  removed.
                </p>
              )}
            {maxed &&
              ['copy', 'copy-event', 'create'].includes(choice.kind) && (
                <p className="booth-notice">
                  This oven is at its active plan limit. Existing plans stay
                  available.
                </p>
              )}
            <FormErrorNotice message={error} />
            <div className="button-row">
              <button
                type="button"
                className={button}
                disabled={busy}
                onClick={() => {
                  setChoice(null)
                  setError('')
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn"
                disabled={
                  busy ||
                  !!(needsPlan && !choice.plan) ||
                  !!(needsEvent && !choice.event) ||
                  !!(
                    maxed &&
                    ['copy', 'copy-event', 'create'].includes(choice.kind)
                  )
                }
                onClick={() => void run()}
              >
                {busy
                  ? 'Working…'
                  : {
                      create: 'Create plan',
                      copy: 'Duplicate plan',
                      'copy-event': 'Copy plan',
                      link: 'Link plan',
                      archive: 'Archive plan',
                      unlink: 'Unlink from event',
                    }[choice.kind]}
              </button>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  )
}
