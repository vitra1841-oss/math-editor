import React from 'react'

export function ContextMenu({
  contextMenu,
  shapes,
  insertedImages,
  textBoxes,
  editor,
  pushCanvasHistory,
  setShapes,
  setInsertedImages,
  setTextBoxes,
  setActiveShapeId,
  setActiveImageId,
  setActiveTextBoxId,
  setCropState,
  bringShapeToFront,
  sendShapeToBack,
  bringImageToFront,
  sendImageToBack,
  bringTextBoxToFront,
  sendTextBoxToBack,
  handleOpenResizeDialog,
  handleEditorCopy,
  handleEditorCut,
  handleEditorPaste,
  handleCopyForCanva,
  handleSelectAll,
  closeCtx,
}) {
  if (!contextMenu.open) return null

  const renderEditorMenu = () => {
    const activeEditor = contextMenu.editorInstance || editor
    if (!activeEditor) return null
    const isMathFocused = !!contextMenu.isMath
    return (
      <>
        <button className="ctx-item" onClick={() => { handleEditorCut(); closeCtx() }}>
          <span className="ctx-label">Cut</span>
          <span className="ctx-shortcut">Ctrl+X</span>
        </button>
        <button className="ctx-item" onClick={() => { handleEditorCopy(); closeCtx() }}>
          <span className="ctx-label">Copy</span>
          <span className="ctx-shortcut">Ctrl+C</span>
        </button>
        <button className="ctx-item" onClick={() => { handleEditorPaste(); closeCtx() }}>
          <span className="ctx-label">Paste</span>
          <span className="ctx-shortcut">Ctrl+V</span>
        </button>
        <button className="ctx-item" onClick={() => { handleEditorPaste(); closeCtx() }}>
          <span className="ctx-label">Paste without formatting</span>
          <span className="ctx-shortcut">Ctrl+Shift+V</span>
        </button>
        <div className="ctx-separator" />
        <button className="ctx-item" onClick={() => { handleCopyForCanva(); closeCtx() }}>
          <span className="ctx-label">Copy as image</span>
          <span className="ctx-shortcut">As Image</span>
        </button>
        {!isMathFocused && (
          <>
            <div className="ctx-separator" />
            <button className={`ctx-item ${activeEditor.isActive('bold') ? 'is-active' : ''}`} onClick={() => { activeEditor.chain().focus().toggleBold().run(); closeCtx() }}>
              <span className="ctx-label" style={{ fontWeight: 'bold' }}>Bold</span>
            </button>
            <button className={`ctx-item ${activeEditor.isActive('italic') ? 'is-active' : ''}`} onClick={() => { activeEditor.chain().focus().toggleItalic().run(); closeCtx() }}>
              <span className="ctx-label" style={{ fontStyle: 'italic' }}>Italic</span>
            </button>
            <button className={`ctx-item ${activeEditor.isActive('customUnderline') ? 'is-active' : ''}`} onClick={() => { activeEditor.chain().focus().toggleMark('customUnderline').run(); closeCtx() }}>
              <span className="ctx-label" style={{ textDecoration: 'underline' }}>Underline</span>
            </button>
          </>
        )}
        <div className="ctx-separator" />
        <button className="ctx-item" onClick={() => { handleSelectAll(); closeCtx() }}>
          <span className="ctx-label">Select All</span>
          <span className="ctx-shortcut">Ctrl+A</span>
        </button>
      </>
    )
  }

  const renderShapeMenu = () => {
    const shape = shapes.find(s => s.id === contextMenu.targetId)
    if (!shape) return null
    return (
      <>
        <div className="ctx-color-picker-item" onClick={(e) => e.stopPropagation()}>
          <span className="ctx-label">Fill Color</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              className={`ctx-width-btn ${shape.fill === 'transparent' ? 'is-active' : ''}`}
              onClick={() => { pushCanvasHistory(); setShapes(prev => prev.map(s => s.id === shape.id ? { ...s, fill: 'transparent' } : s)) }}
            >No Fill</button>
            <div className="ctx-color-picker-wrapper">
              <input
                type="color"
                value={shape.fill === 'transparent' || shape.fill.startsWith('rgba') ? '#3b82f6' : shape.fill}
                onChange={(e) => { pushCanvasHistory(); setShapes(prev => prev.map(s => s.id === shape.id ? { ...s, fill: e.target.value } : s)) }}
              />
            </div>
          </div>
        </div>
        <div className="ctx-color-picker-item" onClick={(e) => e.stopPropagation()}>
          <span className="ctx-label">Outline Color</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              className={`ctx-width-btn ${shape.stroke === 'transparent' || shape.strokeWidth === 0 ? 'is-active' : ''}`}
              onClick={() => { pushCanvasHistory(); setShapes(prev => prev.map(s => s.id === shape.id ? { ...s, stroke: 'transparent', strokeWidth: 0 } : s)) }}
            >No Outline</button>
            <div className="ctx-color-picker-wrapper">
              <input
                type="color"
                value={shape.stroke === 'transparent' ? '#1d4ed8' : shape.stroke}
                onChange={(e) => {
                  pushCanvasHistory()
                  setShapes(prev => prev.map(s => s.id === shape.id ? { ...s, stroke: e.target.value, strokeWidth: shape.strokeWidth === 0 ? 2 : (shape.strokeWidth || 2) } : s))
                }}
              />
            </div>
          </div>
        </div>
        <div className="ctx-width-selector" onClick={(e) => e.stopPropagation()}>
          <span className="ctx-label">Outline Width</span>
          <div className="ctx-width-buttons">
            {[1, 2, 3, 4].map(w => (
              <button
                key={w}
                className={`ctx-width-btn ${shape.strokeWidth === w || (!shape.strokeWidth && w === (shape.type === 'line' ? 3 : 2)) ? 'is-active' : ''}`}
                onClick={() => { pushCanvasHistory(); setShapes(prev => prev.map(s => s.id === shape.id ? { ...s, strokeWidth: w } : s)) }}
              >{w}px</button>
            ))}
          </div>
        </div>
        <div className="ctx-separator" />
        <button className="ctx-item" onClick={() => { bringShapeToFront(shape.id); closeCtx() }}>
          <span className="ctx-label">Bring to Front</span>
        </button>
        <button className="ctx-item" onClick={() => { sendShapeToBack(shape.id); closeCtx() }}>
          <span className="ctx-label">Send to Back</span>
        </button>
        <div className="ctx-separator" />
        <button className="ctx-item ctx-danger" onClick={() => {
          pushCanvasHistory()
          setShapes(prev => prev.filter(s => s.id !== shape.id))
          setActiveShapeId(null)
          closeCtx()
        }}>
          <span className="ctx-label">Delete</span>
        </button>
      </>
    )
  }

  const renderImageMenu = () => {
    const img = insertedImages.find(i => i.id === contextMenu.targetId)
    if (!img) return null
    return (
      <>
        <button className="ctx-item" onClick={() => { handleOpenResizeDialog(img.id); closeCtx() }}>
          <span className="ctx-label">Resize</span>
        </button>
        <button className="ctx-item" onClick={() => { setCropState({ imageId: img.id, top: 0, right: 0, bottom: 0, left: 0 }); closeCtx() }}>
          <span className="ctx-label">Crop</span>
        </button>
        <div className="ctx-separator" />
        <button className="ctx-item" onClick={() => { bringImageToFront(img.id); closeCtx() }}>
          <span className="ctx-label">Bring to Front</span>
        </button>
        <button className="ctx-item" onClick={() => { sendImageToBack(img.id); closeCtx() }}>
          <span className="ctx-label">Send to Back</span>
        </button>
        <div className="ctx-separator" />
        <button className="ctx-item ctx-danger" onClick={() => {
          pushCanvasHistory()
          setInsertedImages(prev => prev.filter(i => i.id !== img.id))
          setActiveImageId(null)
          closeCtx()
        }}>
          <span className="ctx-label">Delete</span>
        </button>
      </>
    )
  }

  const renderTextBoxMenu = () => {
    const textBox = textBoxes.find(tb => tb.id === contextMenu.targetId)
    if (!textBox) return null
    return (
      <>
        <button className="ctx-item" onClick={() => { bringTextBoxToFront(textBox.id); closeCtx() }}>
          <span className="ctx-label">Bring to Front</span>
        </button>
        <button className="ctx-item" onClick={() => { sendTextBoxToBack(textBox.id); closeCtx() }}>
          <span className="ctx-label">Send to Back</span>
        </button>
        <div className="ctx-separator" />
        <button className="ctx-item ctx-danger" onClick={() => {
          pushCanvasHistory()
          setTextBoxes(prev => prev.filter(tb => tb.id !== textBox.id))
          setActiveTextBoxId(null)
          closeCtx()
        }}>
          <span className="ctx-label">Delete</span>
        </button>
      </>
    )
  }

  return (
    <div
      className="ctx-menu"
      style={{ top: contextMenu.y, left: contextMenu.x }}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      {contextMenu.type === 'editor' && renderEditorMenu()}
      {contextMenu.type === 'shape' && renderShapeMenu()}
      {contextMenu.type === 'image' && renderImageMenu()}
      {contextMenu.type === 'textbox' && renderTextBoxMenu()}
    </div>
  )
}
