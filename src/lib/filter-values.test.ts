import { describe, expect, it } from 'vitest'

import {
  matchesFilter,
  parseFilterValues,
  serializeFilterValues,
} from '@/lib/filter-values'

describe('filter values', () => {
  it('accepts single values from legacy deep links', () => {
    expect(parseFilterValues('client-1')).toEqual(['client-1'])
  })

  it('splits comma-separated values, trimming and dropping duplicates', () => {
    expect(parseFilterValues(' client-1, client-2 ,client-1, ')).toEqual([
      'client-1',
      'client-2',
    ])
  })

  it('treats a missing parameter as an empty (all) selection', () => {
    expect(parseFilterValues(null)).toEqual([])
    expect(parseFilterValues(undefined)).toEqual([])
    expect(parseFilterValues('')).toEqual([])
  })

  it('serialises values back into a query-string parameter', () => {
    expect(serializeFilterValues(['client-1', 'client-2'])).toBe('client-1,client-2')
    expect(serializeFilterValues([])).toBeNull()
  })

  it('matches everything when no values are selected', () => {
    expect(matchesFilter([], 'anything')).toBe(true)
    expect(matchesFilter([], null)).toBe(true)
  })

  it('matches only the selected values otherwise', () => {
    expect(matchesFilter(['a', 'b'], 'b')).toBe(true)
    expect(matchesFilter(['a', 'b'], 'c')).toBe(false)
    expect(matchesFilter(['a'], null)).toBe(false)
  })
})
