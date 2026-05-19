import React, { useState, useEffect, useRef } from 'react'
import { NodeViewWrapper } from '@tiptap/react'
import katex from 'katex'

export default function MathQuillEquationView({ node, updateAttributes, selected, editor, getPos }) {
  const [isEditing, setIsEditing] = useState(() => {
    // If it's a newly inserted template (command) or completely empty, start editing immediately
    const initLatex = node.attrs.latex
    return !initLatex || initLatex.startsWith('__cmd__:')
  })

  const mqRef = useRef(null)
  const wrapperRef = useRef(null)
  const mathFieldRef = useRef(null)
  const [latexValue, setLatexValue] = useState(node.attrs.latex)

  // Track latex updates from external sources
  useEffect(() => {
    setLatexValue(node.attrs.latex)
  }, [node.attrs.latex])

  // Blur TipTap editor when visual equation editor is open to prevent text cursor clash
  useEffect(() => {
    if (isEditing && editor) {
      if (window.clearCanvasSelection) {
        window.clearCanvasSelection()
      }
      if (typeof getPos === 'function') {
        try {
          const pos = getPos()
          if (typeof pos === 'number') {
            editor.commands.setTextSelection(pos + 1)
          }
        } catch (e) {
          console.error(e)
        }
      }
      editor.commands.blur()
      window.getSelection()?.removeAllRanges()
    }
  }, [isEditing, editor, getPos])

  const handleConfirm = () => {
    if (!mathFieldRef.current) return
    let currentLatex = mathFieldRef.current.latex()

    if (currentLatex.startsWith('__cmd__:')) {
      currentLatex = ''
    }

    // Đổi \frac → \dfrac để KaTeX render tử/mẫu cùng cỡ chữ với text ngoài
    currentLatex = currentLatex.replace(/\\dfrac/g, '__DFRAC__')
    currentLatex = currentLatex.replace(/\\frac/g, '\\dfrac')
    currentLatex = currentLatex.replace(/__DFRAC__/g, '\\dfrac')
    // \binom → \dbinom
    currentLatex = currentLatex.replace(/\\dbinom/g, '__DBINOM__')
    currentLatex = currentLatex.replace(/\\binom/g, '\\dbinom')
    currentLatex = currentLatex.replace(/__DBINOM__/g, '\\dbinom')

    // \sum, \int, \prod → \displaystyle
    currentLatex = currentLatex.replace(
      /(?<!\\displaystyle\s*)\\(sum|int|prod)(?=[\s_{^\\]|$)/g,
      '\\displaystyle\\$1'
    )

    updateAttributes({ latex: currentLatex })
    setIsEditing(false)
  }

  const handleCancel = () => {
    setIsEditing(false)
  }

  // Set up MathQuill MathField editor (only active in edit mode)
  useEffect(() => {
    if (!window.MathQuill || !mqRef.current || !isEditing) return

    const MQ = window.MathQuill.getInterface(2)
    mqRef.current.innerHTML = '' // Prevent duplicate renderings

    // Mount Visual MathField Editor
    const mathField = MQ.MathField(mqRef.current, {
      spaceBehavesLikeTab: false,
      handlers: {
        enter: () => {
          handleConfirm()
        }
      }
    })

    mathFieldRef.current = mathField

    // Auto focus visual boxes immediately and trigger templates on creation
    setTimeout(() => {
      if (mathField) {
        mathField.focus()
        const innerTextarea = mqRef.current?.querySelector('textarea')
        if (innerTextarea) {
          innerTextarea.focus()
        }

        if (latexValue && latexValue.startsWith('__cmd__:')) {
          const cmd = latexValue.substring(8) // Extract visual command (e.g. \\frac, \\sqrt)
          mathField.cmd(cmd)
        } else {
          mathField.latex(latexValue || '')
        }
      }
    }, 100)

    // Set up focus/blur listeners to track active MathField globally for context menu actions
    const textarea = mqRef.current.querySelector('textarea')
    if (textarea) {
      const handleFocus = () => {
        window.activeMathField = mathField
        window.activeMathFieldTextarea = textarea
        if (window.lastActiveMathFieldRef) {
          window.lastActiveMathFieldRef.current = mathField
          window.lastActiveMathFieldRefTextarea = textarea
        }
      }
      textarea.addEventListener('focus', handleFocus)

      // Seed initial active state if already focused
      if (document.activeElement === textarea) {
        handleFocus()
      }

      return () => {
        textarea.removeEventListener('focus', handleFocus)
        if (window.activeMathField === mathField) {
          window.activeMathField = null
          window.activeMathFieldTextarea = null
        }
        if (window.lastActiveMathFieldRef && window.lastActiveMathFieldRef.current === mathField) {
          window.lastActiveMathFieldRef.current = null
          window.lastActiveMathFieldRefTextarea = null
        }
      }
    }
  }, [isEditing])

  // Click outside auto-confirms and saves visual equation
  useEffect(() => {
    if (!isEditing) return

    const handleClickOutside = (event) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target) &&
        !event.target.closest('.mq-root-block') &&
        !event.target.closest('.mq-editable-field')
      ) {
        handleConfirm()
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [isEditing, latexValue])

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      handleCancel()
    }
  }

  // Visual mathematical rendering using KaTeX when in Confirmed Mode
  let renderedHtml = ''
  let parseError = null
  if (!isEditing) {
    let mathLatex = node.attrs.latex || ''

    // If the saved latex represents an uncommitted command or empty, show placeholders
    if (!mathLatex.trim() || mathLatex.startsWith('__cmd__:')) {
      mathLatex = '\\text{Empty Equation}'
    }

    try {
      renderedHtml = katex.renderToString(mathLatex, {
        displayMode: false,
        throwOnError: true,
      })
    } catch (err) {
      parseError = err.message
    }
  }

  return (
    <NodeViewWrapper
      as="span"
      ref={wrapperRef}
      onKeyDown={handleKeyDown}
      className={`mathquill-inline-wrapper ${selected ? 'is-selected' : ''} ${isEditing ? 'is-editing' : 'is-confirmed'}`}
      data-latex={node.attrs.latex || ''}
    >
      {/* Premium Floating Customization Toolbar */}
      {selected && !isEditing && (
        <span className="mathquill-floating-toolbar" onClick={(e) => e.stopPropagation()}>
          <span className="toolbar-item">
            <label>Fill:</label>
            <input
              type="color"
              value={node.attrs.fill === 'transparent' ? '#ffffff' : node.attrs.fill}
              onChange={(e) => updateAttributes({ fill: e.target.value })}
            />
            {node.attrs.fill !== 'transparent' && (
              <button type="button" className="btn-clear" onClick={() => updateAttributes({ fill: 'transparent' })} title="Clear Fill">×</button>
            )}
          </span>
          <span className="toolbar-item">
            <label>Outline:</label>
            <input
              type="color"
              value={node.attrs.stroke === 'transparent' ? '#3b82f6' : node.attrs.stroke}
              onChange={(e) => updateAttributes({ stroke: e.target.value, strokeWidth: node.attrs.strokeWidth || 1 })}
            />
            {node.attrs.stroke !== 'transparent' && (
              <button type="button" className="btn-clear" onClick={() => updateAttributes({ stroke: 'transparent', strokeWidth: 0 })} title="Clear Outline">×</button>
            )}
          </span>
          {node.attrs.stroke !== 'transparent' && (
            <span className="toolbar-item">
              <select
                value={node.attrs.strokeWidth || 1}
                onChange={(e) => updateAttributes({ strokeWidth: parseInt(e.target.value) })}
              >
                <option value={1}>1px</option>
                <option value={2}>2px</option>
                <option value={3}>3px</option>
              </select>
            </span>
          )}
        </span>
      )}

      {isEditing ? (
        <span
          className="mathquill-editor-wrapper"
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => {
            e.stopPropagation()
            if (e.key === 'Escape') {
              e.preventDefault()
              handleCancel()
            }
          }}
        >
          <span
            ref={mqRef}
            className="mathquill-editable-field"
          />
          <span className="mathquill-inline-controls">
            <button
              type="button"
              onClick={handleConfirm}
              className="btn-quill-confirm"
              title="Confirm (Enter)"
            >
              ✓
            </button>
            <button
              type="button"
              onClick={handleCancel}
              className="btn-quill-cancel"
              title="Cancel (Esc)"
            >
              ×
            </button>
          </span>
        </span>
      ) : (
        <span
          onClick={(e) => {
            // Select the node on single click
            if (typeof getPos === 'function' && editor) {
              e.preventDefault()
              e.stopPropagation()
              if (window.clearCanvasSelection) {
                window.clearCanvasSelection()
              }
              editor.commands.setNodeSelection(getPos())
              editor.commands.blur()
              window.getSelection()?.removeAllRanges()
            }
          }}
          onDoubleClick={(e) => {
            e.stopPropagation()
            if (window.clearCanvasSelection) {
              window.clearCanvasSelection()
            }
            if (typeof getPos === 'function' && editor) {
              editor.commands.setTextSelection(getPos())
            }
            setIsEditing(true)
          }}
          style={{
            backgroundColor: node.attrs.fill || 'transparent',
            borderColor: (node.attrs.strokeWidth && node.attrs.strokeWidth > 0 && node.attrs.stroke !== 'transparent') ? node.attrs.stroke : 'transparent',
            borderWidth: (node.attrs.strokeWidth && node.attrs.strokeWidth > 0 && node.attrs.stroke !== 'transparent') ? `${node.attrs.strokeWidth}px` : '1px',
            borderStyle: 'solid',
          }}
          className="mathquill-katex-confirmed"
          title="Double-click to visually edit equation"
        >
          {parseError ? (
            <span className="mathquill-katex-error" title={parseError}>
              [Error: {node.attrs.latex}]
            </span>
          ) : (
            <span dangerouslySetInnerHTML={{ __html: renderedHtml }} className="katex-rendered" />
          )}
        </span>
      )}
    </NodeViewWrapper>
  )
}
