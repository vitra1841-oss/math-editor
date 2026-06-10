import React, { useRef, useEffect, useState } from 'react'
import katex from 'katex'

export function TextBoxShape({
  textBox,
  isSelected,
  onMouseDown,
  onContextMenu,
  onResizeHandleMouseDown,
  onUpdateContent,
  onUpdateStyle,
}) {
  const contentRef = useRef(null)
  const containerRef = useRef(null)
  const colorTimeoutRef = useRef(null)
  const [isEditing, setIsEditing] = useState(false)
  const [showToolbar, setShowToolbar] = useState(false)
  const [isFontSizeDropdownOpen, setIsFontSizeDropdownOpen] = useState(false)
  const [fontSizeInputValue, setFontSizeInputValue] = useState(null)
  const [editingMathSpan, setEditingMathSpan] = useState(null)

  const { x, y, w, h, content, fontFamily, fontSize, color, bold, italic, underline } = textBox

  const currentFontFamilyRef = useRef(fontFamily || 'Times New Roman')
  const currentFontSizeRef = useRef(fontSize || 16)
  const [currentFontFamily, setCurrentFontFamily] = useState(fontFamily || 'Times New Roman')
  const [currentFontSize, setCurrentFontSize] = useState(fontSize || 16)

  // Initialize local state from props only on mount
  useEffect(() => {
    if (fontFamily) {
      currentFontFamilyRef.current = fontFamily
      setCurrentFontFamily(fontFamily)
    }
    if (fontSize) {
      currentFontSizeRef.current = fontSize
      setCurrentFontSize(fontSize)
    }
  }, []) // Empty dependency array - only run on mount

  useEffect(() => {
    if (!isEditing && contentRef.current) {
      // If content is placeholder, unwrap it from div style if wrapped
      let displayContent = content || ''
      if (displayContent.includes('Type here...')) {
        // Extract plain text if wrapped in div
        const tempDiv = document.createElement('div')
        tempDiv.innerHTML = displayContent
        if (tempDiv.textContent === 'Type here...') {
          displayContent = 'Type here...'
        }
      }
      contentRef.current.innerHTML = displayContent
      // Apply styles from props to element
      if (fontFamily) contentRef.current.style.fontFamily = fontFamily
      if (fontSize) contentRef.current.style.fontSize = `${fontSize}px`
      if (color) contentRef.current.style.color = color
    }
  }, [content, isEditing, fontFamily, fontSize, color])

  useEffect(() => {
    if (isEditing && contentRef.current) {
      contentRef.current.focus()
    }
  }, [isEditing])

  useEffect(() => {
    if (!isEditing) return
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        handleBlur()
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [isEditing])

  // Close font size dropdown when clicking outside
  useEffect(() => {
    const handleGlobalClick = () => {
      setIsFontSizeDropdownOpen(false)
    }
    window.addEventListener('click', handleGlobalClick)
    return () => window.removeEventListener('click', handleGlobalClick)
  }, [])

  const handleMouseDown = (e) => {
    if (isEditing) {
      // In editing mode, don't trigger drag - let text selection work
      e.stopPropagation()
      return
    }
    // In selected mode, trigger drag
    onMouseDown(e)
  }

  const handleDoubleClick = (e) => {
    e.stopPropagation()
    setIsEditing(true)
    setShowToolbar(true)
    // Clear placeholder if content is 'Type here...'
    if (contentRef.current && contentRef.current.innerHTML === 'Type here...') {
      contentRef.current.innerHTML = ''
    }
  }

  const handleBlur = (e) => {
    if (!isEditing) return
    // Check if focus is moving to an element inside the container
    if (e && containerRef.current && containerRef.current.contains(e.relatedTarget)) {
      return
    }
    setIsEditing(false)
    setShowToolbar(false)
    if (contentRef.current) {
      // Save content with inline styles
      let content = contentRef.current.innerHTML
      const fontFamily = contentRef.current.style.fontFamily || 'Times New Roman'
      const fontSize = contentRef.current.style.fontSize || '16px'
      const color = contentRef.current.style.color || '#000000'

      // Convert rgb to hex if needed
      const hexColor = color.startsWith('#') ? color : rgbToHex(color)

      // If content is empty, restore placeholder
      if (!content || content.trim() === '' || content === '<br>') {
        content = 'Type here...'
      }

      // Wrap content with styles if needed (but not for placeholder)
      let finalContent = content
      if (content !== 'Type here...' && (fontFamily !== 'Times New Roman' || fontSize !== '16px' || hexColor !== '#000000')) {
        finalContent = `<div style="font-family: ${fontFamily}; font-size: ${fontSize}; color: ${hexColor}">${content}</div>`
      }

      onUpdateContent(textBox.id, finalContent)
      // Also update style properties
      onUpdateStyle(textBox.id, 'fontFamily', fontFamily)
      onUpdateStyle(textBox.id, 'fontSize', parseInt(fontSize))
      onUpdateStyle(textBox.id, 'color', hexColor)
    }
  }

  // Helper function to convert rgb to hex
  const rgbToHex = (rgb) => {
    if (rgb.startsWith('#')) return rgb
    const match = rgb.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/)
    if (match) {
      const r = parseInt(match[1]).toString(16).padStart(2, '0')
      const g = parseInt(match[2]).toString(16).padStart(2, '0')
      const b = parseInt(match[3]).toString(16).padStart(2, '0')
      return `#${r}${g}${b}`
    }
    return '#000000'
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      setIsEditing(false)
      setShowToolbar(false)
      // Restore content on escape
      if (contentRef.current) {
        contentRef.current.innerHTML = content || ''
      }
    }
  }


  // Handle paste to support MathQuill from canvas
  const handlePaste = async (e) => {
    try {
      const clipboardItems = await navigator.clipboard.read()
      for (const item of clipboardItems) {
        if (item.types.includes('text/html')) {
          const blob = await item.getType('text/html')
          const htmlText = await blob.text()
          
          // Parse HTML to find MathQuill equation
          const parser = new DOMParser()
          const doc = parser.parseFromString(htmlText, 'text/html')
          const mathSpan = doc.querySelector('[data-type="mathquill-equation"]')
          
          if (mathSpan) {
            e.preventDefault()
            const latex = mathSpan.getAttribute('latex') || ''
            
            const selection = window.getSelection()
            if (selection.rangeCount > 0 && contentRef.current) {
              const range = selection.getRangeAt(0)
              const span = document.createElement('span')
              span.className = 'inline-mathquill'
              span.setAttribute('data-latex', latex)
              span.setAttribute('contenteditable', 'false')
              span.style.cssText = 'display: inline-block; padding: 2px 6px; background: #f3f4f6; border: 1px solid #d1d5db; border-radius: 3px; margin: 0 2px;'
              
              try {
                const html = katex.renderToString(latex || '\\text{Empty}', {
                  displayMode: false,
                  throwOnError: false,
                })
                span.innerHTML = html
              } catch (err) {
                span.innerHTML = `<span class="math-error">[Error]</span>`
              }
              
              range.deleteContents()
              range.insertNode(span)
              
              range.setStartAfter(span)
              range.setEndAfter(span)
              selection.removeAllRanges()
              selection.addRange(range)
            }
            return
          }
        }
      }
    } catch (err) {
      console.error('Paste error:', err)
    }
  }

  // Handle double-click on MathQuill spans to edit inline
  const handleContentDoubleClick = (e) => {
    const target = e.target.closest('.inline-mathquill')
    if (target) {
      e.stopPropagation()
      setEditingMathSpan(target)
    }
  }

  // Confirm MathQuill edit
  const handleMathConfirm = () => {
    if (!editingMathSpan || !contentRef.current) return
    const mqEl = editingMathSpan.querySelector('.mq-editable-field')
    if (mqEl && mqEl.mathField) {
      const latex = mqEl.mathField.latex()
      editingMathSpan.setAttribute('data-latex', latex)
      
      // Render with KaTeX
      try {
        const html = katex.renderToString(latex || '\\text{Empty}', {
          displayMode: false,
          throwOnError: false,
        })
        editingMathSpan.innerHTML = html
      } catch (err) {
        editingMathSpan.innerHTML = `<span class="math-error">[Error]</span>`
      }
      
      // Update content
      onUpdateContent(contentRef.current.innerHTML)
    }
    setEditingMathSpan(null)
  }

  // Cancel MathQuill edit
  const handleMathCancel = () => {
    if (!editingMathSpan || !contentRef.current) return
    const latex = editingMathSpan.getAttribute('data-latex') || ''
    
    // Render with KaTeX
    try {
      const html = katex.renderToString(latex || '\\text{Empty}', {
        displayMode: false,
        throwOnError: false,
      })
      editingMathSpan.innerHTML = html
    } catch (err) {
      editingMathSpan.innerHTML = `<span class="math-error">[Error]</span>`
    }
    
    setEditingMathSpan(null)
  }

  // Handle click outside to confirm
  useEffect(() => {
    if (!editingMathSpan) return

    const handleClickOutside = (event) => {
      if (
        editingMathSpan &&
        !editingMathSpan.contains(event.target) &&
        !event.target.closest('.mq-root-block') &&
        !event.target.closest('.mq-editable-field')
      ) {
        handleMathConfirm()
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [editingMathSpan])

  // Initialize MathQuill editor when editing
  useEffect(() => {
    if (!editingMathSpan || !window.MathQuill) return

    const latex = editingMathSpan.getAttribute('data-latex') || ''
    editingMathSpan.innerHTML = ''
    editingMathSpan.style.cssText = '' // Clear inline styles when editing

    const editorWrapper = document.createElement('span')
    editorWrapper.className = 'mathquill-editor-wrapper'
    editorWrapper.style.cssText = 'display: inline-block; vertical-align: middle;'

    const mqEl = document.createElement('span')
    mqEl.className = 'mq-editable-field'
    mqEl.style.cssText = 'min-height: 30px; padding: 4px; border: 1px solid #d1d5db; border-radius: 4px; display: inline-block;'

    const controls = document.createElement('span')
    controls.className = 'mathquill-inline-controls'
    controls.style.cssText = 'display: inline-flex; gap: 4px; margin-left: 6px; vertical-align: middle;'

    const confirmBtn = document.createElement('button')
    confirmBtn.type = 'button'
  confirmBtn.textContent = '✓'
    confirmBtn.className = 'btn-quill-confirm'
    confirmBtn.style.cssText = 'padding: 2px 6px; font-size: 12px; cursor: pointer; background: #2563eb; color: white; border: none; border-radius: 3px;'
    confirmBtn.onclick = (e) => { e.stopPropagation(); handleMathConfirm() }

    const cancelBtn = document.createElement('button')
    cancelBtn.type = 'button'
    cancelBtn.textContent = '×'
    cancelBtn.className = 'btn-quill-cancel'
    cancelBtn.style.cssText = 'padding: 2px 6px; font-size: 12px; cursor: pointer; background: #ef4444; color: white; border: none; border-radius: 3px;'
    cancelBtn.onclick = (e) => { e.stopPropagation(); handleMathCancel() }

    controls.appendChild(confirmBtn)
    controls.appendChild(cancelBtn)
    editorWrapper.appendChild(mqEl)
    editorWrapper.appendChild(controls)
    editingMathSpan.appendChild(editorWrapper)

    const MQ = window.MathQuill.getInterface(2)
    const mathField = MQ.MathField(mqEl, {
      spaceBehavesLikeTab: false,
      handlers: {
        enter: () => {
          handleMathConfirm()
        },
        escape: () => {
          handleMathCancel()
        },
      },
    })

    mqEl.mathField = mathField

    const focusTimer = setTimeout(() => {
      if (!mathField) return
      mathField.focus()
      mathField.latex(latex)
      const innerTextarea = mqEl?.querySelector('textarea')
      if (innerTextarea) {
        innerTextarea.focus()
      }
    }, 100)

    return () => {
      clearTimeout(focusTimer)
    }
  }, [editingMathSpan])

  // Render all MathQuill spans when not editing
  useEffect(() => {
    if (!isEditing && contentRef.current) {
      const mathSpans = contentRef.current.querySelectorAll('.inline-mathquill')
      mathSpans.forEach(span => {
        if (span === editingMathSpan) return // Skip if editing
        const latex = span.getAttribute('data-latex')
        if (latex !== null) {
          try {
            const html = katex.renderToString(latex || '\\text{Empty}', {
              displayMode: false,
              throwOnError: false,
            })
            span.innerHTML = html
            // Apply idle state styles (transparent background, no border) - giống MathQuill bên ngoài
            span.style.cssText = 'display: inline-block; padding: 2px 6px; background: transparent; border: none; margin: 0 2px;'
          } catch (err) {
            span.innerHTML = `<span class="math-error">[Error]</span>`
          }
        }
      })
    }
  }, [isEditing, editingMathSpan])

  const handleStyleChange = (style, value) => {
    if (textBox[style] === value) return
    if (isEditing && contentRef.current) {
      const selection = window.getSelection()
      const hasSelection = selection.rangeCount > 0 && selection.toString().trim().length > 0

      // Apply styles via execCommand when in editing mode
      if (style === 'bold') {
        document.execCommand('bold', false, null)
      } else if (style === 'italic') {
        document.execCommand('italic', false, null)
      } else if (style === 'underline') {
        document.execCommand('underline', false, null)
      } else if (style === 'fontFamily') {
        // Apply font-family directly to content element
        contentRef.current.style.fontFamily = value
        if (textBox.fontFamily !== value) {
          onUpdateStyle(textBox.id, 'fontFamily', value)
        }
        currentFontFamilyRef.current = value
        setCurrentFontFamily(value)
      } else if (style === 'fontSize') {
        // Apply font-size directly to content element
        contentRef.current.style.fontSize = `${value}px`
        // Also update font-size for all MathQuill spans to match
        const mathSpans = contentRef.current.querySelectorAll('.inline-mathquill .katex')
        mathSpans.forEach(span => {
          span.style.fontSize = `${value}px`
        })
        if (textBox.fontSize !== value) {
          onUpdateStyle(textBox.id, 'fontSize', value)
        }
        currentFontSizeRef.current = value
        setCurrentFontSize(value)
      } else if (style === 'align') {
        if (value === 'left') document.execCommand('justifyLeft', false, null)
        else if (value === 'center') document.execCommand('justifyCenter', false, null)
        else if (value === 'right') document.execCommand('justifyRight', false, null)
      } else if (style === 'color') {
        if (hasSelection) {
          document.execCommand('styleWithCSS', false, true)
          document.execCommand('foreColor', false, value)
        } else {
          contentRef.current.style.color = value
        }
        if (textBox.color !== value) {
          onUpdateStyle(textBox.id, 'color', value)
        }
      }
    }
  }

  return (
    <div
      ref={containerRef}
      className="text-box-shape"
      style={{
        position: 'absolute',
        left: `${x}px`,
        top: `${y}px`,
        width: `${w}px`,
        height: `${h}px`,
        backgroundColor: 'transparent',
        border: isEditing ? '2px dashed #2563eb' : (isSelected ? '2px solid #2563eb' : 'none'),
        padding: '0',
        cursor: isEditing ? 'text' : 'move',
        zIndex: isSelected ? 500 : 400,
        fontFamily: fontFamily || 'Times New Roman',
        fontSize: `${fontSize || 16}px`,
        color: color || '#000000',
        overflow: 'visible',
        boxSizing: 'border-box',
        userSelect: isEditing ? 'text' : 'none',
      }}
      onMouseDown={handleMouseDown}
      onContextMenu={onContextMenu}
      onDoubleClick={handleDoubleClick}
    >
      {/* Inner wrapper to prevent text overflow */}
      <div
        style={{
          overflow: 'hidden',
          width: '100%',
          height: '100%',
          padding: '8px',
        }}
      >
        {/* Content editable area */}
        <div
          ref={contentRef}
          contentEditable={isEditing}
          suppressContentEditableWarning
          style={{
            outline: 'none',
            width: '100%',
            height: '100%',
            fontWeight: bold ? 'bold' : 'normal',
            fontStyle: italic ? 'italic' : 'normal',
            textDecoration: underline ? 'underline' : 'none',
            whiteSpace: 'pre-wrap',
            wordWrap: 'break-word',
          }}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          onDoubleClick={handleContentDoubleClick}
          onMouseDown={(e) => {
            if (isEditing) {
              e.stopPropagation()
            }
          }}
        />
      </div>

      {/* Floating toolbar when selected and editing */}
      {showToolbar && isEditing && (
        <div
          className="text-box-toolbar"
          style={{
            position: 'absolute',
            top: '-40px',
            left: '0',
            backgroundColor: '#ffffff',
            border: '1px solid #d1d5db',
            borderRadius: '6px',
            padding: '5px 10px',
            boxShadow: '0 4px 14px rgba(0,0,0,0.12)',
            display: 'flex',
            gap: '4px',
            zIndex: 1000,
          }}
          onMouseDown={(e) => { e.stopPropagation(); e.preventDefault() }}
        >
          {/* Font family */}
          <select
            value={currentFontFamily}
            onChange={(e) => {
              const value = e.target.value
              handleStyleChange('fontFamily', value)
            }}
            onMouseDown={(e) => e.stopPropagation()}
            style={{
              backgroundColor: '#ffffff',
              color: '#374151',
              border: '1px solid #d1d5db',
              borderRadius: '4px',
              padding: '4px 8px',
              fontSize: '12px',
              cursor: 'pointer',
            }}
          >
            <option value="Times New Roman">Times New Roman</option>
            <option value="Arial">Arial</option>
            <option value="Calibri">Calibri</option>
            <option value="Cambria">Cambria</option>
            <option value="Georgia">Georgia</option>
            <option value="Verdana">Verdana</option>
          </select>

          {/* Font size - input + dropdown like RibbonToolbar */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', position: 'relative' }} onClick={(e) => e.stopPropagation()}>
            <input
              type="text"
              value={fontSizeInputValue !== null ? fontSizeInputValue : currentFontSize}
              onFocus={() => setIsFontSizeDropdownOpen(true)}
              onClick={() => setIsFontSizeDropdownOpen(true)}
              onChange={(e) => setFontSizeInputValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  let val = parseInt(fontSizeInputValue)
                  if (!isNaN(val)) {
                    val = Math.max(1, Math.min(96, val))
                    handleStyleChange('fontSize', val)
                    setFontSizeInputValue(null)
                  }
                  setIsFontSizeDropdownOpen(false)
                }
              }}
              onBlur={() => {
                setTimeout(() => setIsFontSizeDropdownOpen(false), 150)
              }}
              onMouseDown={(e) => e.stopPropagation()}
              style={{
                width: '52px',
                height: '28px',
                textAlign: 'center',
                boxSizing: 'border-box',
                fontSize: '12px',
                padding: '0 4px',
                backgroundColor: '#ffffff',
                color: '#374151',
                border: '1px solid #d1d5db',
                borderRadius: '4px',
                cursor: 'pointer',
              }}
            />
            {isFontSizeDropdownOpen && (
              <div style={{
                position: 'absolute',
                top: '32px',
                left: 0,
                width: '52px',
                background: '#fff',
                border: '1px solid #d1d5db',
                borderRadius: '4px',
                boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                zIndex: 1000,
                maxHeight: '200px',
                overflowY: 'auto'
              }} onClick={(e) => e.stopPropagation()}>
                {[8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 72].map(size => (
                  <button
                    key={size}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault()
                      handleStyleChange('fontSize', size)
                      setFontSizeInputValue(null)
                      setIsFontSizeDropdownOpen(false)
                    }}
                    style={{
                      display: 'block',
                      width: '100%',
                      padding: '6px 0',
                      border: 'none',
                      background: 'transparent',
                      textAlign: 'center',
                      cursor: 'pointer',
                      fontSize: '12px'
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = '#f3f4f6'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                  >
                    {size}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div style={{ width: '1px', backgroundColor: '#4b5563' }} />

          {/* Bold */}
          <button
            type="button"
            onClick={() => handleStyleChange('bold', !bold)}
            onMouseDown={(e) => e.preventDefault()}
            style={{
              backgroundColor: bold ? '#e5e7eb' : '#ffffff',
              color: '#374151',
              border: '1px solid #d1d5db',
              borderRadius: '4px',
              padding: '4px 8px',
              fontSize: '12px',
              fontWeight: 'bold',
              cursor: 'pointer',
            }}
          >
            B
          </button>

          {/* Italic */}
          <button
            type="button"
            onClick={() => handleStyleChange('italic', !italic)}
            onMouseDown={(e) => e.preventDefault()}
            style={{
              backgroundColor: italic ? '#e5e7eb' : '#ffffff',
              color: '#374151',
              border: '1px solid #d1d5db',
              borderRadius: '4px',
              padding: '4px 8px',
              fontSize: '12px',
              fontStyle: 'italic',
              cursor: 'pointer',
            }}
          >
            I
          </button>

          {/* Underline */}
          <button
            type="button"
            onClick={() => handleStyleChange('underline', !underline)}
            onMouseDown={(e) => e.preventDefault()}
            style={{
              backgroundColor: underline ? '#e5e7eb' : '#ffffff',
              color: '#374151',
              border: '1px solid #d1d5db',
              borderRadius: '4px',
              padding: '4px 8px',
              fontSize: '12px',
              textDecoration: 'underline',
              cursor: 'pointer',
            }}
          >
            U
          </button>

          <div style={{ width: '1px', backgroundColor: '#4b5563' }} />
          {/* Alignment buttons with SVG icons like RibbonToolbar */}
          <button
            type="button"
            onClick={() => handleStyleChange('align', 'left')}
            onMouseDown={(e) => e.preventDefault()}
            style={{
              backgroundColor: '#ffffff',
              color: '#374151',
              border: '1px solid #d1d5db',
              borderRadius: '4px',
              padding: '4px 8px',
              fontSize: '12px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
            title="Align Left"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ width: '16px', height: '16px' }}>
              <line x1="17" y1="10" x2="3" y2="10"></line>
              <line x1="21" y1="6" x2="3" y2="6"></line>
              <line x1="21" y1="14" x2="3" y2="14"></line>
              <line x1="17" y1="18" x2="3" y2="18"></line>
            </svg>
          </button>
          <button
            type="button"
            onClick={() => handleStyleChange('align', 'center')}
            onMouseDown={(e) => e.preventDefault()}
            style={{
              backgroundColor: '#ffffff',
              color: '#374151',
              border: '1px solid #d1d5db',
              borderRadius: '4px',
              padding: '4px 8px',
              fontSize: '12px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
            title="Align Center"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ width: '16px', height: '16px' }}>
              <line x1="18" y1="10" x2="6" y2="10"></line>
              <line x1="21" y1="6" x2="3" y2="6"></line>
              <line x1="21" y1="14" x2="3" y2="14"></line>
              <line x1="18" y1="18" x2="6" y2="18"></line>
            </svg>
          </button>
          <button
            type="button"
            onClick={() => handleStyleChange('align', 'right')}
            onMouseDown={(e) => e.preventDefault()}
            style={{
              backgroundColor: '#ffffff',
              color: '#374151',
              border: '1px solid #d1d5db',
              borderRadius: '4px',
              padding: '4px 8px',
              fontSize: '12px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
            title="Align Right"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ width: '16px', height: '16px' }}>
              <line x1="21" y1="10" x2="7" y2="10"></line>
              <line x1="21" y1="6" x2="3" y2="6"></line>
              <line x1="21" y1="14" x2="3" y2="14"></line>
              <line x1="21" y1="18" x2="7" y2="18"></line>
            </svg>
          </button>

          <div style={{ width: '1px', backgroundColor: '#4b5563' }} />

          {/* Color picker */}
          <input
            type="color"
            value={color || '#000000'}
            onChange={(e) => {
              const value = e.target.value

              // clear lần trước nếu user đang kéo liên tục
              clearTimeout(colorTimeoutRef.current)

              // delay update
              colorTimeoutRef.current = setTimeout(() => {
                handleStyleChange('color', value)
              }, 30) // 20–50ms là mượt nhất
            }}
            onMouseDown={(e) => e.preventDefault()}
            style={{
              width: '24px',
              height: '24px',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              padding: 0,
            }}
          />
        </div>
      )}

      {/* Resize handles when selected (not editing) */}
      {isSelected && !isEditing && ['nw', 'ne', 'sw', 'se'].map(handle => (
        <div
          key={handle}
          className={`resize-handle resize-handle-${handle}`}
          onMouseDown={(e) => {
            e.stopPropagation()
            onResizeHandleMouseDown(e, textBox, handle)
          }}
          style={{
            position: 'absolute',
            width: '8px',
            height: '8px',
            backgroundColor: '#ffffff',
            border: '1px solid #1d4ed8',
            ...(handle.includes('w') ? { left: '-8px' } : { right: '-8px' }),
            ...(handle.includes('n') ? { top: '-8px' } : { bottom: '-8px' }),
            cursor: `${handle}-resize`,
            zIndex: 10,
          }}
        />
      ))}
    </div>
  )
}
