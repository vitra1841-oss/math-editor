import React, { useState, useEffect } from 'react'
import html2canvas from 'html2canvas'
import { jsPDF } from 'jspdf'
import {
  PAGE_WIDTH_PX,
  PAGE_HEIGHT_PX,
  CM_PX,
  roundCm,
} from '../constants/layout.js'
import { saveSetting, loadSetting } from '../db/workspaces.js'

const MATH_TEMPLATES = [
  {
    label: 'Fraction',
    latex: '__cmd__:\\frac',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path stroke="none" d="M0 0h24v24H0z" fill="none" />
        {/* small x top-left */}
        <path d="M3 4l5 5" />
        <path d="M8 4l-5 5" />
        {/* diagonal slash */}
        <path d="M18 4l-13 16" />
        {/* small y bottom-right: two arms + stem */}
        <path d="M14 15l2.5 3.5" />
        <path d="M19 15l-2.5 3.5" />
        <path d="M16.5 18.5l0 3" />
      </svg>
    )
  },
  {
    label: 'Square Root',
    latex: '__cmd__:\\sqrt',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path stroke="none" d="M0 0h24v24H0z" fill="none" />
        {/* radical symbol */}
        <path d="M2 13l3 0l3 7l3.5 -18l12 0" />
        {/* x under radical – consistent crossing diagonals */}
        <path d="M14 10l5 6" />
        <path d="M19 10l-5 6" />
      </svg>
    )
  },
  {
    label: 'Power',
    latex: '__cmd__:^',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path stroke="none" d="M0 0h24v24H0z" fill="none" />
        {/* x – main left area, consistent crossing diagonals */}
        <path d="M3 10l7 7" />
        <path d="M10 10l-7 7" />
        {/* y – superscript top-right, small V + stem */}
        <path d="M15 3l3 4" />
        <path d="M21 3l-3 4" />
        <path d="M18 7l0 4" />
      </svg>
    )
  },
  {
    label: 'Subscript',
    latex: '__cmd__:_',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path stroke="none" d="M0 0h24v24H0z" fill="none" />
        {/* x – main left area, same style as power */}
        <path d="M3 7l7 7" />
        <path d="M10 7l-7 7" />
        {/* y – subscript bottom-right, small V + stem */}
        <path d="M15 14l3 4" />
        <path d="M21 14l-3 4" />
        <path d="M18 18l0 4" />
      </svg>
    )
  },
  {
    label: 'Sum',
    latex: '__cmd__:\\sum',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path stroke="none" d="M0 0h24v24H0z" fill="none" />
        <path d="M18 16v2a1 1 0 0 1 -1 1h-11l6 -7l-6 -7h11a1 1 0 0 1 1 1v2" />
      </svg>
    )
  },
  {
    label: 'Integral',
    latex: '__cmd__:\\int',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path stroke="none" d="M0 0h24v24H0z" fill="none" />
        <path d="M3 19a2 2 0 0 0 2 2c2 0 2 -4 3 -9s1 -9 3 -9a2 2 0 0 1 2 2" />
        <path d="M14 12l6 6" />
        <path d="M14 18l6 -6" />
      </svg>
    )
  },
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
  selectedIds,
  alignElements,
}) {
  const [activeRibbonTab, setActiveRibbonTab] = useState('home')
  const [isImageMenuOpen, setIsImageMenuOpen] = useState(false)
  const [isShapesMenuOpen, setIsShapesMenuOpen] = useState(false)
  const [isFontSizeDropdownOpen, setIsFontSizeDropdownOpen] = useState(false)
  const [fontSizeInputValue, setFontSizeInputValue] = useState(null)
  const [isAlignDropdownOpen, setIsAlignDropdownOpen] = useState(false)

  // ── BYOK state ──────────────────────────────────────────────────────────
  const [llmProvider, setLlmProvider] = useState('gemini')
  const [apiKey, setApiKey] = useState('')
  const [showKeyInput, setShowKeyInput] = useState(true)

  useEffect(() => {
    const initSettings = async () => {
      const storedProvider = await loadSetting('llm_provider') || 'gemini'
      setLlmProvider(storedProvider)
      const storedKey = await loadSetting(`llm_api_key_${storedProvider}`) || ''
      setApiKey(storedKey)
      setShowKeyInput(!storedKey)
    }
    initSettings()
  }, [])

  useEffect(() => {
    const syncProvider = async () => {
      const storedKey = await loadSetting(`llm_api_key_${llmProvider}`) || ''
      setApiKey(storedKey)
      setShowKeyInput(!storedKey)
      await saveSetting('llm_provider', llmProvider)
    }
    syncProvider()
  }, [llmProvider])

  const saveApiKey = async () => {
    await saveSetting(`llm_api_key_${llmProvider}`, apiKey)
    setShowKeyInput(false)
  }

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
      setIsAlignDropdownOpen(false)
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
              document.title = workspaceTitle || 'document';
              
              const canvasEl = document.querySelector('.editor-canvas-wrapper');
              if (!canvasEl) return;

              // ── XỬ LÝ SHIFT CÁC ĐỐI TƯỢNG ABSOLUTE KHI IN ──────────────────
              // Trong editor, stride là 1143px (1123px page + 20px gap).
              // Khi in, gap 20px bị loại bỏ nên stride thực tế là 1123px.
              // Chúng ta cần dịch chuyển các đối tượng lên trên 20px mỗi trang để khớp với text.
              const absoluteEls = canvasEl.querySelectorAll(':scope > *:not(.page-editor-container)');
              const originalPositions = new Map();

              absoluteEls.forEach(el => {
                const top = parseFloat(el.style.top);
                if (!isNaN(top)) {
                  const pageIndex = Math.floor(top / 1143);
                  if (pageIndex > 0) {
                    originalPositions.set(el, el.style.top);
                    el.style.top = `${top - (pageIndex * 20)}px`;
                  }
                }
              });

              // Thêm style tạm thời để xử lý layout in ấn
              const style = document.createElement('style');
              style.innerHTML = `
                @media print {
                  @page {
                    size: A4;
                    margin: 0;
                  }
                  .page-editor-container {
                    background-image: none !important;
                    height: auto !important;
                    box-shadow: none !important;
                    padding: 0 !important;
                  }
                  /* ProseMirror đã có padding-left: 75.6px (2cm) và các lề khác 37.8px (1cm) */
                  .page-gap-widget {
                    margin-bottom: -20px !important;
                    visibility: hidden !important;
                    /* Không sử dụng page-break-after: always ở đây để widget có thể tự nhiên 
                       trải dài qua break, cung cấp margin-bottom của trang trước và margin-top của trang sau */
                  }
                  .editor-canvas-wrapper {
                    gap: 0 !important;
                    margin: 0 !important;
                    padding: 0 !important;
                  }
                }
              `;
              document.head.appendChild(style);
              
              window.print();
              
              // Khôi phục lại trạng thái cũ
              document.head.removeChild(style);
              originalPositions.forEach((oldTop, el) => {
                el.style.top = oldTop;
              });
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
                // Sử dụng scale: 2 để đảm bảo độ nét cao khi export
                const canvas = await html2canvas(canvasEl, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
                const imgData = canvas.toDataURL('image/jpeg', 1.0);
                
                // A4 chuẩn: 210mm x 297mm
                const pdf = new jsPDF('p', 'mm', 'a4');
                
                const PAGE_HEIGHT_PX = 1123; // ~297mm
                const PAGE_GAP_PX = 20;
                const STRIDE_PX = PAGE_HEIGHT_PX + PAGE_GAP_PX; // 1143px
                
                // Tỷ lệ chuyển đổi mm sang px dựa trên chiều rộng A4 (210mm / 794px)
                const mmPerPx = 210 / 794;
                
                const imgWidthMm = 210;
                const totalImgHeightMm = (canvas.height * imgWidthMm) / canvas.width;
                
                // Tính số trang dựa trên chiều cao thực tế của editor container
                const totalPages = Math.ceil((canvasEl.offsetHeight + PAGE_GAP_PX) / STRIDE_PX);
                
                for (let i = 0; i < totalPages; i++) {
                  if (i > 0) pdf.addPage();
                  // Vị trí Y của ảnh trên mỗi trang PDF:
                  // Chúng ta skip chính xác 1143px (Stride) để sang trang tiếp theo,
                  // nhưng mỗi trang PDF chỉ hiển thị 1123px (A4 Height), 
                  // do đó 20px gap sẽ bị loại bỏ hoàn toàn.
                  const positionYMm = -(i * STRIDE_PX * mmPerPx);
                  pdf.addImage(imgData, 'JPEG', 0, positionYMm, imgWidthMm, totalImgHeightMm, undefined, 'FAST');
                }
                
                pdf.save(`${workspaceTitle || 'document'}.pdf`);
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
          <>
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
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon icon-tabler icons-tabler-outline icon-tabler-file-plus">
                    <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                    <path d="M14 3v4a1 1 0 0 0 1 1h4" />
                    <path d="M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2" />
                    <path d="M12 11l0 6" />
                    <path d="M9 14l6 0" />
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
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon icon-tabler icons-tabler-outline icon-tabler-trash">
                    <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                    <path d="M4 7l16 0" />
                    <path d="M10 11l0 6" />
                    <path d="M14 11l0 6" />
                    <path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12" />
                    <path d="M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3" />
                  </svg>
                  <span>Delete</span>
                </button>
              </div>
              <div className="ribbon-panel-label">Document Management</div>
            </div>

            <div className="ribbon-panel">
              <div className="ribbon-panel-content" style={{ gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ fontSize: '11px', fontWeight: '600', color: '#4b5563' }}>Provider:</span>
                  <select
                    value={llmProvider}
                    onChange={(e) => setLlmProvider(e.target.value)}
                    disabled={!showKeyInput}
                    className="select-format"
                    style={{ width: '100px', height: '28px', fontSize: '11px', padding: '0 4px', opacity: showKeyInput ? 1 : 0.7 }}
                  >
                    <option value="gemini">Gemini</option>
                    <option value="groq">Groq</option>
                  </select>
                </div>
                
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ fontSize: '11px', fontWeight: '600', color: '#4b5563' }}>API Key:</span>
                  {showKeyInput ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <input
                        type="password"
                        value={apiKey}
                        onChange={(e) => setApiKey(e.target.value)}
                        className="input-font-name"
                        style={{ width: '140px', height: '28px', fontSize: '11px', padding: '0 8px' }}
                        placeholder="Paste your key here"
                      />
                      <button 
                        onClick={saveApiKey}
                        style={{ background: '#10b981', color: '#fff', border: 'none', borderRadius: '4px', padding: '4px 10px', fontSize: '11px', cursor: 'pointer', fontWeight: '600' }}
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '11px', color: '#6b7280', letterSpacing: '2px' }}>••••••••••••</span>
                      <button 
                        onClick={() => setShowKeyInput(true)}
                        style={{ background: '#f3f4f6', color: '#374151', border: '1px solid #d1d5db', borderRadius: '4px', padding: '4px 10px', fontSize: '11px', cursor: 'pointer', fontWeight: '600' }}
                      >
                        Change
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <div className="ribbon-panel-label">AI Keys</div>
            </div>
          </>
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
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon icon-tabler icons-tabler-outline icon-tabler-arrow-back-up">
                    <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                    <path d="M9 14l-4 -4l4 -4" />
                    <path d="M5 10h11a4 4 0 1 1 0 8h-1" />
                  </svg>
                </button>
                <button
                  onClick={performRedo}
                  disabled={!canRedo}
                  className="btn-format"
                  title="Redo (Ctrl+Y)"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon icon-tabler icons-tabler-outline icon-tabler-arrow-back-up" style={{ transform: 'scaleX(-1)' }}>
                    <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                    <path d="M9 14l-4 -4l4 -4" />
                    <path d="M5 10h11a4 4 0 1 1 0 8h-1" />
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
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => editor && editor.chain().focus().toggleBold().run()}
                    className={`btn-format ${editor && editor.isActive('bold') ? 'is-active' : ''}`}
                    title="Bold"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon icon-tabler icons-tabler-outline icon-tabler-bold">
                      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                      <path d="M7 5h6a3.5 3.5 0 0 1 0 7h-6l0 -7" />
                      <path d="M13 12h1a3.5 3.5 0 0 1 0 7h-7v-7" />
                    </svg>
                  </button>
                  <button
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => editor && editor.chain().focus().toggleItalic().run()}
                    className={`btn-format ${editor && editor.isActive('italic') ? 'is-active' : ''}`}
                    title="Italic"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon icon-tabler icons-tabler-outline icon-tabler-italic">
                      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                      <path d="M11 5l6 0" />
                      <path d="M7 19l6 0" />
                      <path d="M14 5l-4 14" />
                    </svg>
                  </button>
                  <button
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => editor && editor.chain().focus().toggleMark('customUnderline').run()}
                    className={`btn-format ${editor && editor.isActive('customUnderline') ? 'is-active' : ''}`}
                    title="Underline"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon icon-tabler icons-tabler-outline icon-tabler-underline">
                      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                      <path d="M7 5v5a5 5 0 0 0 10 0v-5" />
                      <path d="M5 19h14" />
                    </svg>
                  </button>
                  <button
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => editor && editor.chain().focus().toggleStrike().run()}
                    className={`btn-format ${editor && editor.isActive('strike') ? 'is-active' : ''}`}
                    title="Strikethrough"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon icon-tabler icons-tabler-outline icon-tabler-strikethrough">
                      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                      <path d="M5 12l14 0" />
                      <path d="M16 6.5a4 2 0 0 0 -4 -1.5h-1a3.5 3.5 0 0 0 0 7h2a3.5 3.5 0 0 1 0 7h-1.5a4 2 0 0 1 -4 -1.5" />
                    </svg>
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
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon icon-tabler icons-tabler-outline icon-tabler-font-increase">
                    <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                    {/* Letter A */}
                    <path d="M6 18l5 -13l5 13" />
                    <path d="M8.5 13h5" />
                    {/* Up arrow */}
                    <path d="M19 8l2 -2l2 2" />
                    <path d="M21 6l0 6" />
                  </svg>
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
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon icon-tabler icons-tabler-outline icon-tabler-font-decrease" style={{ transform: 'scale(0.72)', transformOrigin: 'center' }}>
                    <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                    {/* Letter A */}
                    <path d="M6 18l5 -13l5 13" />
                    <path d="M8.5 13h5" />
                    {/* Down arrow */}
                    <path d="M19 10l2 2l2 -2" />
                    <path d="M21 6l0 6" />
                  </svg>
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
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => editor && editor.chain().focus().updateAttributes('paragraph', { align: 'left' }).updateAttributes('heading', { align: 'left' }).run()}
                  className={`btn-format ${editor && (editor.isActive({ align: 'left' }) || (!editor.isActive({ align: 'center' }) && !editor.isActive({ align: 'right' }))) ? 'is-active' : ''}`}
                  title="Align Left"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon icon-tabler icons-tabler-outline icon-tabler-align-left">
                    <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                    <path d="M4 6l16 0" />
                    <path d="M4 12l10 0" />
                    <path d="M4 18l14 0" />
                  </svg>
                </button>
                <button
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => editor && editor.chain().focus().updateAttributes('paragraph', { align: 'center' }).updateAttributes('heading', { align: 'center' }).run()}
                  className={`btn-format ${editor && editor.isActive({ align: 'center' }) ? 'is-active' : ''}`}
                  title="Align Center"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon icon-tabler icons-tabler-outline icon-tabler-align-center">
                    <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                    <path d="M4 6l16 0" />
                    <path d="M8 12l8 0" />
                    <path d="M6 18l12 0" />
                  </svg>
                </button>
                <button
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => editor && editor.chain().focus().updateAttributes('paragraph', { align: 'right' }).updateAttributes('heading', { align: 'right' }).run()}
                  className={`btn-format ${editor && editor.isActive({ align: 'right' }) ? 'is-active' : ''}`}
                  title="Align Right"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon icon-tabler icons-tabler-outline icon-tabler-align-right">
                    <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                    <path d="M4 6l16 0" />
                    <path d="M10 12l10 0" />
                    <path d="M6 18l14 0" />
                  </svg>
                </button>
                <div className="toolbar-divider" />

                <button
                  onClick={() => editor && editor.chain().focus().toggleBulletList().run()}
                  className={`btn-format ${editor && editor.isActive('bulletList') ? 'is-active' : ''}`}
                  title="Bullet List"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon icon-tabler icons-tabler-outline icon-tabler-list">
                    <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                    <path d="M10 6l10 0" />
                    <path d="M10 12l10 0" />
                    <path d="M10 18l10 0" />
                    <circle cx="5" cy="6" r="1" fill="currentColor" />
                    <circle cx="5" cy="12" r="1" fill="currentColor" />
                    <circle cx="5" cy="18" r="1" fill="currentColor" />
                  </svg>

                </button>
                <button
                  onClick={() => editor && editor.chain().focus().toggleOrderedList().run()}
                  className={`btn-format ${editor && editor.isActive('orderedList') ? 'is-active' : ''}`}
                  title="Numbered List"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="square" strokeLinejoin="miter" className="icon icon-tabler icons-tabler-outline icon-tabler-list-numbers">
                    <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                    <path d="M10 6l10 0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M10 12l10 0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M10 18l10 0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M4 4h1v4M3 4h1" />
                    <path d="M3 10h3v2H3v2h3" />
                    <path d="M3 16h3v4H3 M3 18h3" />
                  </svg>
                </button>
              </div>
              <div className="ribbon-panel-label">Paragraph</div>
            </div>

            {/* Panel 4: Align */}
            <div className="ribbon-panel">
              <div className="ribbon-panel-content">
                <div style={{ position: 'relative' }} onClick={(e) => e.stopPropagation()}>
                  <button
                    onClick={() => setIsAlignDropdownOpen(prev => !prev)}
                    className="btn-format"
                    disabled={selectedIds.length < 2}
                    title="Align selected elements"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                      <path d="M12 4l0 5" />
                      <path d="M12 15l0 5" />
                      <path d="M6 11a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v2a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2l0 -2" />
                    </svg>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ width: '10px', height: '10px', marginLeft: '2px' }}>
                      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                      <path d="M6 9l6 6l6 -6" />
                    </svg>
                  </button>
                  {isAlignDropdownOpen && (
                    <div className="dropdown-popover-animate" style={{ position: 'absolute', top: '36px', left: 0, background: '#fff', border: '1px solid #d1d5db', borderRadius: '4px', boxShadow: '0 8px 18px rgba(0,0,0,0.12)', minWidth: '140px', zIndex: 9999, padding: '4px', display: 'flex', flexDirection: 'column' }}>
                      <button
                        className="dropdown-item-btn"
                        onClick={() => { alignElements('left'); setIsAlignDropdownOpen(false) }}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ pointerEvents: 'none' }}>
                          <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                          <path d="M4 4l0 16" />
                          <path d="M8 11a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v2a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2l0 -2" />
                        </svg>
                        <span style={{ pointerEvents: 'none' }}>Align Left</span>
                      </button>
                      <button
                        className="dropdown-item-btn"
                        onClick={() => { alignElements('center'); setIsAlignDropdownOpen(false) }}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ pointerEvents: 'none' }}>
                          <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                          <path d="M12 4l0 5" />
                          <path d="M12 15l0 5" />
                          <path d="M6 11a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v2a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2l0 -2" />
                        </svg>
                        <span style={{ pointerEvents: 'none' }}>Align Center</span>
                      </button>
                      <button
                        className="dropdown-item-btn"
                        onClick={() => { alignElements('right'); setIsAlignDropdownOpen(false) }}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ pointerEvents: 'none' }}>
                          <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                          <path d="M20 4l0 16" />
                          <path d="M4 11a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v2a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2l0 -2" />
                        </svg>
                        <span style={{ pointerEvents: 'none' }}>Align Right</span>
                      </button>
                      <div className="ctx-separator" />
                      <button
                        className="dropdown-item-btn"
                        onClick={() => { alignElements('top'); setIsAlignDropdownOpen(false) }}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ pointerEvents: 'none' }}>
                          <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                          <path d="M4 4l16 0" />
                          <path d="M9 10a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-2a2 2 0 0 1 -2 -2l0 -8" />
                        </svg>
                        <span style={{ pointerEvents: 'none' }}>Align Top</span>
                      </button>
                      <button
                        className="dropdown-item-btn"
                        onClick={() => { alignElements('middle'); setIsAlignDropdownOpen(false) }}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ pointerEvents: 'none' }}>
                          <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                          <path d="M4 12l5 0" />
                          <path d="M15 12l5 0" />
                          <path d="M9 8a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-2a2 2 0 0 1 -2 -2l0 -8" />
                        </svg>
                        <span style={{ pointerEvents: 'none' }}>Align Middle</span>
                      </button>
                      <button
                        className="dropdown-item-btn"
                        onClick={() => { alignElements('bottom'); setIsAlignDropdownOpen(false) }}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ pointerEvents: 'none' }}>
                          <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                          <path d="M4 20l16 0" />
                          <path d="M9 6a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-2a2 2 0 0 1 -2 -2l0 -8" />
                        </svg>
                        <span style={{ pointerEvents: 'none' }}>Align Bottom</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <div className="ribbon-panel-label">Align</div>
            </div>

            {/* Panel 5: AI Tools */}
            <div className="ribbon-panel">
              <div className="ribbon-panel-content">
                <button
                  onClick={togglePane}
                  className={`btn-image-import ${isPaneOpen ? 'is-active' : ''}`}
                  title="Import math equations from image via Groq"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon icon-tabler icons-tabler-outline icon-tabler-photo">
                    <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                    <path d="M15 8h.01" />
                    <path d="M3 6a3 3 0 0 1 3 -3h12a3 3 0 0 1 3 3v12a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3v-12" />
                    <path d="M3 16l5 -5c.928 -.893 2.072 -.893 3 0l5 5" />
                    <path d="M14 14l1 -1c.928 -.893 2.072 -.893 3 0l3 3" />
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
                  className="btn-format"
                  title="Add a new page at the end of the document"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon icon-tabler icons-tabler-outline icon-tabler-file-plus">
                    <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                    <path d="M14 3v4a1 1 0 0 0 1 1h4" />
                    <path d="M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2" />
                    <path d="M12 11l0 6" />
                    <path d="M9 14l6 0" />
                  </svg>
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
                    className="btn-format"
                    title="Insert image"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon icon-tabler icons-tabler-outline icon-tabler-photo">
                      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                      <path d="M15 8h.01" />
                      <path d="M3 6a3 3 0 0 1 3 -3h12a3 3 0 0 1 3 3v12a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3v-12" />
                      <path d="M3 16l5 -5c.928 -.893 2.072 -.893 3 0l5 5" />
                      <path d="M14 14l1 -1c.928 -.893 2.072 -.893 3 0l3 3" />
                    </svg>
                  </button>
                  {isImageMenuOpen && (
                    <div className="dropdown-popover-animate" style={{ position: 'absolute', top: '36px', left: 0, background: '#fff', border: '1px solid #d1d5db', borderRadius: '4px', boxShadow: '0 8px 18px rgba(0,0,0,0.12)', minWidth: '180px', zIndex: 9999, padding: '4px', display: 'flex', flexDirection: 'column' }}>
                      <button
                        className="dropdown-item-btn"
                        onClick={() => {
                          setIsImageMenuOpen(false)
                          imageInsertInputRef.current?.click()
                        }}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon icon-tabler icons-tabler-outline icon-tabler-file" style={{ pointerEvents: 'none' }}>
                          <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                          <path d="M14 3v4a1 1 0 0 0 1 1h4" />
                          <path d="M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2" />
                        </svg>
                        <span style={{ pointerEvents: 'none' }}>From File...</span>
                      </button>
                      <button
                        className="dropdown-item-btn"
                        onClick={async () => {
                          setIsImageMenuOpen(false)
                          await insertImageFromClipboard()
                        }}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon icon-tabler icons-tabler-outline icon-tabler-clipboard-list" style={{ pointerEvents: 'none' }}>
                          <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                          <path d="M9 5h-2a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-12a2 2 0 0 0 -2 -2h-2" />
                          <path d="M9 5a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2a2 2 0 0 1 -2 2h-2a2 2 0 0 1 -2 -2" />
                          <path d="M9 12l.01 0" />
                          <path d="M13 12l2 0" />
                          <path d="M9 16l.01 0" />
                          <path d="M13 16l2 0" />
                        </svg>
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
                    className={`btn-format ${drawMode ? 'is-active' : ''}`}
                    title="Draw shapes on the canvas"
                  >
                    <svg xmlns="http://w3.org/2000/svg" class="icon icon-tabler icon-tabler-shapes" width="24" height="24" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round">
                      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                      <path d="M12 4l4 7h-8z" />
                      <circle cx="6.5" cy="16.5" r="3.5" />
                      <rect x="14" y="13" width="7" height="7" rx="1" />
                    </svg>

                  </button>
                  {isShapesMenuOpen && (
                    <div className="dropdown-popover-animate" style={{ position: 'absolute', top: '36px', left: 0, background: '#fff', border: '1px solid #d1d5db', borderRadius: '6px', boxShadow: '0 10px 22px rgba(0,0,0,0.12)', width: '240px', zIndex: 9999, padding: '12px', display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: '8px' }}>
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
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ width: '28px', height: '28px', pointerEvents: 'none' }} className={`icon icon-tabler icons-tabler-outline icon-tabler-${shapeType}`}>
                            {shapeType === 'rectangle' && (
                              <>
                                <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                                <path d="M3 7a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v10a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-10" />
                              </>
                            )}
                            {shapeType === 'circle' && (
                              <>
                                <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                                <path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" />
                              </>
                            )}
                            {shapeType === 'triangle' && (
                              <>
                                <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                                <path d="M10.363 3.591l-8.106 13.534a1.914 1.914 0 0 0 1.636 2.871h16.214a1.914 1.914 0 0 0 1.636 -2.87l-8.106 -13.536a1.914 1.914 0 0 0 -3.274 0" />
                              </>
                            )}
                            {shapeType === 'line' && (
                              <>
                                <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                                <path d="M4 19l16 -14" />
                              </>
                            )}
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
                  className="btn-format"
                  title="Insert a floating text box on the canvas"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="icon icon-tabler icons-tabler-outline icon-tabler-text-box">
                    <path stroke="none" d="M0 0h24v24H0z" fill="none" />
                    <path d="M3 5a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2z" />
                    <path d="M7 16l10 0" />
                    <path d="M7 13l10 0" />
                    <path d="M7 10l6 0" />
                  </svg>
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
                    {tmpl.icon}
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
