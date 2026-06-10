import React, { useState, useEffect } from 'react'
import html2canvas from 'html2canvas'
import { jsPDF } from 'jspdf'
import {
  PAGE_WIDTH_PX,
  PAGE_HEIGHT_PX,
  CM_PX,
  roundCm,
} from '../constants/layout.js'

const MATH_TEMPLATES = [
  { label: 'Fraction', latex: '__cmd__:\\frac', icon: '\u00BD' },
  { label: 'Square Root', latex: '__cmd__:\\sqrt', icon: '\u221A' },
  { label: 'Power', latex: '__cmd__:^', icon: 'x\u02B8' },
  { label: 'Subscript', latex: '__cmd__:_', icon: 'x\u1D67' },
  { label: 'Sum', latex: '__cmd__:\\sum', icon: '\u2211' },
  { label: 'Integral', latex: '__cmd__:\\int', icon: '\u222B' },
]

const TEXT_COLORS = {
  Black: '#000000',
  Red: '#ef4444',
  Blue: '#3b82f6',
  Green: '#10b981',
  Orange: '#f97316',
  Purple: '#8b5cf6',
}

const HIGHLIGHT_COLORS = {
  Yellow: '#fef08a',
  Green: '#bbf7d0',
  Blue: '#bfdbfe',
  Pink: '#fbcfe8',
}

const DEFAULT_FONTS = [
  'Arial',
  'EB Garamond',
  'Calibri',
  'Cambria',
  'Tahoma',
  'Courier New'
]

