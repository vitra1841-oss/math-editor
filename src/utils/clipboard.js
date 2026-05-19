/**
 * Copy the current text selection using the Clipboard API.
 */
export async function copySelection() {
  const selection = window.getSelection()
  if (!selection || selection.rangeCount === 0) return false

  const text = selection.toString()
  if (!text) return false

  await navigator.clipboard.writeText(text)
  return true
}

/**
 * Copy all text from a textarea/input element.
 */
export async function copyFromTextarea(element) {
  if (!element) return false
  const value = element.value ?? ''
  await navigator.clipboard.writeText(value)
  return true
}

/**
 * Cut from a textarea: copy then clear.
 */
export async function cutFromTextarea(element) {
  if (!element) return false
  const value = element.value ?? ''
  await navigator.clipboard.writeText(value)
  element.value = ''
  element.dispatchEvent(new Event('input', { bubbles: true }))
  return true
}

/**
 * Read plain text from the clipboard (safe for editor paste).
 */
export async function readPlainTextFromClipboard() {
  return navigator.clipboard.readText()
}
