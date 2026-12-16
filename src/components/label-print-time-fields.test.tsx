import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, it } from 'vitest'
import { blankLabel, newElement, type LabelDocument } from '@/lib/label-studio'
import { LabelPrintTimeFields, blankPrintTime, printTimeJobs, type PrintTimeState } from './label-print-time-fields'

const withFields = (bindings: string[]): LabelDocument => ({ ...blankLabel(), elements: bindings.map((b) => newElement('text', '', b)) })

it('renders nothing and keeps one job for labels without live print fields', () => {
  const doc = withFields(['product.name'])
  const { container } = render(<LabelPrintTimeFields doc={doc} value={blankPrintTime()} onChange={() => {}} defaultWeight="" today="2026-12-15" />)
  expect(container).toBeEmptyDOMElement()
  expect(printTimeJobs(doc, { ...blankPrintTime(), weightMode: 'list', weightList: '1\n2' }, 7)).toEqual([{ copies: 7, printValues: { packedDate: undefined, weight: undefined } }])
})

it('prints one label per listed weight with the packed date', async () => {
  const doc = withFields(['print.weight', 'print.bestBy'])
  let latest = blankPrintTime()
  function Harness() {
    const [value, setValue] = useState<PrintTimeState>(blankPrintTime)
    latest = value
    return <LabelPrintTimeFields doc={doc} value={value} onChange={setValue} defaultWeight="Net Wt. 18oz (510g)" today="2026-12-15" />
  }
  const user = userEvent.setup()
  render(<Harness />)
  expect(screen.getByLabelText('Packed date')).toHaveValue('2026-12-15')
  await user.click(screen.getByRole('radio', { name: 'Weight list' }))
  await user.type(screen.getByLabelText(/Weights, one per label/), '17.5{enter}17.5{enter}500 g')
  expect(screen.getByText('Prints 3 labels, each with its own weight.')).toBeInTheDocument()
  expect(printTimeJobs(doc, latest, 1)).toEqual([
    { copies: 2, printValues: { packedDate: undefined, weight: '17.5' } },
    { copies: 1, printValues: { packedDate: undefined, weight: '500 g' } },
  ])
  expect(screen.queryByRole('button', { name: /Read from/ })).not.toBeInTheDocument()
})
