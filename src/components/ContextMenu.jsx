import React from 'react'

const Icons = {
  Cut: (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M3 7a3 3 0 1 0 6 0a3 3 0 1 0 -6 0" />
      <path d="M3 17a3 3 0 1 0 6 0a3 3 0 1 0 -6 0" />
      <path d="M8.6 8.6l10.4 10.4" />
      <path d="M8.6 15.4l10.4 -10.4" />
    </svg>
  ),
  Copy: (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M7 9.667a2.667 2.667 0 0 1 2.667 -2.667h8.666a2.667 2.667 0 0 1 2.667 2.667v8.666a2.667 2.667 0 0 1 -2.667 2.667h-8.666a2.667 2.667 0 0 1 -2.667 -2.667l0 -8.666" />
      <path d="M4.012 16.737a2.005 2.005 0 0 1 -1.012 -1.737v-10c0 -1.1 .9 -2 2 -2h10c.75 0 1.158 .385 1.5 1" />
    </svg>
  ),
  Paste: (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M9 5h-2a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-12a2 2 0 0 0 -2 -2h-2" />
      <path d="M9 5a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2a2 2 0 0 1 -2 2h-2a2 2 0 0 1 -2 -2" />
    </svg>
  ),
  CopyAsImage: (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M7 9.667a2.667 2.667 0 0 1 2.667 -2.667h8.666a2.667 2.667 0 0 1 2.667 2.667v8.666a2.667 2.667 0 0 1 -2.667 2.667h-8.666a2.667 2.667 0 0 1 -2.667 -2.667l0 -8.666" />
      <path d="M4.012 16.737a2 2 0 0 1 -1.012 -1.737v-10c0 -1.1 .9 -2 2 -2h10c.75 0 1.158 .385 1.5 1" />
      <path d="M11 14h6" />
      <path d="M14 11v6" />
    </svg>
  ),
  SelectAll: (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M3 5a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-14" />
      <path d="M9 11l3 3l3 -3" />
    </svg>
  ),
  BringToFront: (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M4 14.5l4 -4" />
      <path d="M9.496 20l4.004 -4l-4.004 4" />
      <path d="M4.586 19.414l3.914 -3.914" />
      <path d="M8 6a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2l0 -8" />
      <path d="M16 16v2a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2v-8a2 2 0 0 1 2 -2h2" />
    </svg>
  ),
  SendToBack: (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M8 10.5l6.492 -6.492" />
      <path d="M13.496 16l6.504 -6.504l-6.504 6.504" />
      <path d="M8.586 15.414l10.827 -10.827" />
      <path d="M8 6a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2l0 -8" />
      <path d="M16 16v2a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2v-8a2 2 0 0 1 2 -2h2" />
    </svg>
  ),
  Delete: (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M4 7l16 0" />
      <path d="M10 11l0 6" />
      <path d="M14 11l0 6" />
      <path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12" />
      <path d="M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3" />
    </svg>
  ),
  Bold: (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M7 5h6a3.5 3.5 0 0 1 0 7h-6l0 -7" />
      <path d="M13 12h1a3.5 3.5 0 0 1 0 7h-7v-7" />
    </svg>
  ),
  Italic: (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M11 5l6 0" />
      <path d="M7 19l6 0" />
      <path d="M14 5l-4 14" />
    </svg>
  ),
  Underline: (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M7 5v5a5 5 0 0 0 10 0v-5" />
      <path d="M5 19h14" />
    </svg>
  ),
  Resize: (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M4 11l0 -3a4 4 0 0 1 4 -4h3" />
      <path d="M13 20h3a4 4 0 0 0 4 -4v-3" />
      <path d="M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" />
    </svg>
  ),
  Crop: (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M8 5v10a1 1 0 0 0 1 1h10" />
      <path d="M5 8h10a1 1 0 0 1 1 1v10" />
    </svg>
  ),
  NoFill: (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M3 3l18 18" />
      <path d="M19 19a9 9 0 0 1 -13 0l13 -13a9 9 0 0 1 0 13z" />
      <path d="M5 5a9 9 0 0 0 13 0l-13 13a9 9 0 0 0 0 -13z" />
    </svg>
  ),
  AlignLeft: (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M4 4l0 16" />
      <path d="M8 11a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v2a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2l0 -2" />
    </svg>
  ),
  AlignCenter: (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M12 4l0 5" />
      <path d="M12 15l0 5" />
      <path d="M6 11a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v2a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2l0 -2" />
    </svg>
  ),
  AlignRight: (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M20 4l0 16" />
      <path d="M4 11a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v2a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2l0 -2" />
    </svg>
  ),
  AlignTop: (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M4 4l16 0" />
      <path d="M9 10a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-2a2 2 0 0 1 -2 -2l0 -8" />
    </svg>
  ),
  AlignMiddle: (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M4 12l5 0" />
      <path d="M15 12l5 0" />
      <path d="M9 8a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-2a2 2 0 0 1 -2 -2l0 -8" />
    </svg>
  ),
  AlignBottom: (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M4 20l16 0" />
      <path d="M9 6a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-2a2 2 0 0 1 -2 -2l0 -8" />
    </svg>
  ),
  CaretRight: (
    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M9 6l6 6l-6 6" />
    </svg>
  ),
  Duplicate: (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M7 9.667a2.667 2.667 0 0 1 2.667 -2.667h8.666a2.667 2.667 0 0 1 2.667 2.667v8.666a2.667 2.667 0 0 1 -2.667 2.667h-8.666a2.667 2.667 0 0 1 -2.667 -2.667l0 -8.666" />
      <path d="M4.012 16.737a2 2 0 0 1 -1.012 -1.737v-10c0 -1.1 .9 -2 2 -2h10c.75 0 1.158 .385 1.5 1" />
      <path d="M11 14l2 2l4 -4" />
    </svg>
  ),
}

