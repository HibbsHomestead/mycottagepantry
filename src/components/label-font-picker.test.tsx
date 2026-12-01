import { beforeEach, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FontPicker, fontPopupPosition, fontCss } from './label-font-picker'

beforeEach(() =>
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    },
  ),
)

it('favorites without applying, then applies immediately and records recents', async () => {
  const user = userEvent.setup()
  const apply = vi.fn()
  const save = vi.fn()
  render(<FontPicker value="DM Sans" onChange={apply} onPreferences={save} />)
  const trigger = screen.getByRole('button', { name: 'Font: DM Sans' })
  await user.click(trigger)
  await user.type(
    screen.getByRole('textbox', { name: 'Search fonts' }),
    'Pacifico',
  )
  await user.click(screen.getByRole('button', { name: 'Favorite Pacifico' }))
  expect(apply).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Favorites' }))
  await user.click(screen.getByRole('button', { name: 'Use Pacifico' }))
  expect(apply).toHaveBeenCalledExactlyOnceWith('Pacifico')
  expect(save).toHaveBeenLastCalledWith({
    favorites: ['Pacifico'],
    recent: ['Pacifico'],
  })
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  await user.click(trigger)
  await user.click(screen.getByRole('button', { name: 'Recent' }))
  expect(
    screen.getByRole('button', { name: 'Use Pacifico' }),
  ).toBeInTheDocument()
})

it('allows keyboard browsing without staging fonts, and Escape keeps the current choice', async () => {
  const user = userEvent.setup()
  const apply = vi.fn()
  render(<FontPicker value="DM Sans" onChange={apply} />)
  const trigger = screen.getByRole('button', { name: 'Font: DM Sans' })
  await user.click(trigger)
  await user.type(screen.getByRole('textbox', { name: 'Search fonts' }), 'Abel')
  await user.keyboard('{ArrowDown}{Escape}')
  expect(trigger).toHaveFocus()
  expect(apply).not.toHaveBeenCalled()
  await user.click(trigger)
  await user.keyboard('{ArrowDown}{Enter}')
  expect(apply).toHaveBeenCalledExactlyOnceWith('Abel')
})

it('keeps the popup inside the available viewport and away from selected text', () => {
  for (const [width, height] of [
    [1366, 768],
    [1920, 1080],
    [820, 1180],
    [390, 844],
  ]) {
    const viewport = { left: 8, top: 72, right: width - 8, bottom: height - 8 }
    const text = new DOMRect(width / 2 - 85, height / 2 - 24, 170, 48)
    for (const x of [8, width - 105])
      for (const y of [72, height - 52]) {
        const popup = fontPopupPosition(new DOMRect(x, y, 96, 40), viewport, [
          text,
        ])!
        expect(popup.left).toBeGreaterThanOrEqual(viewport.left)
        expect(popup.top).toBeGreaterThanOrEqual(viewport.top)
        expect(popup.left + popup.width).toBeLessThanOrEqual(viewport.right)
        expect(popup.top + popup.height).toBeLessThanOrEqual(viewport.bottom)
        expect(
          popup.top >= text.bottom ||
            popup.top + popup.height <= text.top ||
            popup.left >= text.right ||
            popup.left + popup.width <= text.left,
        ).toBe(true)
      }
  }
})

it('makes a single nonstandard catalog face available at the label’s regular CSS weight', () => {
  expect(fontCss(['Buda'])).toContain('font-weight:400')
})

it('announces that a non-embeddable font is not print-safe', async () => {
  const user = userEvent.setup()
  render(<FontPicker value="DM Sans" onChange={vi.fn()} />)
  await user.click(screen.getByRole('button', { name: 'Font: DM Sans' }))
  await user.type(screen.getByRole('textbox', { name: 'Search fonts' }), 'Noto Color Emoji')
  expect(screen.getByRole('button', { name: 'Use Noto Color Emoji' })).toHaveAccessibleDescription('Not print-safe')
})
