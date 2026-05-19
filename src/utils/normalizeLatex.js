/**
 * Strip common LaTeX delimiters ($, $$, \( \), \[ \]) from OCR or pasted strings.
 */
export function stripLatexDelimiters(latex) {
  if (!latex) return ''
  let cleaned = String(latex).trim()
  if (cleaned.startsWith('$$') && cleaned.endsWith('$$')) {
    cleaned = cleaned.substring(2, cleaned.length - 2).trim()
  } else if (cleaned.startsWith('$') && cleaned.endsWith('$')) {
    cleaned = cleaned.substring(1, cleaned.length - 1).trim()
  }
  if (cleaned.startsWith('\\(') && cleaned.endsWith('\\)')) {
    cleaned = cleaned.substring(2, cleaned.length - 2).trim()
  }
  if (cleaned.startsWith('\\[') && cleaned.endsWith('\\]')) {
    cleaned = cleaned.substring(2, cleaned.length - 2).trim()
  }
  return cleaned
}

/**
 * Normalize LaTeX for KaTeX display (dfrac, dbinom, display operators).
 */
export function normalizeLatex(latex) {
  if (!latex) return ''
  let cleaned = stripLatexDelimiters(latex)

  cleaned = cleaned.replace(/\\dfrac/g, '__DFRAC__')
  cleaned = cleaned.replace(/\\frac/g, '\\dfrac')
  cleaned = cleaned.replace(/__DFRAC__/g, '\\dfrac')

  cleaned = cleaned.replace(/\\dbinom/g, '__DBINOM__')
  cleaned = cleaned.replace(/\\binom/g, '\\dbinom')
  cleaned = cleaned.replace(/__DBINOM__/g, '\\dbinom')

  cleaned = cleaned.replace(
    /(?<!\\displaystyle\s*)\\(sum|int|prod)(?=[\s_{^\\]|$)/g,
    '\\displaystyle\\$1',
  )

  return cleaned
}
