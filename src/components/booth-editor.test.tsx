import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { BoothEditor, type BoothDetail } from './booth-editor'
import {
  boothPresets,
  emptyBooth,
  type BoothDocument,
} from '../lib/booth-layout'
import { flushBoothSaves, hasPendingBoothSave } from '../lib/booth-session'

const transport = vi.hoisted(() => vi.fn())
vi.mock('../lib/identity-session', () => ({
  withWorkspaceIdentity: (callback: () => Promise<Response>) => callback(),
}))

const detail = (): BoothDetail => {
  const document = emptyBooth()
  return {
    plan: {
      ...document,
      id: crypto.randomUUID(),
      archived: false,
      revision: 1,
      createdAt: '',
      updatedAt: '',
      thumbnail: [],
    },
    document,
    editable: true,
    links: [],
  }
}
const editor = (fixture: BoothDetail, onAction = vi.fn()) => (
  <BoothEditor
    detail={fixture}
    scope="fixture"
    library={[]}
    eventName={(id) => (id === 'market-a' ? 'Fixture A' : 'Fixture B')}
    catalog={[]}
    eventId="market-a"
    onAction={onAction}
    onClose={vi.fn()}
    onSaved={vi.fn()}
    onLibrary={vi.fn()}
  />
)

beforeEach(() => {
  vi.stubGlobal('fetch', transport)
  transport.mockReset()
})

function enterNumber(label: string, value: string) {
  const field = screen.getByRole('spinbutton', { name: label })
  fireEvent.change(field, { target: { value } })
  fireEvent.blur(field)
}

it('adds, rotates to 37°, snaps to 45°, resizes, duplicates, undoes and redoes, and reloads the autosave', async () => {
  const fixture = detail()
  let saved: BoothDocument | undefined
  transport.mockImplementation(async (_url, query) => {
    const body = JSON.parse(query.body)
    saved = body.document
    return Response.json({ revision: body.base + 1, links: [] })
  })
  const view = render(editor(fixture))
  fireEvent.click(screen.getByRole('button', { name: 'Add item' }))
  fireEvent.click(screen.getByLabelText('Snap to grid'))
  enterNumber('Rotation (degrees)', '37')
  expect(
    screen.getByRole('spinbutton', { name: 'Rotation (degrees)' }),
  ).toHaveValue(37)
  fireEvent.click(screen.getByRole('button', { name: 'Snap up to 15° step' }))
  expect(
    screen.getByRole('spinbutton', { name: 'Rotation (degrees)' }),
  ).toHaveValue(45)
  enterNumber('Width (ft)', '5')
  const objects = within(screen.getByRole('group', { name: 'Plan objects' }))
  fireEvent.click(screen.getByRole('button', { name: 'Duplicate' }))
  expect(objects.getAllByRole('button')).toHaveLength(2)
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
  expect(objects.getAllByRole('button')).toHaveLength(1)
  fireEvent.click(screen.getByRole('button', { name: 'Redo' }))
  expect(objects.getAllByRole('button')).toHaveLength(2)
  expect(hasPendingBoothSave()).toBe(true)
  await waitFor(() =>
    expect(screen.getByRole('status')).toHaveTextContent(/^Saved$/),
  )
  expect(hasPendingBoothSave()).toBe(false)
  expect(saved?.items.map(({ rotation, width }) => [rotation, width])).toEqual([
    [45, 60],
    [45, 60],
  ])
  view.unmount()
  render(editor({ ...fixture, document: saved! }))
  fireEvent.click(screen.getByRole('button', { name: '2. Rectangle table' }))
  expect(
    screen.getByRole('spinbutton', { name: 'Rotation (degrees)' }),
  ).toHaveValue(45)
  const selected = screen.getByRole('button', { name: '2. Rectangle table' })
  fireEvent.keyDown(selected, { key: 'ArrowRight' })
  fireEvent.keyDown(selected, { key: 'r' })
  fireEvent.click(screen.getByRole('button', { name: 'Retry / save now' }))
  await waitFor(() =>
    expect(screen.getByRole('status')).toHaveTextContent(/^Saved$/),
  )
  expect(saved?.items[1]).toMatchObject({ x: 64, rotation: 60 })
})

it('warns before editing a shared plan and offers a copy for the current event', async () => {
  const fixture = detail(),
    action = vi.fn()
  for (const eventId of ['market-a', 'market-b'])
    fixture.links.push({
      eventId,
      planId: fixture.plan.id,
      mode: 'shared',
      role: 'primary',
    })
  const recovered = { ...fixture.document, width: 140 }
  fixture.draft = { document: recovered, base: 1, token: crypto.randomUUID() }
  transport.mockImplementation(async () =>
    Response.json({ revision: 2, links: fixture.links }),
  )
  render(editor(fixture, action))
  expect(screen.getByText(/Fixture A .*Fixture B/)).toBeVisible()
  expect(screen.getByRole('button', { name: 'Add item' })).toBeDisabled()
  fireEvent.click(
    screen.getByRole('button', { name: 'Save as copy for this event' }),
  )
  expect(action).toHaveBeenCalledWith('copy-event', fixture.draft, 'market-a')
  fireEvent.click(screen.getByRole('button', { name: 'Edit linked plan' }))
  await waitFor(() =>
    expect(screen.getByRole('status')).toHaveTextContent(/^Saved$/),
  )
  expect(JSON.parse(transport.mock.calls[0][1].body)).toMatchObject({
    acknowledged: ['market-a', 'market-b'],
    document: recovered,
  })
  expect(screen.getByRole('button', { name: 'Add item' })).toBeEnabled()
})

it('clears the navigation guard when undo returns to the last saved plan', async () => {
  render(editor(detail()))
  fireEvent.click(screen.getByRole('button', { name: 'Add item' }))
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
  await waitFor(() =>
    expect(screen.getByRole('status')).toHaveTextContent(/^Saved$/),
  )
  expect(hasPendingBoothSave()).toBe(false)
  expect(transport).not.toHaveBeenCalled()
})

it('blocks navigation/logout flush on an unconfirmed save and retries without losing changes', async () => {
  const fixture = detail()
  transport
    .mockRejectedValueOnce(new Error('Disconnected'))
    .mockResolvedValueOnce(Response.json({ revision: 2, links: [] }))
  render(editor(fixture))
  fireEvent.change(screen.getByRole('combobox', { name: 'Item preset' }), {
    target: { value: boothPresets[1].type },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Add item' }))
  fireEvent.click(screen.getByRole('button', { name: 'Retry / save now' }))
  await waitFor(() => expect(screen.getByText('Disconnected')).toBeVisible())
  expect(hasPendingBoothSave()).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Retry / save now' }))
  await waitFor(() =>
    expect(screen.getByRole('status')).toHaveTextContent(/^Saved$/),
  )
  expect(await flushBoothSaves()).toBe(true)
  expect(
    JSON.parse(transport.mock.calls[1][1].body).document.items[0].label,
  ).toBe('Round table')
})
