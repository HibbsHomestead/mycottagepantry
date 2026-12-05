import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { WorkspaceDashboard } from './workspace-dashboard'
import { demoData } from '@/lib/demo'

it('opens Quick Add from the keyboard and navigates to existing sections', async () => {
  const user = userEvent.setup()
  const open = vi.fn()
  const go = vi.fn()
  render(<WorkspaceDashboard workspace={demoData()} open={open} go={go} canWrite />)
  const tiles = within(screen.getByRole('navigation', { name: 'Dashboard quick actions' }))
  await user.tab()
  expect(tiles.getByRole('button', { name: 'New' })).toHaveFocus()
  await user.keyboard('{Enter}')
  expect(open).toHaveBeenCalledWith('quick')
  await user.click(tiles.getByRole('button', { name: 'Labels' }))
  expect(go).toHaveBeenCalledWith('Labels')
  expect(tiles.getAllByRole('button')).toHaveLength(11)
})

it('offers one next action per empty queue and preserves read-only access', () => {
  const workspace = demoData()
  for (const key of Object.keys(workspace)) if (key !== 'settings') workspace[key] = []
  render(<WorkspaceDashboard workspace={workspace} open={vi.fn()} go={vi.fn()} />)
  expect(screen.queryByRole('button', { name: 'New' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Record a sale' })).not.toBeInTheDocument()
  expect(screen.getAllByText(/No sales recorded this month/)[0]).toBeVisible()
  expect(screen.getByRole('button', { name: 'View events' })).toBeVisible()
})

it('uses saved records and excludes sales and events outside the window', () => {
  const workspace = demoData()
  workspace.sales = [{ id: 'current', name: 'Market sale', date: '2026-12-03', amount: 12.5 }, { id: 'old', name: 'Previous sale', date: '2026-11-30', amount: 100 }]
  workspace.events = [{ id: 'pickup', name: 'Sunday pickup', status: 'Scheduled', startDate: '2026-12-06' }, { id: 'later', name: 'Later market', status: 'Scheduled', startDate: '2026-12-12' }]
  render(<WorkspaceDashboard workspace={workspace} today="2026-12-05" open={vi.fn()} go={vi.fn()} />)
  expect(screen.getByText('Market sale')).toBeVisible()
  expect(screen.getByText('Sunday pickup')).toBeVisible()
  expect(screen.queryByText('Previous sale')).not.toBeInTheDocument()
  expect(screen.queryByText('Later market')).not.toBeInTheDocument()
})
