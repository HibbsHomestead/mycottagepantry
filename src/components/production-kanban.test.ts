// @vitest-environment node
import { expect, it } from 'vitest'
import { cardColumn as column, groceryText, madeText } from './production-kanban'
import type { Item } from '@/lib/domain'
const cardColumn = (run: object, line: object) => column(run as Item, line as Item)

it('places cards by saved board stage and shows every card of a completed run in Done', () => {
  expect(cardColumn({ status: 'draft' }, {})).toBe('Planned')
  expect(cardColumn({ status: 'scheduled' }, {})).toBe('Ingredients')
  expect(cardColumn({ status: 'draft' }, { boardStage: 'made' })).toBe('Made')
  expect(cardColumn({ status: 'completed' }, { boardStage: 'planned' })).toBe('Done')
})

it('copies plain-text lists', () => {
  expect(madeText([{ name: 'Loaf', quantity: 6 }, { name: 'Rolls', quantity: 12 }])).toBe('Loaf\t6\nRolls\t12')
  expect(groceryText([{ id: 'a', itemId: 'a', name: 'Flour', unit: 'g', have: 100, need: 500, buy: 400, kind: 'ingredient', tracked: true }])).toBe('Flour: have 100, need 500, buy 400 g')
})
