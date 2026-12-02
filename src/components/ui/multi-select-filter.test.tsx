import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { MultiSelectFilter } from '@/components/ui/multi-select-filter'

const options = [
  { value: 'a', label: 'Alpha' },
  { value: 'b', label: 'Beta' },
  { value: 'c', label: 'Gamma' },
]

function openDropdown() {
  fireEvent.click(screen.getByRole('button', { name: /filter by client/i }))
}

describe('MultiSelectFilter', () => {
  it('shows the all label when nothing is selected', () => {
    render(
      <MultiSelectFilter
        label="Client"
        allLabel="All clients"
        options={options}
        selected={[]}
        onChange={vi.fn()}
      />
    )

    expect(screen.getByRole('button', { name: /filter by client/i })).toHaveTextContent(
      'All clients'
    )
  })

  it('selects multiple values from the dropdown', () => {
    const onChange = vi.fn()

    render(
      <MultiSelectFilter
        label="Client"
        allLabel="All clients"
        options={options}
        selected={['a']}
        onChange={onChange}
      />
    )

    openDropdown()
    fireEvent.click(screen.getByRole('option', { name: 'Beta' }))

    expect(onChange).toHaveBeenCalledWith(['a', 'b'])
  })

  it('deselects a value while keeping the remaining options', () => {
    const onChange = vi.fn()

    render(
      <MultiSelectFilter
        label="Client"
        allLabel="All clients"
        options={options}
        selected={['a', 'b']}
        onChange={onChange}
      />
    )

    openDropdown()
    fireEvent.click(screen.getByRole('option', { name: 'Alpha' }))

    expect(onChange).toHaveBeenCalledWith(['b'])
  })

  it('treats an empty selection as all and unchecks one value from it', () => {
    const onChange = vi.fn()

    render(
      <MultiSelectFilter
        label="Client"
        allLabel="All clients"
        options={options}
        selected={[]}
        onChange={onChange}
      />
    )

    openDropdown()
    fireEvent.click(screen.getByRole('option', { name: 'Alpha' }))

    expect(onChange).toHaveBeenCalledWith(['b', 'c'])
  })

  it('clears every selected value', () => {
    const onChange = vi.fn()

    render(
      <MultiSelectFilter
        label="Client"
        allLabel="All clients"
        options={options}
        selected={['a', 'b']}
        onChange={onChange}
      />
    )

    openDropdown()
    fireEvent.click(screen.getByRole('button', { name: /clear/i }))

    expect(onChange).toHaveBeenCalledWith([])
  })

  it('filters long option lists with the search box', () => {
    const many = Array.from({ length: 10 }, (_, index) => ({
      value: `client-${index}`,
      label: `Client ${index}`,
    }))

    render(
      <MultiSelectFilter
        label="Client"
        allLabel="All clients"
        options={many}
        selected={[]}
        onChange={vi.fn()}
      />
    )

    openDropdown()
    fireEvent.change(screen.getByRole('searchbox', { name: /search client/i }), {
      target: { value: 'Client 7' },
    })

    expect(screen.getByRole('option', { name: 'Client 7' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Client 1' })).not.toBeInTheDocument()
  })
})