function ContextMenuItem({ icon, label, shortcut, onClick, className = '', active = false }) {
  return (
    <button className={`ctx-item ${className} ${active ? 'is-active' : ''}`} onClick={onClick}>
      <span className="ctx-icon">{icon}</span>
      <span className="ctx-label">{label}</span>
      {shortcut && <span className="ctx-shortcut">{shortcut}</span>}
    </button>
  )
}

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
  copyTextBox,
  pasteTextBox,
  pasteFromCanvas,
  duplicateShape,
  duplicateImage,
  duplicateTextBox,
  handleOpenResizeDialog,
  handleEditorCopy,
  handleEditorCut,
  handleEditorPaste,
  handleCopyForCanva,
  handleSelectAll,
  closeCtx,
  selectedIds,
  alignElements,
}) {
  const [isAlignSubmenuOpen, setIsAlignSubmenuOpen] = React.useState(false)

  if (!contextMenu.open) return null

  const renderEditorMenu = () => {
    const activeEditor = contextMenu.editorInstance || editor
    if (!activeEditor) return null
    const isMathFocused = !!contextMenu.isMath
    return (
      <>
        <ContextMenuItem icon={Icons.Cut} label="Cut" shortcut="Ctrl+X" onClick={() => { handleEditorCut(); closeCtx() }} />
        <ContextMenuItem icon={Icons.Copy} label="Copy" shortcut="Ctrl+C" onClick={() => { handleEditorCopy(); closeCtx() }} />
        <ContextMenuItem icon={Icons.Paste} label="Paste" shortcut="Ctrl+V" onClick={() => { handleEditorPaste(); closeCtx() }} />
        <div className="ctx-separator" />
        <ContextMenuItem icon={Icons.CopyAsImage} label="Copy as image" shortcut="As Image" onClick={() => { handleCopyForCanva(); closeCtx() }} />
        {!isMathFocused && (
          <>
            <div className="ctx-separator" />
            <ContextMenuItem icon={Icons.Bold} label="Bold" active={activeEditor.isActive('bold')} onClick={() => { activeEditor.chain().focus().toggleBold().run(); closeCtx() }} />
            <ContextMenuItem icon={Icons.Italic} label="Italic" active={activeEditor.isActive('italic')} onClick={() => { activeEditor.chain().focus().toggleItalic().run(); closeCtx() }} />
            <ContextMenuItem icon={Icons.Underline} label="Underline" active={activeEditor.isActive('customUnderline')} onClick={() => { activeEditor.chain().focus().toggleMark('customUnderline').run(); closeCtx() }} />
          </>
        )}
        <div className="ctx-separator" />
        <ContextMenuItem icon={Icons.SelectAll} label="Select All" shortcut="Ctrl+A" onClick={() => { handleSelectAll(); closeCtx() }} />
      </>
    )
  }

  const renderShapeMenu = () => {
    const shape = shapes.find(s => s.id === contextMenu.targetId)
    if (!shape) return null
    return (
      <>
        <ContextMenuItem icon={Icons.Duplicate} label="Duplicate" shortcut="Ctrl+D" onClick={() => { duplicateShape(shape.id); closeCtx() }} />
        <div className="ctx-separator" />
        <div className="ctx-color-picker-item" onClick={(e) => e.stopPropagation()}>
          <span className="ctx-icon">{Icons.NoFill}</span>
          <span className="ctx-label">Fill Color</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              className={`ctx-width-btn ${shape.fill === 'transparent' ? 'is-active' : ''}`}
              onClick={() => { pushCanvasHistory(); setShapes(prev => prev.map(s => s.id === shape.id ? { ...s, fill: 'transparent' } : s)) }}
            >None</button>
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
          <span className="ctx-icon">{Icons.NoFill}</span>
          <span className="ctx-label">Outline</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              className={`ctx-width-btn ${shape.stroke === 'transparent' || shape.strokeWidth === 0 ? 'is-active' : ''}`}
              onClick={() => { pushCanvasHistory(); setShapes(prev => prev.map(s => s.id === shape.id ? { ...s, stroke: 'transparent', strokeWidth: 0 } : s)) }}
            >None</button>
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
          <span className="ctx-icon" style={{ visibility: 'hidden' }}>{Icons.NoFill}</span>
          <span className="ctx-label">Width</span>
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
        <ContextMenuItem icon={Icons.BringToFront} label="Bring to Front" onClick={() => { bringShapeToFront(shape.id); closeCtx() }} />
        <ContextMenuItem icon={Icons.SendToBack} label="Send to Back" onClick={() => { sendShapeToBack(shape.id); closeCtx() }} />
        <div className="ctx-separator" />
        <ContextMenuItem icon={Icons.Delete} label="Delete" className="ctx-danger" onClick={() => {
          pushCanvasHistory()
          setShapes(prev => prev.filter(s => s.id !== shape.id))
          setActiveShapeId(null)
          closeCtx()
        }} />
      </>
    )
  }

  const renderImageMenu = () => {
    const img = insertedImages.find(i => i.id === contextMenu.targetId)
    if (!img) return null
    return (
      <>
        <ContextMenuItem icon={Icons.Duplicate} label="Duplicate" shortcut="Ctrl+D" onClick={() => { duplicateImage(img.id); closeCtx() }} />
        <div className="ctx-separator" />
        <ContextMenuItem icon={Icons.Resize} label="Resize" onClick={() => { handleOpenResizeDialog(img.id); closeCtx() }} />
        <ContextMenuItem icon={Icons.Crop} label="Crop" onClick={() => { setCropState({ imageId: img.id, top: 0, right: 0, bottom: 0, left: 0 }); closeCtx() }} />
        <div className="ctx-separator" />
        <ContextMenuItem icon={Icons.BringToFront} label="Bring to Front" onClick={() => { bringImageToFront(img.id); closeCtx() }} />
        <ContextMenuItem icon={Icons.SendToBack} label="Send to Back" onClick={() => { sendImageToBack(img.id); closeCtx() }} />
        <div className="ctx-separator" />
        <ContextMenuItem icon={Icons.Delete} label="Delete" className="ctx-danger" onClick={() => {
          pushCanvasHistory()
          setInsertedImages(prev => prev.filter(i => i.id !== img.id))
          setActiveImageId(null)
          closeCtx()
        }} />
      </>
    )
  }

  const renderTextBoxMenu = () => {
    const textBox = textBoxes.find(tb => tb.id === contextMenu.targetId)
    if (!textBox) return null
    return (
      <>
        <ContextMenuItem icon={Icons.Duplicate} label="Duplicate" shortcut="Ctrl+D" onClick={() => { duplicateTextBox(textBox.id); closeCtx() }} />
        <div className="ctx-separator" />
        <ContextMenuItem icon={Icons.Copy} label="Copy" shortcut="Ctrl+C" onClick={() => { copyTextBox(textBox.id); closeCtx() }} />
        <ContextMenuItem icon={Icons.Paste} label="Paste" shortcut="Ctrl+V" onClick={() => { pasteTextBox(); closeCtx() }} />
        <div className="ctx-separator" />
        <ContextMenuItem icon={Icons.BringToFront} label="Bring to Front" onClick={() => { bringTextBoxToFront(textBox.id); closeCtx() }} />
        <ContextMenuItem icon={Icons.SendToBack} label="Send to Back" onClick={() => { sendTextBoxToBack(textBox.id); closeCtx() }} />
        <div className="ctx-separator" />
        <ContextMenuItem icon={Icons.Delete} label="Delete" className="ctx-danger" onClick={() => {
          pushCanvasHistory()
          setTextBoxes(prev => prev.filter(tb => tb.id !== textBox.id))
          setActiveTextBoxId(null)
          closeCtx()
        }} />
      </>
    )
  }

  const renderMultiMenu = () => {
    return (
      <>
        <div
          className="ctx-item ctx-submenu-parent"
          onMouseEnter={() => setIsAlignSubmenuOpen(true)}
          onMouseLeave={() => setIsAlignSubmenuOpen(false)}
          onClick={() => setIsAlignSubmenuOpen(!isAlignSubmenuOpen)}
        >
          <span className="ctx-icon">{Icons.AlignCenter}</span>
          <span className="ctx-label">Align</span>
          <span className="ctx-caret">{Icons.CaretRight}</span>
          {isAlignSubmenuOpen && (
            <div className="ctx-submenu">
              <ContextMenuItem icon={Icons.AlignLeft} label="Align Left" onClick={() => { alignElements('left'); closeCtx() }} />
              <ContextMenuItem icon={Icons.AlignCenter} label="Align Center" onClick={() => { alignElements('center'); closeCtx() }} />
              <ContextMenuItem icon={Icons.AlignRight} label="Align Right" onClick={() => { alignElements('right'); closeCtx() }} />
              <div className="ctx-separator" />
              <ContextMenuItem icon={Icons.AlignTop} label="Align Top" onClick={() => { alignElements('top'); closeCtx() }} />
              <ContextMenuItem icon={Icons.AlignMiddle} label="Align Middle" onClick={() => { alignElements('middle'); closeCtx() }} />
              <ContextMenuItem icon={Icons.AlignBottom} label="Align Bottom" onClick={() => { alignElements('bottom'); closeCtx() }} />
            </div>
          )}
        </div>
        <div className="ctx-separator" />
        <ContextMenuItem icon={Icons.Delete} label="Delete Selected" className="ctx-danger" onClick={() => {
          pushCanvasHistory()
          setShapes(prev => prev.filter(s => !selectedIds.includes(s.id)))
          setInsertedImages(prev => prev.filter(img => !selectedIds.includes(img.id)))
          setTextBoxes(prev => prev.filter(tb => !selectedIds.includes(tb.id)))
          setActiveShapeId(null)
          setActiveImageId(null)
          setActiveTextBoxId(null)
          closeCtx()
        }} />
      </>
    )
  }

  const renderCanvasMenu = () => {
    return (
      <>
        <ContextMenuItem icon={Icons.Paste} label="Paste" shortcut="Ctrl+V" onClick={() => { pasteFromCanvas(); closeCtx() }} />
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
      {contextMenu.type === 'multi' && renderMultiMenu()}
      {contextMenu.type === 'canvas' && renderCanvasMenu()}
    </div>
  )
}
