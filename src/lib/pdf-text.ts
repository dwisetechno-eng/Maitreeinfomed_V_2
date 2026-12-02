/**
 * pdf-lib's standard fonts (Helvetica, Times, Courier) encode text as WinAnsi.
 * Any character outside that code page makes `drawText` throw, for example the
 * non-breaking hyphen (U+2011) that commonly arrives from Word, Excel or
 * journal metadata.
 *
 * Run every dynamic string through `sanitizeWinAnsiText` immediately before it
 * is measured or drawn by a PDF generator.
 */

const REPLACEMENTS: Record<string, string> = {
  // Hyphens and dashes
  '\u2010': '-', // hyphen
  '\u2011': '-', // non-breaking hyphen
  '\u2012': '-', // figure dash
  '\u2013': '-', // en dash
  '\u2014': '-', // em dash
  '\u2015': '-', // horizontal bar
  '\u2212': '-', // minus sign
  '\u2043': '-', // hyphen bullet
  '\u02d7': '-', // modifier letter minus sign
  // Quotes and primes
  '\u2018': "'",
  '\u2019': "'",
  '\u201a': "'",
  '\u201b': "'",
  '\u2032': "'",
  '\u2035': "'",
  '\u201c': '"',
  '\u201d': '"',
  '\u201e': '"',
  '\u201f': '"',
  '\u2033': '"',
  '\u2036': '"',
  // Symbols and spacing
  '\u2026': '...',
  '\u20b9': 'Rs.',
  '\u2190': '<-',
  '\u2192': '->',
  '\u2264': '<=',
  '\u2265': '>=',
  '\u2260': '!=',
  '\u00a0': ' ',
  '\u2002': ' ',
  '\u2003': ' ',
  '\u2004': ' ',
  '\u2005': ' ',
  '\u2006': ' ',
  '\u2007': ' ',
  '\u2008': ' ',
  '\u2009': ' ',
  '\u200a': ' ',
  '\u202f': ' ',
  '\u205f': ' ',
  '\u3000': ' ',
}

/** Characters WinAnsi encodes even though they sit outside Latin-1. */
const WIN_ANSI_EXTRAS = new Set(
  [
    '\u20ac', // €
    '\u201a', // ‚
    '\u0192', // ƒ
    '\u201e', // „
    '\u2026', // …
    '\u2020', // †
    '\u2021', // ‡
    '\u02c6', // ˆ
    '\u2030', // ‰
    '\u0160', // Š
    '\u2039', // ‹
    '\u0152', // Œ
    '\u017d', // Ž
    '\u2018', // ‘
    '\u2019', // ’
    '\u201c', // “
    '\u201d', // ”
    '\u2022', // •
    '\u2013', // –
    '\u2014', // —
    '\u02dc', // ˜
    '\u2122', // ™
    '\u0161', // š
    '\u203a', // ›
    '\u0153', // œ
    '\u017e', // ž
    '\u0178', // Ÿ
  ].map((char) => char.codePointAt(0) ?? 0)
)

/** Invisible formatting characters that should not reach the page at all. */
const DROPPED_CHARACTERS =
  /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/g

function isWinAnsiCodePoint(code: number): boolean {
  if (code >= 0x20 && code <= 0x7e) {
    return true
  }

  if (code >= 0xa0 && code <= 0xff) {
    return true
  }

  return WIN_ANSI_EXTRAS.has(code)
}

/**
 * Convert a string to something standard-font PDF text can encode:
 * normalise composed characters, flatten whitespace, replace common Unicode
 * punctuation with ASCII equivalents and swap anything still unencodable for
 * `?`. Accepts `null`/`undefined` for convenient use with optional fields.
 */
export function sanitizeWinAnsiText(value: string | null | undefined): string {
  if (!value) {
    return ''
  }

  const normalized = value
    .normalize('NFC')
    .replace(/\r\n?|\n|\t|\f|\v/g, ' ')
    .replace(DROPPED_CHARACTERS, '')

  let result = ''

  for (const char of normalized) {
    const replacement = REPLACEMENTS[char]

    if (replacement !== undefined) {
      result += replacement
      continue
    }

    const code = char.codePointAt(0) ?? 0
    result += isWinAnsiCodePoint(code) ? char : '?'
  }

  return result
}
