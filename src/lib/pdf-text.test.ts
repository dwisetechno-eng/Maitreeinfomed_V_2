import { describe, expect, it } from 'vitest'

import { sanitizeWinAnsiText } from '@/lib/pdf-text'

describe('sanitizeWinAnsiText', () => {
  it('replaces the non-breaking hyphen with a plain hyphen', () => {
    expect(sanitizeWinAnsiText('Anti\u2011inflammatory')).toBe('Anti-inflammatory')
  })

  it('normalises dashes, quotes and ellipses', () => {
    expect(sanitizeWinAnsiText('\u201cQuote\u201d \u2013 it\u2019s\u2026 fine')).toBe(
      '"Quote" - it\'s... fine'
    )
  })

  it('keeps Latin-1 characters that WinAnsi can encode', () => {
    expect(sanitizeWinAnsiText('M\u00fcller & S\u00f8n \u2014 caf\u00e9')).toBe(
      'M\u00fcller & S\u00f8n - caf\u00e9'
    )
  })

  it('composes decomposed accents', () => {
    expect(sanitizeWinAnsiText('cafe\u0301')).toBe('caf\u00e9')
  })

  it('flattens whitespace and drops invisible characters', () => {
    expect(sanitizeWinAnsiText('Line\u00a0one\nLine two\u200b')).toBe('Line one Line two')
  })

  it('replaces characters outside the WinAnsi code page', () => {
    expect(sanitizeWinAnsiText('\u4e2d\u6587 \u20b9 500')).toBe('?? Rs. 500')
  })

  it('handles null and undefined', () => {
    expect(sanitizeWinAnsiText(null)).toBe('')
    expect(sanitizeWinAnsiText(undefined)).toBe('')
  })
})
