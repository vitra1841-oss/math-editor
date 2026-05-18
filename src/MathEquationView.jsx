import React, { useState, useEffect, useRef } from 'react'
import { NodeViewWrapper } from '@tiptap/react'
import katex from 'katex'

const MATH_TEMPLATES = [
  { label: 'a/b', snippet: '\\frac{□}{□}', tooltip: 'Fraction (\\frac{□}{□})' },
  { label: '√', snippet: '\\sqrt{□}', tooltip: 'Square Root (\\sqrt{□})' },
  { label: 'xʸ', snippet: '□^{□}', tooltip: 'Power (□^{□})' },
  { label: 'xᵧ', snippet: '□_{□}', tooltip: 'Subscript (□_{□})' },
  { label: '±', snippet: '\\pm', tooltip: 'Plus-Minus (\\pm)' },
  { label: '•', snippet: '\\cdot', tooltip: 'Multiplication Dot (\\cdot)' },
  { label: '∞', snippet: '\\infty', tooltip: 'Infinity (\\infty)' },
  { label: '∑', snippet: '\\sum_{□}^{□}', tooltip: 'Sum (\\sum_{□}^{□})' },
  { label: '∫', snippet: '\\int_{□}^{□}', tooltip: 'Integral (\\int_{□}^{□})' },
  { label: 'π', snippet: '\\pi', tooltip: 'Pi (\\pi)' },
  { label: 'α', snippet: '\\alpha', tooltip: 'Alpha (\\alpha)' },
  { label: 'β', snippet: '\\beta', tooltip: 'Beta (\\beta)' },
]

export default function MathEquationView({ node, updateAttributes, selected }) {
  const [isEditing, setIsEditing] = useState(false)
  const [editValue, setEditValue] = useState(node.attrs.latex)
  const [previewHtml, setPreviewHtml] = useState('')
  const [error, setError] = useState(null)
  const inputRef = useRef(null)
  const wrapperRef = useRef(null)

  useEffect(() => {
    setEditValue(node.attrs.latex)
  }, [node.attrs.latex])

  // Generate live inline KaTeX preview as user types
  useEffect(() => {
    if (!editValue.trim()) {
      setPreviewHtml('<span class="math-placeholder-preview">Empty equation</span>')
      setError(null)
      return
    }
    try {
      const html = katex.renderToString(editValue, {
        displayMode: false,
        throwOnError: true,
      })
      setPreviewHtml(html)
      setError(null)
    } catch (err) {
      setError(err.message)
    }
  }, [editValue])

  // Process the official saved LaTeX (inline typesetting)
  let savedHtml = ''
  let savedError = null
  try {
    savedHtml = katex.renderToString(node.attrs.latex || '\\text{?}', {
      displayMode: false,
      throwOnError: true,
    })
  } catch (err) {
    savedError = err.message
  }

  // Focus text input when entering edit mode
  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select()
    }
  }, [isEditing])

  const handleConfirm = () => {
    updateAttributes({ latex: editValue })
    setIsEditing(false)
  }

  const handleCancel = () => {
    setEditValue(node.attrs.latex)
    setIsEditing(false)
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      e.stopPropagation()
      handleConfirm()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      handleCancel()
    }
  }

  // Inserts LaTeX template at cursor position and highlights first placeholder '□'
  const insertSnippet = (snippet) => {
    if (!inputRef.current) return

    const input = inputRef.current
    const val = editValue
    const start = input.selectionStart
    const end = input.selectionEnd

    // Construct the new string with the snippet inserted
    const newValue = val.substring(0, start) + snippet + val.substring(end)
    
    setEditValue(newValue)

    // Run cursor positioning in the next tick to ensure React's controlled input rendering doesn't overwrite it
    setTimeout(() => {
      input.focus()
      const firstBoxOffset = snippet.indexOf('□')
      if (firstBoxOffset !== -1) {
        const selectPos = start + firstBoxOffset
        // Select the '□' character so user can overwrite it by typing immediately
        input.setSelectionRange(selectPos, selectPos + 1)
      } else {
        // Place cursor right after the snippet if no placeholder is present
        const newCursorPos = start + snippet.length
        input.setSelectionRange(newCursorPos, newCursorPos)
      }
    }, 0)
  }

  // Click outside auto-saves the current LaTeX formula
  useEffect(() => {
    if (!isEditing) return

    const handleClickOutside = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        handleConfirm()
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [isEditing, editValue])

  return (
    <NodeViewWrapper 
      as="span" 
      ref={wrapperRef}
      className={`math-inline-wrapper ${selected ? 'is-selected' : ''} ${isEditing ? 'is-editing' : ''}`}
    >
      {isEditing ? (
        <span className="math-inline-editor" onClick={(e) => e.stopPropagation()}>
          {/* Absolute Positioned Math Symbol Toolbar */}
          <span className="math-inline-toolbar">
            {MATH_TEMPLATES.map((tmpl, idx) => (
              <button
                key={idx}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault() // Prevents focus loss from text input
                  insertSnippet(tmpl.snippet)
                }}
                className="btn-template"
                title={tmpl.tooltip}
              >
                {tmpl.label}
              </button>
            ))}
          </span>

          <input
            ref={inputRef}
            type="text"
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="LaTeX formula..."
            className="math-inline-input"
          />
          
          <span className="math-inline-actions">
            <button 
              type="button" 
              onClick={handleConfirm} 
              className="btn-inline-confirm" 
              disabled={!!error}
              title="Confirm (Enter)"
            >
              ✓
            </button>
            <button 
              type="button" 
              onClick={handleCancel} 
              className="btn-inline-cancel"
              title="Cancel (Esc)"
            >
              ×
            </button>
          </span>

          {/* Floating Live Preview Bubble */}
          <span className="math-inline-preview-bubble">
            <span className="bubble-label">Live Preview</span>
            <span className="bubble-content">
              {error ? (
                <span className="bubble-error">{error.replace('KaTeX parse error:', '')}</span>
              ) : (
                <span dangerouslySetInnerHTML={{ __html: previewHtml }} className="katex-rendered" />
              )}
            </span>
          </span>
        </span>
      ) : (
        <span
          className="math-inline-render"
          onClick={() => setIsEditing(true)}
          title="Click to edit formula"
        >
          {savedError ? (
            <span className="math-inline-error" title={savedError}>
              [Error: {node.attrs.latex}]
            </span>
          ) : (
            <span dangerouslySetInnerHTML={{ __html: savedHtml }} className="katex-rendered" />
          )}
        </span>
      )}
    </NodeViewWrapper>
  )
}