export function RibbonToolbar({
  editor,
  isPaneOpen,
  togglePane,
  drawMode,
  setDrawMode,
  workspaceTitle,
  setWorkspaceTitle,
  currentWorkspaceId,
  switchWorkspace,
  workspacesList,
  deleteCurrentWorkspace,
  handleNewWorkspace,
  performUndo,
  performRedo,
  canUndo,
  canRedo,
  handleAddPage,
  insertImageFromClipboard,
  imageInsertInputRef,
  setInsertedImages,
  pushCanvasHistory,
  insertTemplate,
  insertTextBox,
  importedFonts = [],
  currentFontFamily,
  setCurrentFontFamily,
  currentFontSize,
  setCurrentFontSize,
}) {
  const [activeRibbonTab, setActiveRibbonTab] = useState('home')
  const [isImageMenuOpen, setIsImageMenuOpen] = useState(false)
  const [isShapesMenuOpen, setIsShapesMenuOpen] = useState(false)
  const [isFontSizeDropdownOpen, setIsFontSizeDropdownOpen] = useState(false)
  const [fontSizeInputValue, setFontSizeInputValue] = useState(null)

  // Color picker popover coordinates and active state
  const [activeColorPicker, setActiveColorPicker] = useState(null) // 'text' | 'highlight' | null
  const [pickerPosition, setPickerPosition] = useState({ top: 0, left: 0 })

  // Close color picker dropdowns when clicking anywhere outside
  useEffect(() => {
    const handleGlobalClick = () => {
      setActiveColorPicker(null)
      setIsImageMenuOpen(false)
      setIsShapesMenuOpen(false)
      setIsFontSizeDropdownOpen(false)
    }
    window.addEventListener('click', handleGlobalClick)
    return () => window.removeEventListener('click', handleGlobalClick)
  }, [])

  const handleToggleColorPicker = (e, type) => {
    e.stopPropagation()
    if (!editor) return
    const rect = e.currentTarget.getBoundingClientRect()
    setPickerPosition({
      top: rect.bottom,
      left: rect.left,
    })
    setActiveColorPicker((prev) => (prev === type ? null : type))
  }

  const allFonts = [...DEFAULT_FONTS, ...importedFonts]

  return (
    <div className="formatting-toolbar-full unified-single-row">
      <div style={{ height: '38px', display: 'flex', alignItems: 'center', padding: '0 12px', borderBottom: '1px solid #d1d5db', background: '#f8fafc' }}>
        <button
          onClick={() => setActiveRibbonTab('file')}
          className={`ribbon-tab-btn file-tab-btn ${activeRibbonTab === 'file' ? 'is-active' : ''}`}
        >
          File
        </button>
        <button
          onClick={() => setActiveRibbonTab('home')}
          className={`ribbon-tab-btn ${activeRibbonTab === 'home' ? 'is-active' : ''}`}
          style={{ marginLeft: '6px' }}
        >
          Home
        </button>
        <button
          onClick={() => setActiveRibbonTab('insert')}
          className={`ribbon-tab-btn ${activeRibbonTab === 'insert' ? 'is-active' : ''}`}
          style={{ marginLeft: '6px' }}
        >
          Insert
        </button>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: '6px' }}>
          <button
            onClick={() => {
              const originalTitle = document.title;
              document.title = 'document';
              window.print();
              document.title = originalTitle;
            }}
            className="btn-image-import"
            style={{ height: '28px', padding: '0 10px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
            title="Print document or save as PDF via system dialog"
          >
            Print
          </button>
          <button
            onClick={async () => {
              const canvasEl = document.querySelector('.editor-canvas-wrapper');
              if (!canvasEl) return;
              try {
                const canvas = await html2canvas(canvasEl, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
                const imgData = canvas.toDataURL('image/jpeg', 1.0);
                const pdf = new jsPDF('p', 'mm', 'a4');
                const imgWidth = 210;
                const pageHeight = 297;
                const imgHeight = (canvas.height * imgWidth) / canvas.width;
                let heightLeft = imgHeight;
                let position = 0;
                pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight, undefined, 'FAST');
                heightLeft -= pageHeight;
                while (heightLeft > 0) {
                  position = heightLeft - imgHeight;
                  pdf.addPage();
                  pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight, undefined, 'FAST');
                  heightLeft -= pageHeight;
                }
                pdf.save('document.pdf');
              } catch (error) {
                console.error('Error generating PDF:', error);
              }
            }}
            className="btn-image-import"
            style={{ backgroundColor: '#10b981', borderColor: '#059669', height: '28px', padding: '0 10px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
            title="Export entire document as A4 PDF"
          >
            Export PDF
          </button>
        </div>
      </div>
      <div
        key={activeRibbonTab}
        className="toolbar-controls-row tab-content-animate"
        style={{
          display: 'flex',
          alignItems: 'stretch',
          justifyContent: 'flex-start',
          position: 'relative',
          height: '88px',
          padding: '0px',
          gap: '0px',
          boxSizing: 'border-box',
          width: '100%',
          overflow: 'visible',
          whiteSpace: 'nowrap',
          background: '#f8fafc',
          borderBottom: '1px solid #d1d5db'
        }}
      >
        {/* 1. FILE TAB PANELS */}
        {activeRibbonTab === 'file' && (
          <div className="ribbon-panel">
            <div className="ribbon-panel-content">
              <button
                onClick={handleNewWorkspace}
                className="btn-image-import"
                style={{
                  backgroundColor: '#2563eb',
                  borderColor: '#1d4ed8',
                  color: '#fff',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  height: '32px',
                  padding: '0 12px',
                  fontSize: '12px',
                  borderRadius: '4px',
                  fontWeight: '600'
                }}
                title="Create a completely new workspace document"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                  <polyline points="14 2 14 8 20 8"></polyline>
                  <line x1="12" y1="18" x2="12" y2="12"></line>
                  <line x1="9" y1="15" x2="15" y2="15"></line>
                </svg>
                <span>New Document</span>
              </button>

              <div className="toolbar-divider" />

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '12px', fontWeight: '600', color: '#4b5563' }}>Title:</span>
                <input
                  type="text"
                  value={workspaceTitle}
                  onChange={(e) => setWorkspaceTitle(e.target.value)}
                  className="input-font-name"
                  style={{ width: '150px', height: '32px', boxSizing: 'border-box', fontSize: '12px', padding: '0 8px' }}
                  placeholder="Document Title"
                />
              </div>

              <div className="toolbar-divider" />

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '12px', fontWeight: '600', color: '#4b5563' }}>Open:</span>
                <select
                  value={currentWorkspaceId}
                  onChange={(e) => switchWorkspace(e.target.value)}
                  className="select-format"
                  style={{ width: '160px', height: '32px', minHeight: '32px', boxSizing: 'border-box', padding: '0 6px', fontSize: '12px' }}
                >
                  {workspacesList.map(ws => (
                    <option key={ws.id} value={ws.id}>{ws.title || 'Untitled Document'}</option>
                  ))}
                </select>
              </div>

              <div className="toolbar-divider" />

              <button
                onClick={deleteCurrentWorkspace}
                className="btn-image-import"
                style={{
                  backgroundColor: '#ef4444',
                  borderColor: '#dc2626',
                  color: '#fff',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  height: '32px',
                  padding: '0 12px',
                  fontSize: '12px',
                  borderRadius: '4px',
                  fontWeight: '600'
                }}
                disabled={workspacesList.length <= 1}
                title="Delete the currently selected workspace document permanently"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                  <line x1="10" y1="11" x2="10" y2="17"></line>
                  <line x1="14" y1="11" x2="14" y2="17"></line>
                </svg>
                <span>Delete</span>
              </button>
            </div>
            <div className="ribbon-panel-label">Document Management</div>
          </div>
        )}

        {/* 2. HOME TAB PANELS */}
        {activeRibbonTab === 'home' && (
          <>
            {/* Panel 1: Undo/Redo */}
            <div className="ribbon-panel">
              <div className="ribbon-panel-content">
                <button
                  onClick={performUndo}
                  disabled={!canUndo}
                  className="btn-format"
                  title="Undo (Ctrl+Z)"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 7v6h6" />
                    <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" />
                  </svg>
                </button>
                <button
                  onClick={performRedo}
                  disabled={!canRedo}
                  className="btn-format"
                  title="Redo (Ctrl+Y)"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 7v6h-6" />
                    <path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7" />
                  </svg>
                </button>
              </div>
              <div className="ribbon-panel-label">Undo</div>
            </div>

            {/* Panel 2: Font */}
            <div className="ribbon-panel">
              <div className="ribbon-panel-content">
                {/* Basic styles */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                  <button
                    onClick={() => editor && editor.chain().focus().toggleBold().run()}
                    className={`btn-format ${editor && editor.isActive('bold') ? 'is-active' : ''}`}
                    title="Bold"
                  >
                    <b>B</b>
                  </button>
                  <button
                    onClick={() => editor && editor.chain().focus().toggleItalic().run()}
                    className={`btn-format ${editor && editor.isActive('italic') ? 'is-active' : ''}`}
                    title="Italic"
                  >
                    <i>I</i>
                  </button>
                  <button
                    onClick={() => editor && editor.chain().focus().toggleMark('customUnderline').run()}
                    className={`btn-format ${editor && editor.isActive('customUnderline') ? 'is-active' : ''}`}
                    title="Underline"
                  >
                    <u>U</u>
                  </button>
                  <button
                    onClick={() => editor && editor.chain().focus().toggleStrike().run()}
                    className={`btn-format ${editor && editor.isActive('strike') ? 'is-active' : ''}`}
                    title="Strikethrough"
                  >
                    <s>S</s>
                  </button>
                </div>

                <div className="toolbar-divider" />

                {/* Font family and size */}
                <select
                  value={currentFontFamily || ''}
                  onChange={(e) => {
                    const font = e.target.value
                    setCurrentFontFamily(font)
                    if (!editor) return
                    if (font === '') {
                      editor.chain().focus().unsetFontFamily().run()
                    } else {
                      editor.chain().focus().setFontFamily(font).run()
                    }
                  }}
                  className="select-format font-family-select"
                  title="Font Family"
                >
                  <option value="">Times New Roman (Default)</option>
                  {allFonts.map(f => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>

                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', position: 'relative' }} onClick={(e) => e.stopPropagation()}>
                  <input
                    type="text"
                    className="select-format"
                    value={fontSizeInputValue !== null ? fontSizeInputValue : currentFontSize}
                    onFocus={() => setIsFontSizeDropdownOpen(true)}
                    onClick={() => setIsFontSizeDropdownOpen(true)}
                    onChange={(e) => setFontSizeInputValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        let val = parseInt(fontSizeInputValue);
                        if (!isNaN(val) && editor) {
                          val = Math.max(1, Math.min(96, val));
                          editor.chain().focus().setFontSize(`${val}px`).run();
                          setCurrentFontSize(val);
                          setFontSizeInputValue(null);
                        }
                        setIsFontSizeDropdownOpen(false);
                      }
                    }}
                    onBlur={() => {
                      setTimeout(() => setIsFontSizeDropdownOpen(false), 150);
                    }}
                    title="Font Size"
                    style={{ width: '52px', height: '32px', textAlign: 'center', boxSizing: 'border-box', fontSize: '13px', padding: '0 4px' }}
                  />
                  {isFontSizeDropdownOpen && (
                    <div className="dropdown-popover-animate" style={{ position: 'absolute', top: '36px', left: 0, width: '52px', background: '#fff', border: '1px solid #d1d5db', borderRadius: '4px', boxShadow: '0 4px 12px rgba(0,0,0,0.15)', zIndex: 1000, maxHeight: '200px', overflowY: 'auto' }}>
                      {[8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 72].map(size => (
                        <button
                          key={size}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            if (editor) {
                              editor.chain().focus().setFontSize(`${size}px`).run();
                            }
                            setCurrentFontSize(size);
                            setFontSizeInputValue(null);
                            setIsFontSizeDropdownOpen(false);
                          }}
                          style={{ display: 'block', width: '100%', padding: '6px 0', border: 'none', background: 'transparent', textAlign: 'center', cursor: 'pointer', fontSize: '12px' }}
                          onMouseEnter={e => e.currentTarget.style.background = '#f3f4f6'}
                          onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                        >
                          {size}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  className="btn-format"
                  onClick={() => {
                    let val = currentFontSize || 16;
                    val = Math.min(96, val + 1);
                    if (editor) {
                      editor.chain().focus().setFontSize(`${val}px`).run();
                    }
                    setCurrentFontSize(val);
                  }}
                  title="Increase Font Size"
                >
                  <span style={{ fontSize: '15px', fontWeight: 'bold' }}>A{'\u2191'}</span>
                </button>

                <button
                  type="button"
                  className="btn-format"
                  onClick={() => {
                    let val = currentFontSize || 16;
                    val = Math.max(1, val - 1);
                    if (editor) {
                      editor.chain().focus().setFontSize(`${val}px`).run();
                    }
                    setCurrentFontSize(val);
                  }}
                  title="Decrease Font Size"
                >
                  <span style={{ fontSize: '12px', fontWeight: 'bold' }}>A{'\u2193'}</span>
                </button>

                <div className="toolbar-divider" />

                {/* Color pickers */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <div className="picker-wrapper">
                    <button
                      className="btn-picker"
                      type="button"
                      title="Text Color"
                      onClick={(e) => handleToggleColorPicker(e, 'text')}
                    >
                      <span className="color-indicator" style={{ backgroundColor: (editor && editor.getAttributes('textColor').color) || '#000000' }} />
                      <span style={{ fontWeight: 'bold' }}>A</span>
                    </button>
                    {activeColorPicker === 'text' && (
                      <div
                        className="color-dropdown"
                        style={{
                          position: 'fixed',
                          top: `${pickerPosition.top}px`,
                          left: `${pickerPosition.left}px`,
                          display: 'grid',
                          zIndex: 9999
                        }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {Object.entries(TEXT_COLORS).map(([name, hex]) => (
                          <button
                            key={name}
                            type="button"
                            onClick={() => {
                              if (editor) {
                                editor.chain().focus().setTextColor(hex).run()
                              }
                              setActiveColorPicker(null)
                            }}
                            className="color-swatch"
                            style={{ backgroundColor: hex }}
                            title={name}
                          />
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            if (editor) {
                              editor.chain().focus().unsetTextColor().run()
                            }
                            setActiveColorPicker(null)
                          }}
                          className="clear-swatch"
                        >
                          Reset
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="picker-wrapper">
                    <button
                      className="btn-picker"
                      type="button"
                      title="Highlight Color"
                      onClick={(e) => handleToggleColorPicker(e, 'highlight')}
                    >
                      <span className="highlight-indicator" style={{ backgroundColor: (editor && editor.getAttributes('textHighlight').color) || 'transparent' }} />
                      <span style={{ fontWeight: 'bold' }}>H</span>
                    </button>
                    {activeColorPicker === 'highlight' && (
                      <div
                        className="color-dropdown"
                        style={{
                          position: 'fixed',
                          top: `${pickerPosition.top}px`,
                          left: `${pickerPosition.left}px`,
                          display: 'grid',
                          zIndex: 9999
                        }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {Object.entries(HIGHLIGHT_COLORS).map(([name, hex]) => (
                          <button
                            key={name}
                            type="button"
                            onClick={() => {
                              if (editor) {
                                editor.chain().focus().setTextHighlight(hex).run()
                              }
                              setActiveColorPicker(null)
                            }}
                            className="color-swatch"
                            style={{ backgroundColor: hex }}
                            title={name}
                          />
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            if (editor) {
                              editor.chain().focus().unsetTextHighlight().run()
                            }
                            setActiveColorPicker(null)
                          }}
                          className="clear-swatch"
                        >
                          Reset
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="ribbon-panel-label">Font</div>
            </div>

            {/* Panel 3: Paragraph */}
            <div className="ribbon-panel">
              <div className="ribbon-panel-content">
                <button
                  onClick={() => editor && editor.chain().focus().updateAttributes('paragraph', { align: 'left' }).updateAttributes('heading', { align: 'left' }).run()}
                  className={`btn-format ${editor && (editor.isActive('paragraph', { align: 'left' }) || editor.isActive('heading', { align: 'left' })) ? 'is-active' : ''}`}
                  title="Align Left"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <line x1="17" y1="10" x2="3" y2="10"></line>
                    <line x1="21" y1="6" x2="3" y2="6"></line>
                    <line x1="21" y1="14" x2="3" y2="14"></line>
                    <line x1="17" y1="18" x2="3" y2="18"></line>
                  </svg>
                </button>
                <button
                  onClick={() => editor && editor.chain().focus().updateAttributes('paragraph', { align: 'center' }).updateAttributes('heading', { align: 'center' }).run()}
                  className={`btn-format ${editor && (editor.isActive('paragraph', { align: 'center' }) || editor.isActive('heading', { align: 'center' })) ? 'is-active' : ''}`}
                  title="Align Center"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <line x1="18" y1="10" x2="6" y2="10"></line>
                    <line x1="21" y1="6" x2="3" y2="6"></line>
                    <line x1="21" y1="14" x2="3" y2="14"></line>
                    <line x1="18" y1="18" x2="6" y2="18"></line>
                  </svg>
                </button>
                <button
                  onClick={() => editor && editor.chain().focus().updateAttributes('paragraph', { align: 'right' }).updateAttributes('heading', { align: 'right' }).run()}
                  className={`btn-format ${editor && (editor.isActive('paragraph', { align: 'right' }) || editor.isActive('heading', { align: 'right' })) ? 'is-active' : ''}`}
                  title="Align Right"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <line x1="21" y1="10" x2="7" y2="10"></line>
                    <line x1="21" y1="6" x2="3" y2="6"></line>
                    <line x1="21" y1="14" x2="3" y2="14"></line>
                    <line x1="21" y1="18" x2="7" y2="18"></line>
                  </svg>
                </button>

                <div className="toolbar-divider" />

                <button
                  onClick={() => editor && editor.chain().focus().toggleBulletList().run()}
                  className={`btn-format ${editor && editor.isActive('bulletList') ? 'is-active' : ''}`}
                  title="Bullet List"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <line x1="9" y1="6" x2="20" y2="6"></line>
                    <line x1="9" y1="12" x2="20" y2="12"></line>
                    <line x1="9" y1="18" x2="20" y2="18"></line>
                    <circle cx="4" cy="6" r="1.5"></circle>
                    <circle cx="4" cy="12" r="1.5"></circle>
                    <circle cx="4" cy="18" r="1.5"></circle>
                  </svg>
                </button>
                <button
                  onClick={() => editor && editor.chain().focus().toggleOrderedList().run()}
                  className={`btn-format ${editor && editor.isActive('orderedList') ? 'is-active' : ''}`}
                  title="Numbered List"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <line x1="10" y1="6" x2="21" y2="6"></line>
                    <line x1="10" y1="12" x2="21" y2="12"></line>
                    <line x1="10" y1="18" x2="21" y2="18"></line>
                    <path d="M4 6h1v4"></path>
                    <path d="M4 10h2"></path>
                    <path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"></path>
                  </svg>
                </button>
              </div>
              <div className="ribbon-panel-label">Paragraph</div>
            </div>

            {/* Panel 4: AI Tools */}
            <div className="ribbon-panel">
              <div className="ribbon-panel-content">
                <button
                  onClick={togglePane}
                  className={`btn-image-import ${isPaneOpen ? 'is-active' : ''}`}
                  title="Import math equations from image via Groq"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="btn-icon">
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                    <circle cx="8.5" cy="8.5" r="1.5"></circle>
                    <polyline points="21 15 16 10 5 21"></polyline>
                  </svg>
                  <span>Import from Image</span>
                </button>
              </div>
              <div className="ribbon-panel-label">AI Tools</div>
            </div>
          </>
        )}

        {/* 3. INSERT TAB PANELS */}
        {activeRibbonTab === 'insert' && (
          <>
            {/* Panel 1: Pages */}
            <div className="ribbon-panel">
              <div className="ribbon-panel-content">
                <button
                  onClick={handleAddPage}
                  className="btn-word-icon"
                  title="Add a new page at the end of the document"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                    <line x1="12" y1="11" x2="12" y2="17" />
                    <line x1="9" y1="14" x2="15" y2="14" />
                  </svg>
                  <span>Add Page</span>
                </button>
              </div>
              <div className="ribbon-panel-label">Pages</div>
            </div>

            {/* Panel 2: Media */}
            <div className="ribbon-panel">
              <div className="ribbon-panel-content">
                <div style={{ position: 'relative' }} onClick={(e) => e.stopPropagation()}>
                  <button
                    onClick={() => {
                      setIsShapesMenuOpen(false)
                      setIsImageMenuOpen(prev => !prev)
                    }}
                    className="btn-word-icon"
                    title="Insert image"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <rect x="3" y="3" width="18" height="18" rx="2" />
                      <circle cx="8.5" cy="8.5" r="1.5" />
                      <polyline points="21 15 16 10 5 21" />
                    </svg>
                    <span>Pictures</span>
                  </button>
                  {isImageMenuOpen && (
                    <div className="dropdown-popover-animate" style={{ position: 'absolute', top: '56px', left: 0, background: '#fff', border: '1px solid #d1d5db', borderRadius: '4px', boxShadow: '0 8px 18px rgba(0,0,0,0.12)', minWidth: '180px', zIndex: 9999, padding: '4px', display: 'flex', flexDirection: 'column' }}>
                      <button
                        className="dropdown-item-btn"
                        onClick={() => {
                          setIsImageMenuOpen(false)
                          imageInsertInputRef.current?.click()
                        }}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ pointerEvents: 'none' }}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></svg>
                        <span style={{ pointerEvents: 'none' }}>From File...</span>
                      </button>
                      <button
                        className="dropdown-item-btn"
                        onClick={async () => {
                          setIsImageMenuOpen(false)
                          await insertImageFromClipboard()
                        }}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ pointerEvents: 'none' }}><path d="M16 4H8a2 2 0 0 0-2 2v12" /><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M12 13h4" /><path d="M12 16h6" /></svg>
                        <span style={{ pointerEvents: 'none' }}>From Clipboard</span>
                      </button>
                    </div>
                  )}
                </div>
                <input
                  ref={imageInsertInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (!file) return
                    const url = URL.createObjectURL(file)
                    pushCanvasHistory()
                    setInsertedImages(prev => [...prev, { id: `img-${Date.now()}`, src: url, x: 120, y: 120, w: 220, h: 150 }])
                    e.target.value = ''
                  }}
                />

                <div style={{ position: 'relative' }} onClick={(e) => e.stopPropagation()}>
                  <button
                    onClick={() => {
                      setIsImageMenuOpen(false)
                      setIsShapesMenuOpen(prev => !prev)
                    }}
                    className={`btn-word-icon ${drawMode ? 'is-active' : ''}`}
                    title="Draw shapes on the canvas"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <rect x="3" y="10" width="8" height="8" />
                      <circle cx="17" cy="7" r="4" />
                      <polyline points="3 3 10 3 6.5 9" />
                    </svg>
                    <span>Shapes</span>
                  </button>
                  {isShapesMenuOpen && (
                    <div className="dropdown-popover-animate" style={{ position: 'absolute', top: '56px', left: 0, background: '#fff', border: '1px solid #d1d5db', borderRadius: '6px', boxShadow: '0 10px 22px rgba(0,0,0,0.12)', width: '240px', zIndex: 9999, padding: '12px', display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: '8px' }}>
                      {['rectangle', 'circle', 'triangle', 'line'].map(shapeType => (
                        <button
                          key={shapeType}
                          className={`shape-item-btn ${drawMode === shapeType ? 'is-active' : ''}`}
                          title={shapeType[0].toUpperCase() + shapeType.slice(1)}
                          onClick={() => {
                            setDrawMode(shapeType)
                            setIsShapesMenuOpen(false)
                          }}
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ width: '28px', height: '28px', pointerEvents: 'none' }}>
                            {shapeType === 'rectangle' && <rect x="3" y="5" width="18" height="14" rx="2" />}
                            {shapeType === 'circle' && <circle cx="12" cy="12" r="9" />}
                            {shapeType === 'triangle' && <polygon points="12,3 3,21 21,21" />}
                            {shapeType === 'line' && <line x1="4" y1="20" x2="20" y2="4" />}
                          </svg>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div className="ribbon-panel-label">Media</div>
            </div>

            {/* Panel 3: Text Boxes */}
            <div className="ribbon-panel">
              <div className="ribbon-panel-content">
                <button
                  onClick={() => insertTextBox()}
                  className="btn-word-icon"
                  title="Insert a floating text box on the canvas"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <rect x="3" y="3" width="18" height="18" rx="2" />
                    <line x1="8" y1="8" x2="16" y2="8" />
                    <line x1="8" y1="12" x2="14" y2="12" />
                    <line x1="8" y1="16" x2="12" y2="16" />
                  </svg>
                  <span>Text Box</span>
                </button>
              </div>
              <div className="ribbon-panel-label">Text Boxes</div>
            </div>

            {/* Panel 4: Math Templates */}
            <div className="ribbon-panel">
              <div className="ribbon-panel-content">
                {MATH_TEMPLATES.map((tmpl, idx) => (
                  <button
                    key={idx}
                    onClick={() => insertTemplate(tmpl.latex)}
                    className="btn-quill-template"
                    title={`Insert ${tmpl.label}`}
                  >
                    <span className="tmpl-icon">{tmpl.icon}</span>
                  </button>
                ))}
              </div>
              <div className="ribbon-panel-label">Math Symbols</div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
