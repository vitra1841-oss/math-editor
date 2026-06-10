import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react'
import { GoogleGenerativeAI } from '@google/generative-ai'
import {
  PAGE_WIDTH_PX,
  PAGE_HEIGHT_PX,
  CM_PX,
  FIXED_LEFT_PADDING_PX,
  FIXED_RIGHT_PADDING_PX,
  roundCm,
} from './constants/layout.js'
import { normalizeLatex } from './utils/normalizeLatex.js'
import { EditorBridgeProvider } from './context/EditorBridgeProvider.jsx'
import { useWorkspace } from './hooks/useWorkspace.js'
import { useCanvas } from './hooks/useCanvas.js'
import { MemoPageEditor } from './components/PageEditor.jsx'
import { RibbonToolbar } from './components/RibbonToolbar.jsx'
import { ContextMenu } from './components/ContextMenu.jsx'
import { ResizeDialog } from './components/ResizeDialog.jsx'
import { TextBoxShape } from './components/TextBoxShape.jsx'
import './App.css'

/* -------------------------------------------------------------------------
   MAIN COMPONENT
   ------------------------------------------------------------------------- */
export default function App() {
  // ── AI Pane state ──────────────────────────────────────────────────────
  const [isPaneOpen, setIsPaneOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState(null)
  const [imagePreview, setImagePreview] = useState(null)
  const [successCount, setSuccessCount] = useState(null)
  const [lastProcessedFile, setLastProcessedFile] = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef(null)
  const paneRef = useRef(null)

  // ── Editor state ──────────────────────────────────────────────────────
  const [activeEditor, setActiveEditor] = useState(null)
  const [zoomLevel, setZoomLevel] = useState(100)
  const [pageCount, setPageCount] = useState(1)
  const [currentFontFamily, setCurrentFontFamily] = useState('')
  const [currentFontSize, setCurrentFontSize] = useState(16)
  const currentFontFamilyRef = useRef('')
  const currentFontSizeRef = useRef(16)
  const editorRef = useRef(null)
  const canvasDataRef = useRef({ shapesRef: { current: [] }, insertedImagesRef: { current: [] }, textBoxesRef: { current: [] } })
  const onWorkspaceLoadedRef = useRef(null)

  // ── Ruler / Tab state ─────────────────────────────────────────────────
  const horizontalRulerRef = useRef(null)
  const [draggingTabIndex, setDraggingTabIndex] = useState(null)
  const [tabDialog, setTabDialog] = useState({ open: false, index: -1, positionCm: 0, leader: 'none' })

  // ── Canvas hook ──────────────────────────────────────────────────────
  // ── Workspace hook ───────────────────────────────────────────────────
  const workspace = useWorkspace({
    getCanvasData: () => ({ shapes: canvasDataRef.current.shapesRef.current, insertedImages: canvasDataRef.current.insertedImagesRef.current, textBoxes: canvasDataRef.current.textBoxesRef.current }),
    onWorkspaceLoaded: (data) => onWorkspaceLoadedRef.current?.(data),
    editorRef,
  })

  // Use the real workspace ID in canvas (pass it via ref pattern)
  const canvasWithWorkspace = useCanvas({
    currentWorkspaceId: workspace.currentWorkspaceId,
    editor: activeEditor,
    zoomLevel,
    editorsRef: { current: {} }, // compatibility shim
    setActiveEditor,
    activePageId: 'page-1',
  })

  useEffect(() => {
    canvasDataRef.current = canvasWithWorkspace
    onWorkspaceLoadedRef.current = ({ shapes, insertedImages, textBoxes }) => {
      canvasWithWorkspace.setShapes(shapes)
      canvasWithWorkspace.setInsertedImages(insertedImages)
      canvasWithWorkspace.setTextBoxes(textBoxes || [])
    }
  }, [])

  useLayoutEffect(() => {
    canvasDataRef.current = canvasWithWorkspace
    onWorkspaceLoadedRef.current = ({ shapes, insertedImages, textBoxes }) => {
      canvasWithWorkspace.setShapes(shapes)
      canvasWithWorkspace.setInsertedImages(insertedImages)
      canvasWithWorkspace.setTextBoxes(textBoxes || [])
    }
  }, [canvasWithWorkspace])

  // We use canvasWithWorkspace as the authoritative canvas state
  const {
    shapes, setShapes, shapesRef,
    insertedImages, setInsertedImages, insertedImagesRef,
    textBoxes, setTextBoxes, textBoxesRef,
    activeShapeId, setActiveShapeId,
    activeImageId, setActiveImageId,
    activeTextBoxId, setActiveTextBoxId,
    drawMode, setDrawMode,
    cropState, setCropState,
    contextMenu, setContextMenu,
    resizeDialog, setResizeDialog,
    shapeContextMenu, setShapeContextMenu,
    unifiedTimeline, unifiedRedoTimeline,
    clearCanvasSelection, setActiveMathField, clearActiveMathField,
    activeMathFieldRef, contextMenuMathFieldRef, contextMenuMathFieldTextareaRef, contextMenuMathNodePosRef,
    blurAllEditors, getShapeRect, pushCanvasHistory,
    onTextChangeTrack, performUndo, performRedo,
    bringShapeToFront, sendShapeToBack, bringImageToFront, sendImageToBack,
    bringTextBoxToFront, sendTextBoxToBack,
    handleOpenResizeDialog, applyCrop, insertImageFromClipboard,
    handleEditorCopy, handleEditorCut, handleEditorPaste, handleCopyForCanva, handleSelectAll,
    insertTextBox, handleTextBoxMouseDown, handleTextBoxContextMenu, handleTextBoxResizeHandleMouseDown,
    updateTextBoxContent, updateTextBoxStyle,
    imageInsertInputRef,
  } = canvasWithWorkspace

  const {
    content, restoreCounter,
    saveStatus, currentWorkspaceId, setCurrentWorkspaceId,
    workspaceTitle, setWorkspaceTitle, workspacesList,
    isTransitioning, isRestoringRef, workspaceTitleRef,
    triggerAutoSave, handleNewWorkspace, switchWorkspace, deleteCurrentWorkspace,
    onContentChange,
  } = workspace

  // Sync shapes/images/textBoxes triggers auto-save when they change
  useEffect(() => {
    if (!isRestoringRef.current) triggerAutoSave()
  }, [shapes, insertedImages, textBoxes, workspaceTitle])

  const editor = activeEditor
  const hasActiveCanvas = !!(activeShapeId || activeImageId || activeTextBoxId)

  // ── Resolve active editor ─────────────────────────────────────────────
  const resolveEditor = useCallback(() => {
    return editorRef.current ?? activeEditor ?? null
  }, [activeEditor])

  // ── Tab Stops helpers ─────────────────────────────────────────────────
  const getRulerXFromClientX = (clientX) => {
    if (!horizontalRulerRef.current) return null
    const rect = horizontalRulerRef.current.getBoundingClientRect()
    const raw = (clientX - rect.left) / (zoomLevel / 100)
    return Math.min(PAGE_WIDTH_PX, Math.max(0, raw))
  }

  const CONTENT_WIDTH_PX = PAGE_WIDTH_PX - FIXED_LEFT_PADDING_PX - FIXED_RIGHT_PADDING_PX
  const toContentX = (rulerX) => Math.min(CONTENT_WIDTH_PX, Math.max(0, rulerX - FIXED_LEFT_PADDING_PX))
  const toRulerX = (contentX) => FIXED_LEFT_PADDING_PX + contentX

  const currentTabStops = editor && Array.isArray(editor.getAttributes('paragraph')?.tabStops)
    ? editor.getAttributes('paragraph').tabStops
        .map(stop => (typeof stop === 'number'
          ? { positionCm: stop, leader: 'none' }
          : { positionCm: stop?.positionCm, leader: stop?.leader || 'none' }))
        .filter(stop => Number.isFinite(stop.positionCm))
        .sort((a, b) => a.positionCm - b.positionCm)
    : []

  const setParagraphTabStops = (stops) => {
    if (!editor) return
    const normalized = [...stops]
      .map(stop => ({ positionCm: roundCm(Number(stop.positionCm)), leader: stop.leader || 'none' }))
      .filter(stop => Number.isFinite(stop.positionCm))
      .sort((a, b) => a.positionCm - b.positionCm)
    editor.chain().focus().updateAttributes('paragraph', { tabStops: normalized }).run()
  }

  const openTabDialog = (index) => {
    const stop = currentTabStops[index]
    if (!stop) return
    setTabDialog({ open: true, index, positionCm: roundCm(stop.positionCm), leader: stop.leader || 'none' })
  }

  // ── Add page / insert template ─────────────────────────────────────────
  const handleAddPage = () => {
    // Với single-editor: focus cuối tài liệu để "thêm trang" mới
    if (editorRef.current) {
      editorRef.current.chain().focus('end').run()
    }
  }

  const insertTemplate = (latex) => {
    if (!editor) return
    editor.chain().focus().insertEquation({ latex }).run()
  }

  // ── Stable callbacks for MemoPageEditor (single-instance) ─────────────
  const onTextChangeTrackRef = useRef(null)
  onTextChangeTrackRef.current = onTextChangeTrack

  const stableOnEditorReady = useCallback((editorInstance) => {
    editorRef.current = editorInstance
    setActiveEditor(editorInstance)
  }, [])

  const stableOnPageCountChange = useCallback((count) => {
    setPageCount(count)
  }, [])

  const stableOnUpdate = useCallback((json, editorInstance) => {
    onContentChange(json)
    if (editorInstance && editorInstance.can().undo()) {
      if (onTextChangeTrackRef.current) onTextChangeTrackRef.current()
    }
  }, [])

  const stableOnSelectionUpdate = useCallback((editorInstance) => {
    setActiveEditor(editorInstance)

    const family = editorInstance.getAttributes('textStyle').fontFamily || ''
    if (family !== currentFontFamilyRef.current) {
      currentFontFamilyRef.current = family
      setCurrentFontFamily(family)
    }

    const sizeAttr = editorInstance.getAttributes('fontSize').size
    const size = sizeAttr ? parseInt(sizeAttr) : 16
    if (size !== currentFontSizeRef.current) {
      currentFontSizeRef.current = size
      setCurrentFontSize(size)
    }
  }, [])

  const stableOnContextMenu = useCallback((e, editorInstance) => {
    e.preventDefault()
    const inlineWrapper = e.target.closest('.mathquill-inline-wrapper')
    const isMath = !!inlineWrapper ||
      !!e.target.closest('.mathquill-editor-wrapper') ||
      !!e.target.closest('.mathquill-editable-field') ||
      !!e.target.closest('.mathquill-katex-confirmed')

    let latexStr = ''
    if (inlineWrapper) latexStr = inlineWrapper.getAttribute('data-latex') || ''

    if (isMath) {
      contextMenuMathFieldRef.current = activeMathFieldRef.current?.field ?? null
      contextMenuMathFieldTextareaRef.current = activeMathFieldRef.current?.textarea ?? null
      if (editorInstance) {
        const { selection } = editorInstance.state
        contextMenuMathNodePosRef.current = selection.node ? selection.from : null
      } else {
        contextMenuMathNodePosRef.current = null
      }
    } else {
      contextMenuMathFieldRef.current = null
      contextMenuMathFieldTextareaRef.current = null
      contextMenuMathNodePosRef.current = null
    }

    setContextMenu({
      open: true, x: e.clientX, y: e.clientY,
      type: 'editor', targetId: null, editorInstance, isMath, latex: latexStr,
    })
  }, [])

  const closeCtx = () => setContextMenu(prev => ({ ...prev, open: false }))

  // ── Global click/scroll to close menus ───────────────────────────────
  useEffect(() => {
    const handleGlobalClick = () => {
      setContextMenu(prev => prev.open ? { ...prev, open: false } : prev)
    }
    window.addEventListener('click', handleGlobalClick)
    return () => window.removeEventListener('click', handleGlobalClick)
  }, [])

  useEffect(() => {
    const handleScroll = () => {
      setContextMenu(prev => prev.open ? { ...prev, open: false } : prev)
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  // ── Ctrl+Scroll to zoom ───────────────────────────────────────────────
  useEffect(() => {
    const handleGlobalWheel = (e) => {
      if (e.ctrlKey) {
        e.preventDefault()
        if (e.deltaY < 0) setZoomLevel(prev => Math.min(200, prev + 5))
        else setZoomLevel(prev => Math.max(50, prev - 5))
      }
    }
    window.addEventListener('wheel', handleGlobalWheel, { passive: false })
    return () => window.removeEventListener('wheel', handleGlobalWheel)
  }, [])

  // ── Tab dragging ──────────────────────────────────────────────────────
  useEffect(() => {
    if (draggingTabIndex === null) return
    const handleMove = (e) => {
      const x = getRulerXFromClientX(e.clientX)
      if (x === null) return
      const positionCm = toContentX(x) / CM_PX
      const next = [...currentTabStops]
      if (!next[draggingTabIndex]) return
      next[draggingTabIndex] = { ...next[draggingTabIndex], positionCm: roundCm(positionCm) }
      setParagraphTabStops(next)
    }
    const handleUp = (e) => {
      if (horizontalRulerRef.current) {
        const rect = horizontalRulerRef.current.getBoundingClientRect()
        if (e.clientY > rect.bottom + 24) {
          const next = [...currentTabStops]
          next.splice(draggingTabIndex, 1)
          setParagraphTabStops(next)
        }
      }
      setDraggingTabIndex(null)
    }
    window.addEventListener('mousemove', handleMove)
    window.addEventListener('mouseup', handleUp)
    return () => {
      window.removeEventListener('mousemove', handleMove)
      window.removeEventListener('mouseup', handleUp)
    }
  }, [draggingTabIndex, currentTabStops, editor, zoomLevel])

  // ── AI Image processing ───────────────────────────────────────────────
  const fileToBase64 = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = () => resolve(reader.result.split(',')[1])
    reader.onerror = reject
    reader.readAsDataURL(file)
  })

  const processImageFile = async (file) => {
    if (!file) return
    const ocrEditor = resolveEditor()
    if (!ocrEditor) {
      setErrorMsg('Click in the document first, then import an image.')
      return
    }
    setLastProcessedFile(file)
    setImagePreview(URL.createObjectURL(file))
    setSuccessCount(null)
    setErrorMsg(null)
    setIsLoading(true)

    const apiKey = import.meta.env.VITE_API_KEY
    if (!apiKey) { setErrorMsg('API key is not configured in .env'); setIsLoading(false); return }

    const isGroq = apiKey.startsWith('gsk_')
    let items

    try {
      if (isGroq) {
        const base64Data = await fileToBase64(file)
        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: 'meta-llama/llama-4-scout-17b-16e-instruct',
            messages: [{ role: 'user', content: [
              { type: 'text', text: 'Extract all text and math equations from this image in order. Return a JSON array of objects, where each object represents a separate line or paragraph of the document in the image. Follow these rules for the JSON objects: 1) For a line containing only plain text, return: {"text": "plain text content"}. 2) For a line containing both text and a mathematical equation (like "b) Chứng minh: BD.CE = DE^2/4"), return: {"text": "text content before equation", "equations": "LaTeX string of the equation"}. 3) For a line containing only a mathematical equation, return: {"equations": "LaTeX string of the equation"}. Do NOT include LaTeX commands or mathematical formulas inside the "text" field. In the "equations" field, write the formula as a clean LaTeX string. Do NOT wrap it in $, $$, or any LaTeX delimiters. Preserve the exact layout and line breaks of the original image.' },
              { type: 'image_url', image_url: { url: `data:${file.type};base64,${base64Data}` } }
            ]}],
            response_format: { type: 'json_object' }
          })
        })
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}))
          throw new Error(errorData.error?.message || `Groq API error ${response.status}`)
        }
        const data = await response.json()
        const content = data.choices?.[0]?.message?.content
        if (!content) throw new Error('No content returned from Groq API')
        console.log('Raw LLM Response (Groq):', content)
        const parsed = JSON.parse(content)
        // Handle different response structures from Groq
        items = parsed.equations || parsed.items || parsed
        // If parsed is an object with unknown keys, try to find the array
        if (!Array.isArray(items)) {
          const arrayKey = Object.keys(parsed).find(key => Array.isArray(parsed[key]))
          if (arrayKey) items = parsed[arrayKey]
        }
      } else {
        const genAI = new GoogleGenerativeAI(apiKey)
        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash-lite' })
        const imagePart = await new Promise((resolve, reject) => {
          const reader = new FileReader()
          reader.onloadend = () => resolve({ inlineData: { data: reader.result.split(',')[1], mimeType: file.type } })
          reader.onerror = reject
          reader.readAsDataURL(file)
        })
        const result = await model.generateContent(['Extract all text and math equations from this image in order. Return a JSON array of objects, where each object represents a separate line or paragraph of the document in the image. Follow these rules for the JSON objects: 1) For a line containing only plain text, return: {"text": "plain text content"}. 2) For a line containing both text and a mathematical equation (like "b) Chứng minh: BD.CE = DE^2/4"), return: {"text": "text content before equation", "equations": "LaTeX string of the equation"}. 3) For a line containing only a mathematical equation, return: {"equations": "LaTeX string of the equation"}. Do NOT include LaTeX commands or mathematical formulas inside the "text" field. In the "equations" field, write the formula as a clean LaTeX string. Do NOT wrap it in $, $$, or any LaTeX delimiters. Preserve the exact layout and line breaks of the original image. Return only the raw JSON array.', imagePart])
        const responseText = result.response.text()
        console.log('Raw LLM Response (Gemini):', responseText)
        let cleanedText = responseText.trim().replace(/```[a-zA-Z]*\n?/g, '').replace(/```/g, '').trim()
        const arrayMatch = cleanedText.match(/\[[\s\S]*\]/)
        if (arrayMatch) { items = JSON.parse(arrayMatch[0]) }
        else throw new Error('No valid JSON array found in Gemini response.')
      }

      const flatItems = items.flat(Infinity).filter(item => item && typeof item === 'object')
      if (flatItems.length === 0) { setErrorMsg('No content found in image'); return }

      let chain = ocrEditor.chain().focus()
      let insertedCount = 0
      flatItems.forEach((item) => {
        const paragraphNodes = []

        if (item.text) {
          let cleanTextStr = item.text
            .replace(/\$/g, '') // Remove any accidental $ symbols
            .replace(/\\[{}]/g, '') // Remove escaped braces
            .replace(/[{}]/g, '') // Remove remaining braces
            .trim()

          if (cleanTextStr) {
            paragraphNodes.push({
              type: 'text',
              text: cleanTextStr + (item.equations ? ' ' : '') // Add space before equation if exists
            })
          }
        }

        if (item.equations && item.equations.trim()) {
          const cleanedLatex = normalizeLatex(item.equations)
          if (cleanedLatex) {
            paragraphNodes.push({
              type: 'mathQuillEquation',
              attrs: { latex: cleanedLatex }
            })
          }
        }

        if (paragraphNodes.length > 0) {
          chain = chain.insertContent({
            type: 'paragraph',
            content: paragraphNodes
          })
          insertedCount++
        }
      })
      chain.run()
      setSuccessCount(insertedCount)
    } catch (err) {
      console.error(err)
      const errMsg = String(err.message || err).toLowerCase()
      const serviceName = isGroq ? 'Groq' : 'Gemini'
      let friendlyMsg = `An error occurred while analyzing the image via ${serviceName}. Please try again!`
      if (errMsg.includes('503') || errMsg.includes('overloaded')) friendlyMsg = `${serviceName} server is overloaded. Please retry!`
      else if (errMsg.includes('429') || errMsg.includes('quota')) friendlyMsg = 'Rate limit reached. Please wait and try again!'
      else if (errMsg.includes('api key') || errMsg.includes('400')) friendlyMsg = `Invalid ${serviceName} API key. Please check your .env!`
      else if (errMsg.includes('network') || errMsg.includes('fetch')) friendlyMsg = 'Network error. Check your internet connection!'
      else if (err.message) friendlyMsg = `Error: ${err.message}`
      setErrorMsg(friendlyMsg)
    } finally {
      setIsLoading(false)
    }
  }

  // Clipboard paste when pane open
  useEffect(() => {
    if (!isPaneOpen) return
    const handleGlobalPaste = (e) => {
      const items = e.clipboardData?.items
      if (!items) return
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
          const file = items[i].getAsFile()
          if (file) { e.preventDefault(); processImageFile(file) }
          break
        }
      }
    }
    window.addEventListener('paste', handleGlobalPaste)
    return () => window.removeEventListener('paste', handleGlobalPaste)
  }, [isPaneOpen])

  // ── Ruler rendering ───────────────────────────────────────────────────
  const renderRulerTicks = () => {
    const ticks = []
    const totalCM = Math.ceil(PAGE_WIDTH_PX / CM_PX)
    for (let i = 0; i <= totalCM; i++) {
      const x = i * CM_PX
      if (x >= 0 && x <= PAGE_WIDTH_PX) {
        ticks.push(
          <g key={`major-${i}`}>
            <line x1={x} y1="0" x2={x} y2="10" stroke="#9ca3af" strokeWidth="1" />
            <text x={x + 3} y="20" fill="#4b5563" fontSize="9.5" fontFamily="var(--font-sans), sans-serif" fontWeight="500">{i}</text>
          </g>
        )
      }
      const xHalf = x + CM_PX / 2
      if (xHalf >= 0 && xHalf <= PAGE_WIDTH_PX) {
        ticks.push(<line key={`minor-${i}`} x1={xHalf} y1="0" x2={xHalf} y2="6" stroke="#cbcbcb" strokeWidth="1" />)
      }
    }
    return ticks
  }

  const renderTabStopMarker = (stop, index) => {
    const x = toRulerX(stop.positionCm * CM_PX)
    const TRIANGLE_W = 10, TRIANGLE_H = 10
    return (
      <div
        key={`tab-stop-${index}-${stop.positionCm}`}
        style={{ position: 'absolute', left: `${x - TRIANGLE_W}px`, top: '4px', width: `${TRIANGLE_W}px`, height: `${TRIANGLE_H}px`, zIndex: 220, cursor: 'ew-resize' }}
        title={`Left tab: ${stop.positionCm.toFixed(2)} cm`}
        onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); setDraggingTabIndex(index) }}
        onDoubleClick={(e) => { e.preventDefault(); e.stopPropagation(); openTabDialog(index) }}
      >
        <svg width={TRIANGLE_W} height={TRIANGLE_H} viewBox={`0 0 ${TRIANGLE_W} ${TRIANGLE_H}`}>
          <polygon points={`0,0 0,${TRIANGLE_H} ${TRIANGLE_W},${TRIANGLE_H / 2}`} fill="#2563eb" />
        </svg>
      </div>
    )
  }

  const renderVerticalTicks = () => {
    const ticks = []
    const CM_PX_V = 37.8
    const START_Y = 72 + 37.8
    const maxCM = Math.ceil((pageCount * 1103) / CM_PX_V) + 5
    for (let c = -1; c < maxCM; c++) {
      const y = START_Y + c * CM_PX_V
      ticks.push(<g key={`v-major-${c}`}><line x1="0" y1={y} x2="10" y2={y} stroke="#9ca3af" strokeWidth="1" /><text x="12" y={y + 3.5} fill="#4b5563" fontSize="8.5" fontFamily="var(--font-sans), sans-serif" fontWeight="500">{c}</text></g>)
      ticks.push(<line key={`v-minor-${c}`} x1="0" y1={y + CM_PX_V / 2} x2="6" y2={y + CM_PX_V / 2} stroke="#cbcbcb" strokeWidth="1" />)
    }
    for (let p = 0; p < pageCount; p++) {
      const gapY = 72 + p * 1103 + 1083
      ticks.push(<g key={`v-break-${p}`}><rect x="0" y={gapY} width="24" height="20" fill="#e5e7eb" /><line x1="0" y1={gapY} x2="24" y2={gapY} stroke="#d1d5db" strokeWidth="1" /><line x1="0" y1={gapY + 20} x2="24" y2={gapY + 20} stroke="#d1d5db" strokeWidth="1" /><line x1="4" y1={gapY + 8} x2="20" y2={gapY + 8} stroke="#9ca3af" strokeWidth="1.5" /><line x1="4" y1={gapY + 12} x2="20" y2={gapY + 12} stroke="#9ca3af" strokeWidth="1.5" /></g>)
    }
    return ticks
  }

  const canUndo = unifiedTimeline.length > 0 || !!(editor && editor.can?.()?.undo?.())
  const canRedo = unifiedRedoTimeline.length > 0 || !!(editor && editor.can?.()?.redo?.())

  // ── RENDER ────────────────────────────────────────────────────────────
  return (
    <EditorBridgeProvider
      hasActiveCanvas={hasActiveCanvas}
      onClearCanvasSelection={clearCanvasSelection}
      setActiveMathField={setActiveMathField}
      clearActiveMathField={clearActiveMathField}
    >
      <div
        className={`math-app ${hasActiveCanvas ? 'has-active-canvas' : ''}`}
        onClick={() => shapeContextMenu.open && setShapeContextMenu({ open: false, x: 0, y: 0, targetId: null, targetType: null })}
      >
        {/* Ribbon Toolbar */}
        <RibbonToolbar
          editor={editor}
          isPaneOpen={isPaneOpen}
          togglePane={() => { setIsPaneOpen(prev => !prev); setErrorMsg(null); setSuccessCount(null); setImagePreview(null) }}
          drawMode={drawMode}
          setDrawMode={setDrawMode}
          workspaceTitle={workspaceTitle}
          setWorkspaceTitle={setWorkspaceTitle}
          currentWorkspaceId={currentWorkspaceId}
          switchWorkspace={switchWorkspace}
          workspacesList={workspacesList}
          deleteCurrentWorkspace={deleteCurrentWorkspace}
          handleNewWorkspace={handleNewWorkspace}
          performUndo={performUndo}
          performRedo={performRedo}
          canUndo={canUndo}
          canRedo={canRedo}
          handleAddPage={handleAddPage}
          insertImageFromClipboard={insertImageFromClipboard}
          imageInsertInputRef={imageInsertInputRef}
          setInsertedImages={setInsertedImages}
          pushCanvasHistory={pushCanvasHistory}
          insertTemplate={insertTemplate}
          insertTextBox={insertTextBox}
          currentFontFamily={currentFontFamily}
          setCurrentFontFamily={setCurrentFontFamily}
          currentFontSize={currentFontSize}
          setCurrentFontSize={setCurrentFontSize}
        />

        {/* Tab Dialog (inline, preserving original detailed design) */}
        {tabDialog.open && (
          <div
            style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(17,24,39,0.35)', zIndex: 3000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            onClick={() => setTabDialog({ open: false, index: -1, positionCm: 0, leader: 'none' })}
          >
            <div onClick={(e) => e.stopPropagation()} style={{ width: '360px', minWidth: '320px', backgroundColor: '#ffffff', borderRadius: '8px', boxShadow: '0 12px 30px rgba(0,0,0,0.2)', padding: '20px', fontFamily: 'var(--font-sans), sans-serif', fontSize: '14px' }}>
              <div style={{ fontSize: '16px', fontWeight: 700, marginBottom: '14px', color: '#111827' }}>Tab Stops</div>
              <label style={{ display: 'block', fontSize: '14px', marginBottom: '6px', color: '#374151' }}>Tab stop position (cm)</label>
              <input type="number" step="0.01"
                value={Number.isFinite(tabDialog.positionCm) ? tabDialog.positionCm.toFixed(2) : '0.00'}
                onChange={(e) => setTabDialog(prev => ({ ...prev, positionCm: roundCm(parseFloat(e.target.value || '0')) }))}
                style={{ width: '100%', height: '36px', marginBottom: '12px', border: '1px solid #d1d5db', borderRadius: '6px', padding: '0 10px', fontSize: '14px' }}
              />
              <div style={{ fontSize: '14px', marginBottom: '8px', color: '#374151' }}>Leader</div>
              <div style={{ display: 'grid', gap: '8px', marginBottom: '14px' }}>
                {[['none', '1 None'], ['dot', '2 ......'], ['dash', '3 -------'], ['underline', '4 ___']].map(([val, label]) => (
                  <label key={val} style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '14px', color: '#374151' }}>
                    <input type="radio" name="leader" checked={tabDialog.leader === val} onChange={() => setTabDialog(prev => ({ ...prev, leader: val }))} style={{ width: '16px', height: '16px' }} />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                <button className="btn-dialog-action primary" onClick={() => {
                  const next = [...currentTabStops]
                  if (!next[tabDialog.index]) return
                  next[tabDialog.index] = { positionCm: roundCm(Math.max(0, tabDialog.positionCm)), leader: tabDialog.leader || 'none' }
                  setParagraphTabStops(next)
                  setTabDialog({ open: false, index: -1, positionCm: 0, leader: 'none' })
                }}>Set</button>
                <button className="btn-dialog-action danger" onClick={() => {
                  const next = [...currentTabStops]
                  next.splice(tabDialog.index, 1)
                  setParagraphTabStops(next)
                  setTabDialog({ open: false, index: -1, positionCm: 0, leader: 'none' })
                }}>Delete</button>
              </div>
            </div>
          </div>
        )}

        {/* Editor & Task Pane Workspace */}
        <div className="editor-workspace-wrapper">
          <main
            className={`editor-container ${isTransitioning ? 'document-switching' : ''}`}
            style={{ zoom: zoomLevel / 100, display: 'flex', flexDirection: 'row', justifyContent: 'flex-start', alignItems: 'stretch', overflow: 'visible', height: 'auto' }}
          >
            {/* Vertical Ruler */}
            {true && (
              <div className="vertical-ruler" style={{ position: 'sticky', top: '154px', marginTop: '72px', alignSelf: 'flex-start', width: '24px', backgroundColor: '#f3f4f6', borderRight: '1px solid #e5e7eb', userSelect: 'none', boxSizing: 'border-box', flexShrink: 0, height: 'calc(100vh - 154px)' }}>
                <svg width="24" height={pageCount * (PAGE_HEIGHT_PX + 20)} style={{ display: 'block' }}>
                  {renderVerticalTicks()}
                </svg>
              </div>
            )}

            {/* Canvas Area Column */}
            <div className="canvas-area-column" style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', boxSizing: 'border-box', overflow: 'visible' }}>
              {/* Horizontal Ruler */}
              {true && (
                <div className="horizontal-ruler-outer" style={{ width: `${PAGE_WIDTH_PX}px`, height: '28px', backgroundColor: '#ffffff', borderBottom: '1px solid #d1d5db', display: 'flex', userSelect: 'none', boxSizing: 'border-box', position: 'sticky', top: `${126 * 100 / zoomLevel}px`, zIndex: 999, left: '12px', borderRadius: '4px', boxShadow: '0 4px 10px rgba(0, 0, 0, 0.05)' }}>
                  <div
                    className="horizontal-ruler-inner"
                    ref={horizontalRulerRef}
                    onClick={(e) => {
                      if (!editor) return
                      const x = getRulerXFromClientX(e.clientX)
                      if (x === null) return
                      const contentX = toContentX(x)
                      const tolerancePx = 7
                      const existingIndex = currentTabStops.findIndex(stop => Math.abs((stop.positionCm * CM_PX) - contentX) <= tolerancePx)
                      if (existingIndex >= 0) return
                      setParagraphTabStops([...currentTabStops, { positionCm: roundCm(contentX / CM_PX), leader: 'none' }])
                    }}
                    style={{ position: 'relative', width: `${PAGE_WIDTH_PX}px`, margin: '0 auto', height: '100%' }}
                  >
                    <svg width={PAGE_WIDTH_PX} height="28" style={{ display: 'block' }}>
                      <rect x="0" y="0" width={FIXED_LEFT_PADDING_PX} height="28" fill="rgba(209,213,219,0.35)" />
                      <rect x={PAGE_WIDTH_PX - FIXED_RIGHT_PADDING_PX} y="0" width={FIXED_RIGHT_PADDING_PX} height="28" fill="rgba(209,213,219,0.35)" />
                      {renderRulerTicks()}
                    </svg>
                    {currentTabStops.map((stop, index) => renderTabStopMarker(stop, index))}
                    <div className="margin-indicator left-indicator" style={{ position: 'absolute', top: '14px', left: `${FIXED_LEFT_PADDING_PX}px`, zIndex: 111 }} title={`Left margin: ${(FIXED_LEFT_PADDING_PX / CM_PX).toFixed(2)} cm`}>
                      <svg width="10" height="12" viewBox="0 0 10 12" style={{ display: 'block', transform: 'translateX(-50%)' }}><polygon points="5,0 0,12 10,12" fill="#4b5563" /></svg>
                    </div>
                    <div className="margin-indicator right-indicator" style={{ position: 'absolute', top: '14px', left: `${PAGE_WIDTH_PX - FIXED_RIGHT_PADDING_PX}px`, zIndex: 111 }} title={`Right margin: ${(FIXED_RIGHT_PADDING_PX / CM_PX).toFixed(2)} cm`}>
                      <svg width="10" height="12" viewBox="0 0 10 12" style={{ display: 'block', transform: 'translateX(-50%)' }}><polygon points="5,0 0,12 10,12" fill="#4b5563" /></svg>
                    </div>
                  </div>
                </div>
              )}

              {/* 794px page canvas wrapper */}
              <div
                className="editor-canvas-wrapper"
                onMouseDown={(e) => {
                  setShapeContextMenu({ open: false, x: 0, y: 0, targetId: null, targetType: null })
                  setActiveShapeId(null)
                  setActiveImageId(null)
                  setActiveTextBoxId(null)
                  if (!drawMode || e.button !== 0) return
                  e.preventDefault()
                  const rect = e.currentTarget.getBoundingClientRect()
                  const x = (e.clientX - rect.left) / (zoomLevel / 100)
                  const y = (e.clientY - rect.top) / (zoomLevel / 100)
                  const shapeId = `shape-${Date.now()}`
                  pushCanvasHistory()
                  setShapes(prev => [...prev, { id: shapeId, type: drawMode, x, y, w: 1, h: 1, fill: 'rgba(59,130,246,0.2)', stroke: '#1d4ed8' }])
                  canvasWithWorkspace.drawStateRef.current = { shapeId, shapeType: drawMode, startX: x, startY: y, wrapperRect: rect }
                }}
                onClick={(e) => {
                  if (e.target !== e.currentTarget) return
                  setActiveShapeId(null)
                  setActiveImageId(null)
                  setActiveTextBoxId(null)
                  if (editor && !drawMode) editor.commands.focus()
                }}
                style={{ position: 'relative', width: `${PAGE_WIDTH_PX}px`, flexShrink: 0, margin: '72px auto 180px', display: 'flex', flexDirection: 'column', gap: '20px', cursor: drawMode ? 'crosshair' : 'text', overflow: 'visible', backgroundColor: 'transparent', boxShadow: 'none', boxSizing: 'border-box' }}
              >
                {/* Single TipTap editor with pagination */}
                <MemoPageEditor
                  key={restoreCounter}
                  initialContent={content}
                  onEditorReady={stableOnEditorReady}
                  onUpdate={stableOnUpdate}
                  onSelectionUpdate={stableOnSelectionUpdate}
                  onContextMenu={stableOnContextMenu}
                  onPageCountChange={stableOnPageCountChange}
                  hasActiveCanvas={hasActiveCanvas}
                />

                {/* Inserted Images */}
                {insertedImages.map((img) => {
                  const selected = activeImageId === img.id && (!cropState || cropState.imageId !== img.id)
                  const isCropping = cropState && cropState.imageId === img.id
                  return (
                    <div
                      key={img.id}
                      onClick={(e) => e.stopPropagation()}
                      onMouseDown={(e) => {
                        if (drawMode || isCropping) return
                        e.stopPropagation()
                        setActiveImageId(img.id); setActiveShapeId(null); blurAllEditors(); pushCanvasHistory()
                        canvasWithWorkspace.dragShapeRef.current = { targetType: 'image', mode: 'move', imageId: img.id, startClientX: e.clientX, startClientY: e.clientY, startX: img.x, startY: img.y }
                      }}
                      onContextMenu={(e) => {
                        if (isCropping) return
                        e.preventDefault(); e.stopPropagation()
                        setActiveImageId(img.id); setActiveShapeId(null); blurAllEditors()
                        setContextMenu({ open: true, x: e.clientX, y: e.clientY, targetId: img.id, type: 'image' })
                      }}
                      style={{ position: 'absolute', left: `${img.x}px`, top: `${img.y}px`, width: `${img.w}px`, height: `${img.h}px`, zIndex: isCropping ? 550 : 450, cursor: drawMode ? 'crosshair' : (isCropping ? 'default' : 'move') }}
                    >
                      <img src={img.src} alt="Inserted" style={{ width: '100%', height: '100%', objectFit: 'fill', border: selected ? '2px solid #2563eb' : (isCropping ? 'none' : '1px solid #94a3b8') }} />
                      {selected && ['nw', 'ne', 'sw', 'se'].map(handle => (
                        <div key={handle}
                          onMouseDown={(e) => { e.stopPropagation(); blurAllEditors(); pushCanvasHistory(); canvasWithWorkspace.dragShapeRef.current = { targetType: 'image', mode: 'resize', handle, imageId: img.id, startClientX: e.clientX, startClientY: e.clientY, startX: img.x, startY: img.y, startW: img.w, startH: img.h } }}
                          style={{ position: 'absolute', width: '8px', height: '8px', background: '#ffffff', border: '1px solid #1d4ed8', left: handle.includes('w') ? '-4px' : `${img.w - 4}px`, top: handle.includes('n') ? '-4px' : `${img.h - 4}px`, cursor: `${handle}-resize` }}
                        />
                      ))}
                      {isCropping && (
                        <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', zIndex: 10 }}>
                          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: `${cropState.top}px`, background: 'rgba(0,0,0,0.5)' }} />
                          <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: `${cropState.bottom}px`, background: 'rgba(0,0,0,0.5)' }} />
                          <div style={{ position: 'absolute', top: `${cropState.top}px`, bottom: `${cropState.bottom}px`, left: 0, width: `${cropState.left}px`, background: 'rgba(0,0,0,0.5)' }} />
                          <div style={{ position: 'absolute', top: `${cropState.top}px`, bottom: `${cropState.bottom}px`, right: 0, width: `${cropState.right}px`, background: 'rgba(0,0,0,0.5)' }} />
                          <div style={{ position: 'absolute', top: `${cropState.top}px`, left: `${cropState.left}px`, right: `${cropState.right}px`, bottom: `${cropState.bottom}px`, border: '2px dashed #ffffff', boxShadow: '0 0 0 1px #000', cursor: 'move' }}>
                            {['nw', 'ne', 'sw', 'se'].map(handle => (
                              <div key={`crop-${handle}`}
                                onMouseDown={(e) => { e.stopPropagation(); canvasWithWorkspace.dragShapeRef.current = { targetType: 'crop', handle, imageId: img.id, startClientX: e.clientX, startClientY: e.clientY, startTop: cropState.top, startRight: cropState.right, startBottom: cropState.bottom, startLeft: cropState.left, imgW: img.w, imgH: img.h } }}
                                style={{ position: 'absolute', width: '12px', height: '12px', background: '#2563eb', border: '2px solid #fff', borderRadius: '50%', [handle.includes('n') ? 'top' : 'bottom']: '-6px', [handle.includes('w') ? 'left' : 'right']: '-6px', cursor: `${handle}-resize` }}
                              />
                            ))}
                          </div>
                          <div style={{ position: 'absolute', bottom: '-36px', left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: '8px' }}>
                            <button onClick={(e) => { e.stopPropagation(); setCropState(null) }} style={{ background: '#ef4444', color: '#fff', border: 'none', padding: '4px 10px', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 600 }}>Cancel</button>
                            <button onClick={(e) => { e.stopPropagation(); applyCrop(img) }} style={{ background: '#10b981', color: '#fff', border: 'none', padding: '4px 10px', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 600 }}>Confirm</button>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}

                {/* Shapes */}
                {shapes.map((shape) => {
                  const r = getShapeRect(shape)
                  const selected = activeShapeId === shape.id
                  return (
                    <div
                      key={shape.id}
                      onClick={(e) => e.stopPropagation()}
                      onMouseDown={(e) => {
                        if (drawMode) return
                        e.stopPropagation()
                        setActiveShapeId(shape.id); setActiveImageId(null); setActiveTextBoxId(null); blurAllEditors(); pushCanvasHistory()
                        canvasWithWorkspace.dragShapeRef.current = { targetType: 'shape', mode: 'move', shapeId: shape.id, startClientX: e.clientX, startClientY: e.clientY, startX: shape.x, startY: shape.y }
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault(); e.stopPropagation()
                        setActiveShapeId(shape.id); setActiveImageId(null); setActiveTextBoxId(null); blurAllEditors()
                        setContextMenu({ open: true, x: e.clientX, y: e.clientY, targetId: shape.id, type: 'shape' })
                      }}
                      style={{ position: 'absolute', left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px`, zIndex: 500, cursor: drawMode ? 'crosshair' : 'move' }}
                    >
                      <svg width={r.w} height={r.h} style={{ overflow: 'visible' }}>
                        {shape.type === 'rectangle' && <rect x="0" y="0" width={r.w} height={r.h} fill={shape.fill} stroke={shape.stroke === 'transparent' ? 'none' : shape.stroke} strokeWidth={shape.stroke === 'transparent' ? 0 : (shape.strokeWidth || 2)} />}
                        {shape.type === 'circle' && <ellipse cx={r.w / 2} cy={r.h / 2} rx={r.w / 2} ry={r.h / 2} fill={shape.fill} stroke={shape.stroke === 'transparent' ? 'none' : shape.stroke} strokeWidth={shape.stroke === 'transparent' ? 0 : (shape.strokeWidth || 2)} />}
                        {shape.type === 'triangle' && <polygon points={`${r.w / 2},0 0,${r.h} ${r.w},${r.h}`} fill={shape.fill} stroke={shape.stroke === 'transparent' ? 'none' : shape.stroke} strokeWidth={shape.stroke === 'transparent' ? 0 : (shape.strokeWidth || 2)} />}
                        {shape.type === 'line' && <line x1={shape.w < 0 ? Math.abs(shape.w) : 0} y1={shape.h < 0 ? Math.abs(shape.h) : 0} x2={shape.w < 0 ? 0 : Math.abs(shape.w)} y2={shape.h < 0 ? 0 : Math.abs(shape.h)} stroke={shape.stroke === 'transparent' ? 'none' : shape.stroke} strokeWidth={shape.stroke === 'transparent' ? 0 : (shape.strokeWidth || 3)} />}
                      </svg>
                      {selected && ['nw', 'ne', 'sw', 'se'].map(handle => (
                        <div key={handle}
                          onMouseDown={(e) => { e.stopPropagation(); blurAllEditors(); canvasWithWorkspace.dragShapeRef.current = { targetType: 'shape', mode: 'resize', handle, shapeId: shape.id, startClientX: e.clientX, startClientY: e.clientY, startX: shape.x, startY: shape.y, startW: shape.w, startH: shape.h } }}
                          style={{ position: 'absolute', width: '8px', height: '8px', background: '#ffffff', border: '1px solid #1d4ed8', left: handle.includes('w') ? '-4px' : `${r.w - 4}px`, top: handle.includes('n') ? '-4px' : `${r.h - 4}px`, cursor: `${handle}-resize` }}
                        />
                      ))}
                    </div>
                  )
                })}

                {/* Text Boxes */}
                {textBoxes.map((textBox) => (
                  <TextBoxShape
                    key={textBox.id}
                    textBox={textBox}
                    isSelected={activeTextBoxId === textBox.id}
                    onMouseDown={(e) => handleTextBoxMouseDown(e, textBox)}
                    onContextMenu={(e) => handleTextBoxContextMenu(e, textBox)}
                    onResizeHandleMouseDown={handleTextBoxResizeHandleMouseDown}
                    onUpdateContent={updateTextBoxContent}
                    onUpdateStyle={updateTextBoxStyle}
                    onClick={(e) => e.stopPropagation()}
                  />
                ))}
              </div>
            </div>
          </main>

          {/* AI Task Pane */}
          <aside ref={paneRef} className={`math-task-pane ${isPaneOpen ? 'is-open' : ''}`} style={{ top: '154px' }}>
            <div className="pane-header">
              <h3 className="pane-title">Import from Image</h3>
              <button onClick={() => setIsPaneOpen(false)} className="btn-close-pane" title="Close Panel">{'×'}</button>
            </div>
            <div className="pane-content">
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => { e.preventDefault(); setIsDragging(false); const file = e.dataTransfer.files?.[0]; if (file && file.type.startsWith('image/')) processImageFile(file) }}
                className={`pane-upload-zone ${isDragging ? 'is-dragging' : ''} ${imagePreview ? 'has-preview' : ''}`}
              >
                {imagePreview ? (
                  <div className="preview-container"><img src={imagePreview} alt="Uploaded Preview" className="preview-thumbnail" /><p className="preview-caption">Click or drop here to change image</p></div>
                ) : (
                  <div className="upload-placeholder">
                    <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="upload-icon"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>
                    <p className="upload-text"><strong>Drag & drop</strong> image here, <br /><strong>paste (Ctrl+V)</strong>, or <br /><strong>click</strong> to browse</p>
                  </div>
                )}
              </div>
              <input type="file" ref={fileInputRef} onChange={(e) => { const file = e.target.files?.[0]; if (file) processImageFile(file); e.target.value = '' }} accept="image/png, image/jpeg" style={{ display: 'none' }} />
              {isLoading && <div className="pane-loading-bar"><span className="spinner" />Analyzing equations...</div>}
              {successCount !== null && <div className="pane-success-banner"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="success-icon"><polyline points="20 6 9 17 4 12"></polyline></svg><span>Inserted to canvas</span></div>}
              {errorMsg && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', margin: '8px 0' }}>
                  <div className="pane-error-banner" style={{ margin: 0 }}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="error-icon" style={{ flexShrink: 0 }}><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg><span>{errorMsg}</span></div>
                  {lastProcessedFile && <button onClick={() => processImageFile(lastProcessedFile)} className="pane-retry-btn"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ marginRight: '6px' }}><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l.73-.73" /></svg>Try Again</button>}
                </div>
              )}
              <div className="pane-instructions"><h4>Instructions:</h4><ul><li>Supports standard <strong>PNG</strong> and <strong>JPEG</strong> formats.</li><li>Ensure formula handwriting or screenshot is clear.</li><li>Global keyboard paste (<strong>Ctrl+V</strong>) automatically triggers extraction when this panel is open.</li></ul></div>
            </div>
          </aside>
        </div>

        {/* Context Menu */}
        <ContextMenu
          contextMenu={contextMenu}
          shapes={shapes}
          insertedImages={insertedImages}
          textBoxes={textBoxes}
          editor={editor}
          pushCanvasHistory={pushCanvasHistory}
          setShapes={setShapes}
          setInsertedImages={setInsertedImages}
          setTextBoxes={setTextBoxes}
          setActiveShapeId={setActiveShapeId}
          setActiveImageId={setActiveImageId}
          setActiveTextBoxId={setActiveTextBoxId}
          setCropState={setCropState}
          bringShapeToFront={bringShapeToFront}
          sendShapeToBack={sendShapeToBack}
          bringImageToFront={bringImageToFront}
          sendImageToBack={sendImageToBack}
          bringTextBoxToFront={bringTextBoxToFront}
          sendTextBoxToBack={sendTextBoxToBack}
          handleOpenResizeDialog={handleOpenResizeDialog}
          handleEditorCopy={handleEditorCopy}
          handleEditorCut={handleEditorCut}
          handleEditorPaste={handleEditorPaste}
          handleCopyForCanva={handleCopyForCanva}
          handleSelectAll={handleSelectAll}
          closeCtx={closeCtx}
        />

        {/* Resize Dialog */}
        <ResizeDialog
          resizeDialog={resizeDialog}
          setResizeDialog={setResizeDialog}
          insertedImages={insertedImages}
          setInsertedImages={setInsertedImages}
          pushCanvasHistory={pushCanvasHistory}
        />

        {/* Save Status Indicator */}
        <div className="save-status-indicator" style={{ position: 'fixed', right: '24px', bottom: '110px', padding: '8px 14px', backgroundColor: 'rgba(255, 255, 255, 0.95)', border: '1px solid #e5e7eb', borderRadius: '20px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)', backdropFilter: 'blur(8px)', fontSize: '12px', fontWeight: '600', color: saveStatus === 'Saving...' ? '#2563eb' : saveStatus.startsWith('Saved') ? '#059669' : '#4b5563', zIndex: 1050, display: 'flex', alignItems: 'center', gap: '8px', transition: 'all 0.3s ease', pointerEvents: 'none', fontFamily: 'var(--font-sans), sans-serif' }}>
          <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: saveStatus === 'Saving...' ? '#2563eb' : saveStatus.startsWith('Saved') ? '#059669' : '#9ca3af', display: 'inline-block', animation: saveStatus === 'Saving...' ? 'pulse 1.2s infinite ease-in-out' : 'none' }} />
          <span>{saveStatus}</span>
        </div>

        {/* Zoom Bar */}
        <div className="zoom-bar-container" style={{ position: 'fixed', right: '32px', bottom: '32px', backgroundColor: '#ffffff', border: '1px solid #e5e7eb', borderRadius: '30px', padding: '8px 24px', display: 'flex', alignItems: 'center', gap: '18px', boxShadow: '0 6px 12px -2px rgba(0, 0, 0, 0.15)', zIndex: 1050, fontFamily: 'var(--font-sans), sans-serif', userSelect: 'none' }}>
          <button onClick={() => setZoomLevel(prev => Math.max(50, prev - 10))} style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '26px', fontWeight: 'bold', color: '#4b5563', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px' }}>{'−'}</button>
          <input type="range" min="50" max="200" step="10" value={zoomLevel} onChange={(e) => setZoomLevel(Number(e.target.value))} style={{ width: '150px', cursor: 'pointer' }} />
          <button onClick={() => setZoomLevel(prev => Math.min(200, prev + 10))} style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '26px', fontWeight: 'bold', color: '#4b5563', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px' }}>+</button>
          <span style={{ fontSize: '18px', fontWeight: '600', color: '#374151', minWidth: '55px', textAlign: 'right', cursor: 'pointer' }} onClick={() => setZoomLevel(100)} title="Reset to 100%">{zoomLevel}%</span>
        </div>
      </div>
    </EditorBridgeProvider>
  )
}
