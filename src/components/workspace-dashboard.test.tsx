import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { WorkspaceDashboard } from './workspace-dashboard'
import { demoData } from '@/lib/demo'

it('leaves Quick Add to the top bar and keeps shortcuts in the sidebar', async () => {
  const user = userEvent.setup()
  const go = vi.fn()
  const open = vi.fn()
  render(<WorkspaceDashboard workspace={demoData()} open={open} go={go} canWrite />)
  expect(screen.queryByRole('button', { name: 'Quick Add' })).not.toBeInTheDocument()
  expect(screen.queryByRole('navigation', { name: 'Dashboard quick actions' })).not.toBeInTheDocument()
  const today = within(screen.getByRole('region', { name: 'Today' }))
  expect(today.getAllByRole('button')).toHaveLength(4)
  await user.click(today.getByRole('button', { name: /Low stock/ }))
  expect(go).toHaveBeenCalledWith('Pantry', 'Low stock')
  await user.click(today.getByRole('button', { name: /Allergen review/ }))
  expect(open).toHaveBeenCalledWith('allergen-review')
})

it('shows one combined open-week card and preserves read-only access', async () => {
  const go = vi.fn()
  const workspace = demoData()
  for (const key of Object.keys(workspace)) if (key !== 'settings') workspace[key] = []
  render(<WorkspaceDashboard workspace={workspace} open={vi.fn()} go={go} />)
  expect(screen.queryByRole('button', { name: 'Quick Add' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Record a sale' })).not.toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'This week is open' })).toBeVisible()
  expect(screen.queryByRole('heading', { name: 'Recent sales' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'View events' })).toBeVisible()
  expect(screen.getByText('No upcoming run is planned.')).toBeVisible()
})

it('offers Plan a run and the two week actions to editors when nothing is scheduled', async () => {
  const user = userEvent.setup()
  const open = vi.fn()
  const workspace = demoData()
  for (const key of Object.keys(workspace)) if (key !== 'settings') workspace[key] = []
  render(<WorkspaceDashboard workspace={workspace} open={open} go={vi.fn()} canWrite onNewEvent={vi.fn()} />)
  const makeNext = within(screen.getByRole('region', { name: 'Make next' }))
  await user.click(makeNext.getByRole('button', { name: 'Plan a run' }))
  expect(open).toHaveBeenCalledWith('batch')
  const week = within(screen.getByRole('region', { name: 'This week is open' }))
  expect(week.getAllByRole('button').map((button) => button.textContent?.trim())).toEqual(['Add an event', 'Record a sale'])
})

it('shows the next planned run and groups attention items with counts', () => {
  const workspace = demoData()
  workspace.batches = [
    { id: 'later', name: 'Sourdough loaves', status: 'planned', date: '2026-12-20' },
    { id: 'soon', name: 'Cinnamon rolls', status: 'planned', date: '2026-12-07' },
    { id: 'past', name: 'Old run', status: 'planned', date: '2026-12-01' },
  ]
  workspace.ingredients = [...workspace.ingredients, { id: 'x1', name: 'Rye', needsCostSetup: true }, { id: 'x2', name: 'Spelt', needsCostSetup: true }]
  render(<WorkspaceDashboard workspace={workspace} today="2026-12-05" open={vi.fn()} go={vi.fn()} />)
  expect(within(screen.getByRole('region', { name: 'Make next' })).getByText('Cinnamon rolls')).toBeVisible()
  const attention = within(screen.getByRole('region', { name: 'Needs attention' }))
  expect(attention.getByText(/ingredients? needs? cost setup/)).toBeVisible()
  expect(attention.getAllByRole('button')).toHaveLength(1)
})

it('uses saved records and excludes sales and events outside the window', () => {
  const workspace = demoData()
  workspace.sales = [{ id: 'current', name: 'Market sale', date: '2026-12-03', amount: 12.5 }, { id: 'old', name: 'Previous sale', date: '2026-11-30', amount: 100 }]
  workspace.events = [{ id: 'pickup', name: 'Sunday pickup', status: 'Scheduled', startDate: '2026-12-06' }, { id: 'later', name: 'Later market', status: 'Scheduled', startDate: '2026-12-12' }]
  render(<WorkspaceDashboard workspace={workspace} today="2026-12-05" open={vi.fn()} go={vi.fn()} />)
  expect(screen.queryByRole('heading', { name: 'This week is open' })).not.toBeInTheDocument()
  expect(screen.getByText('Market sale')).toBeVisible()
  expect(screen.getByText('Sunday pickup')).toBeVisible()
  expect(screen.queryByText('Previous sale')).not.toBeInTheDocument()
  expect(screen.queryByText('Later market')).not.toBeInTheDocument()
})

it('labels how many low-stock items are shown and links to the full list', async () => {
  const user = userEvent.setup()
  const go = vi.fn()
  const workspace = demoData()
  workspace.ingredients = Array.from({ length: 6 }, (_, index) => ({ id: `low${index}`, name: `Low item ${index}`, quantity: 0, threshold: 2, unit: 'g' }))
  workspace.packaging = []
  render(<WorkspaceDashboard workspace={workspace} open={vi.fn()} go={go} />)
  const low = within(screen.getByRole('region', { name: 'Low stock' }))
  expect(low.getByText('Showing 4 of 6')).toBeVisible()
  expect(low.getAllByRole('listitem')).toHaveLength(4)
  await user.click(low.getByRole('button', { name: /Review stock/ }))
  expect(go).toHaveBeenCalledWith('Pantry', 'Low stock')
})


it('keeps past sales visible without closing the upcoming week', () => {
  const workspace = demoData()
  for (const key of Object.keys(workspace)) if (key !== 'settings') workspace[key] = []
  workspace.sales = [{ id: 'past', name: 'Past sale', date: '2026-12-04', amount: 12.5 }]
  render(<WorkspaceDashboard workspace={workspace} today="2026-12-05" open={vi.fn()} go={vi.fn()} />)
  expect(screen.getByRole('heading', { name: 'This week is open' })).toBeVisible()
  expect(screen.getByText('Past sale')).toBeVisible()
})
