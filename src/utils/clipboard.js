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

/**
 * Copy the current selection as an image (for pasting into external apps like Canva).
 * Uses html2canvas to render the selection to a PNG image.
 */
export async function copySelectionAsImage() {
  const selection = window.getSelection()
  if (!selection || selection.rangeCount === 0) return false

  try {
    // Get the selected range
    const range = selection.getRangeAt(0)

    // Create a temporary container to hold the selected content
    const container = document.createElement('div')
    container.style.position = 'absolute'
    container.style.left = '-9999px'
    container.style.top = '0'
    container.style.maxWidth = '700px' // Fixed width to preserve line breaks
    container.style.height = 'auto'
    container.style.padding = '20px'
    container.style.backgroundColor = '#ffffff'
    container.style.fontFamily = 'Times New Roman, serif'
    container.style.fontSize = '16px'
    container.style.lineHeight = '1.5'
    container.style.wordWrap = 'break-word'
    container.style.whiteSpace = 'pre-wrap'
    container.style.overflow = 'hidden'

    // Clone the selected content
    const clonedContent = range.cloneContents()

    // Remove mathquill-floating-toolbar elements from cloned content
    const toolbars = clonedContent.querySelectorAll('.mathquill-floating-toolbar')
    toolbars.forEach(toolbar => toolbar.remove())

    container.appendChild(clonedContent)

    // Add to document temporarily
    document.body.appendChild(container)

    // Import html2canvas dynamically
    const html2canvas = (await import('html2canvas')).default

    // Render to canvas
    const canvas = await html2canvas(container, {
      backgroundColor: '#ffffff',
      scale: 2, // Higher scale for better quality
      useCORS: true,
      logging: false,
    })

    // Convert to blob
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png', 1.0))

    // Focus document before writing to clipboard to avoid "Document is not focused" error
    document.body.focus()

    // Write to clipboard using Clipboard API
    if (navigator.clipboard && navigator.clipboard.write) {
      const clipboardItem = new ClipboardItem({
        'image/png': blob
      })
      await navigator.clipboard.write([clipboardItem])
    }

    // Cleanup
    document.body.removeChild(container)

    return true
  } catch (err) {
    console.error('Failed to copy selection as image:', err)
    return false
  }
}
