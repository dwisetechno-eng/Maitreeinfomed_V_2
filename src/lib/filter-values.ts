/**
 * Parse a query-string filter into a list of values.
 *
 * Dashboard deep links historically pass a single value (`?client=<id>`), while
 * multi-select filters can pass several (`?client=<id>,<id>`). Both shapes are
 * accepted, and blank/duplicate values are dropped.
 */
export function parseFilterValues(raw: string | null | undefined): string[] {
  if (!raw) {
    return []
  }

  const seen = new Set<string>()
  const values: string[] = []

  for (const part of raw.split(',')) {
    const value = part.trim()

    if (value && !seen.has(value)) {
      seen.add(value)
      values.push(value)
    }
  }

  return values
}

/** Serialise selected values for a query-string filter param. */
export function serializeFilterValues(values: string[]): string | null {
  const unique = [...new Set(values.map((value) => value.trim()).filter(Boolean))]

  return unique.length === 0 ? null : unique.join(',')
}

/** True when a row should be kept for a multi-select filter (empty = all). */
export function matchesFilter(values: string[], value: string | null | undefined): boolean {
  return values.length === 0 || values.includes(value ?? '')
}
