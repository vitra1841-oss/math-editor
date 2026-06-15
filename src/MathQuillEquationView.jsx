import { useState, useEffect, useRef, useCallback } from 'react'
import { NodeViewWrapper } from '@tiptap/react'
import katex from 'katex'
import { useEditorBridge } from './context/editorBridgeContext.js'
import { normalizeLatex } from './utils/normalizeLatex.js'

export default function MathQuillEquationView({ node, updateAttributes, selected, editor, getPos }) {
  const { clearCanvasSelection, setActiveMathField, clearActiveMathField } = useEditorBridge()

  // Track whether the last mousedown was followed by a drag, so we can
  // skip the click-handler's node-selection when the user was just
  // releasing a text-selection drag over the equation.
  const isDraggingRef = useRef(false)
  const mouseDownXRef = useRef(0)
  const mouseDownYRef = useRef(0)
  const [isEditing, setIsEditing] = useState(() => {
    const initLatex = node.attrs.latex
    return !initLatex || initLatex.startsWith('__cmd__:')
  })

  const mqRef = useRef(null)
  const wrapperRef = useRef(null)
  const mathFieldRef = useRef(null)
  const handleConfirmRef = useRef(() => { })

  const handleConfirm = useCallback(() => {
    if (!mathFieldRef.current) return
    let currentLatex = mathFieldRef.current.latex()

    if (currentLatex.startsWith('__cmd__:')) {
      currentLatex = ''
    }

    updateAttributes({ latex: normalizeLatex(currentLatex) })
    setIsEditing(false)
  }, [updateAttributes])

  useEffect(() => {
    handleConfirmRef.current = handleConfirm
  }, [handleConfirm])

  const handleCancel = () => {
    setIsEditing(false)
  }

  useEffect(() => {
    if (isEditing && editor) {
      clearCanvasSelection()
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
  }, [isEditing, editor, getPos, clearCanvasSelection])

  useEffect(() => {
    if (!window.MathQuill || !mqRef.current || !isEditing) return

    const MQ = window.MathQuill.getInterface(2)
    mqRef.current.innerHTML = ''

    const mathField = MQ.MathField(mqRef.current, {
      spaceBehavesLikeTab: false,
      handlers: {
        enter: () => {
          handleConfirmRef.current()
        },
      },
    })

    mathFieldRef.current = mathField
    const initialLatex = node.attrs.latex

    const focusTimer = setTimeout(() => {
      if (!mathField) return
      mathField.focus()
      const innerTextarea = mqRef.current?.querySelector('textarea')
      if (innerTextarea) {
        innerTextarea.focus()
      }

      if (initialLatex && initialLatex.startsWith('__cmd__:')) {
        const cmd = initialLatex.substring(8)
        mathField.cmd(cmd)
      } else {
        mathField.latex(initialLatex || '')
      }
    }, 100)

    const textarea = mqRef.current.querySelector('textarea')
    if (textarea) {
      const handleFocus = () => {
        setActiveMathField(mathField, textarea)
      }
      textarea.addEventListener('focus', handleFocus)

      if (document.activeElement === textarea) {
        handleFocus()
      }

      return () => {
        clearTimeout(focusTimer)
        textarea.removeEventListener('focus', handleFocus)
        clearActiveMathField(mathField)
      }
    }

    return () => {
      clearTimeout(focusTimer)
      clearActiveMathField(mathField)
    }
    // Intentionally omit node.attrs.latex:
    // it is only needed when entering edit mode, and including it can re-run
    // this effect during confirm/updateAttribute cycles while isEditing is still true.
  }, [isEditing, setActiveMathField, clearActiveMathField])

  useEffect(() => {
    if (!isEditing) return

    const handleClickOutside = (event) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target) &&
        !event.target.closest('.mq-root-block') &&
        !event.target.closest('.mq-editable-field')
      ) {
        handleConfirmRef.current()
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [isEditing])

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      handleCancel()
    }
  }

  let renderedHtml = ''
  let parseError = null
  if (!isEditing) {
    let mathLatex = node.attrs.latex || ''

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
      draggable={false}
      className={`mathquill-inline-wrapper ${selected ? 'is-selected' : ''} ${isEditing ? 'is-editing' : 'is-confirmed'}`}
      data-latex={node.attrs.latex || ''}
    >
      {selected && !isEditing && (
        <span className="mathquill-floating-toolbar" onMouseDown={(e) => e.stopPropagation()}>
          <span className="toolbar-item">
            <label>Fill:</label>
            <input
              type="color"
              value={node.attrs.fill === 'transparent' ? '#ffffff' : node.attrs.fill}
              onChange={(e) => updateAttributes({ fill: e.target.value })}
              onMouseDown={(e) => e.stopPropagation()}
            />
            {node.attrs.fill !== 'transparent' && (
              <button type="button" className="btn-clear" onClick={(e) => { e.stopPropagation(); updateAttributes({ fill: 'transparent' }) }} title="Clear Fill">
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                  <path d="M18 6l-12 12" />
                  <path d="M6 6l12 12" />
                </svg>
              </button>
            )}
          </span>
          <span className="toolbar-item">
            <label>Outline:</label>
            <input
              type="color"
              value={node.attrs.stroke === 'transparent' ? '#3b82f6' : node.attrs.stroke}
              onChange={(e) => updateAttributes({ stroke: e.target.value, strokeWidth: node.attrs.strokeWidth || 1 })}
              onMouseDown={(e) => e.stopPropagation()}
            />
            {node.attrs.stroke !== 'transparent' && (
              <button type="button" className="btn-clear" onClick={(e) => { e.stopPropagation(); updateAttributes({ stroke: 'transparent', strokeWidth: 0 }) }} title="Clear Outline">
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                  <path d="M18 6l-12 12" />
                  <path d="M6 6l12 12" />
                </svg>
              </button>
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
          <span ref={mqRef} className="mathquill-editable-field" />
          <span className="mathquill-inline-controls">
            <button type="button" onClick={handleConfirm} className="btn-quill-confirm" title="Confirm (Enter)">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="icon icon-tabler icons-tabler-outline icon-tabler-check">
                <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                <path d="M5 12l5 5l10 -10" />
              </svg>
            </button>
            <button type="button" onClick={handleCancel} className="btn-quill-cancel" title="Cancel (Esc)">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="icon icon-tabler icons-tabler-outline icon-tabler-x">
                <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                <path d="M18 6l-12 12" />
                <path d="M6 6l12 12" />
              </svg>
            </button>
          </span>
        </span>
      ) : (
        <span
          onMouseDown={(e) => {
            // Record the start position so we can detect drag vs plain click
            isDraggingRef.current = false
            mouseDownXRef.current = e.clientX
            mouseDownYRef.current = e.clientY
          }}
          onMouseMove={(e) => {
            // If the mouse moves more than 4px during a press it's a drag
            if (
              Math.abs(e.clientX - mouseDownXRef.current) > 4 ||
              Math.abs(e.clientY - mouseDownYRef.current) > 4
            ) {
              isDraggingRef.current = true
            }
          }}
          onClick={(e) => {
            // If the user was dragging (text-selection), don't steal focus/selection
            if (isDraggingRef.current) return
            if (typeof getPos === 'function' && editor) {
              e.preventDefault()
              e.stopPropagation()
              clearCanvasSelection()
              editor.commands.setNodeSelection(getPos())
            }
          }}
          onDoubleClick={(e) => {
            e.stopPropagation()
            clearCanvasSelection()
            if (typeof getPos === 'function' && editor) {
              editor.commands.setTextSelection(getPos())
            }
            setIsEditing(true)
          }}
          style={{
            backgroundColor: node.attrs.fill === 'transparent' ? 'transparent' : node.attrs.fill,
            borderColor:
              node.attrs.stroke !== 'transparent' && node.attrs.strokeWidth && node.attrs.strokeWidth > 0
                ? node.attrs.stroke
                : 'transparent',
            borderWidth:
              node.attrs.stroke !== 'transparent' && node.attrs.strokeWidth && node.attrs.strokeWidth > 0
                ? `${node.attrs.strokeWidth}px`
                : '0px',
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
