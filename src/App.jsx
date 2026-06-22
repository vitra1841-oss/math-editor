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
import { loadSetting } from './db/workspaces.js'
import { EditorBridgeProvider } from './context/EditorBridgeProvider.jsx'
import { useWorkspace } from './hooks/useWorkspace.js'
import { useCanvas } from './hooks/useCanvas.js'
import { MemoPageEditor } from './components/PageEditor.jsx'
import { RibbonToolbar } from './components/RibbonToolbar.jsx'
import { ContextMenu } from './components/ContextMenu.jsx'
import { ResizeDialog } from './components/ResizeDialog.jsx'
import { TextBoxShape } from './components/TextBoxShape.jsx'
import { TabDialog } from './components/TabDialog.jsx'
import { TaskPane } from './components/TaskPane.jsx'
import { SaveStatusIndicator } from './components/SaveStatusIndicator.jsx'
import { ZoomBar } from './components/ZoomBar.jsx'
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
  const [editingTextBoxId, setEditingTextBoxId] = useState(null)
  const [textBoxStyles, setTextBoxStyles] = useState(null)
  const [selectionUpdateCount, setSelectionUpdateCount] = useState(0)

  // ── Proxy Editor for TextBox ──────────────────────────────────────────
  const textBoxEditorProxy = React.useMemo(() => {
    if (!editingTextBoxId || !textBoxStyles) return null;
    
    const proxy = {
      isActive: (name, attrs) => {
        if (name === 'bold') return !!textBoxStyles.bold;
        if (name === 'italic') return !!textBoxStyles.italic;
        if (name === 'customUnderline') return !!textBoxStyles.underline;
        if (name === 'paragraph' && attrs?.align) return textBoxStyles.align === attrs.align;
        return false;
      },
      getAttributes: (name) => {
        if (name === 'textStyle') return { fontFamily: textBoxStyles.fontFamily };
        if (name === 'fontSize') return { size: `${textBoxStyles.fontSize}px` };
        if (name === 'textColor') return { color: textBoxStyles.color };
        if (name === 'textHighlight') return { color: 'transparent' };
        return {};
      },
      chain: () => {
        const chainObj = {
          focus: () => chainObj,
          toggleBold: () => { document.execCommand('bold'); return chainObj; },
          toggleItalic: () => { document.execCommand('italic'); return chainObj; },
          toggleMark: (name) => { 
            if (name === 'customUnderline') document.execCommand('underline');
            return chainObj; 
          },
          toggleStrike: () => { document.execCommand('strikeThrough'); return chainObj; },
          setFontFamily: (font) => { document.execCommand('fontName', false, font); return chainObj; },
          unsetFontFamily: () => { document.execCommand('fontName', false, 'Times New Roman'); return chainObj; },
          setFontSize: (size) => { 
            const val = parseInt(size);
            document.execCommand('styleWithCSS', false, true);
            document.execCommand('fontSize', false, '7');
            const markers = document.querySelectorAll('.text-box-shape [contenteditable="true"] span[style*="font-size: xxx-large"], .text-box-shape [contenteditable="true"] font[size="7"]');
            markers.forEach(el => { el.removeAttribute('size'); el.style.fontSize = `${val}px`; });
            return chainObj; 
          },
          setTextColor: (color) => { document.execCommand('foreColor', false, color); return chainObj; },
          unsetTextColor: () => { document.execCommand('foreColor', false, '#000000'); return chainObj; },
          setTextHighlight: () => chainObj,
          unsetTextHighlight: () => chainObj,
          updateAttributes: (type, attrs) => {
            if (attrs.align) {
              if (attrs.align === 'left') document.execCommand('justifyLeft');
              if (attrs.align === 'center') document.execCommand('justifyCenter');
              if (attrs.align === 'right') document.execCommand('justifyRight');
            }
            return chainObj;
          },
          run: () => {
            // Commands applied
          }
        };
        return chainObj;
      }
    };
    return proxy;
  }, [editingTextBoxId, textBoxStyles]);

  const canvasDataRef = useRef({ shapesRef: { current: [] }, insertedImagesRef: { current: [] }, textBoxesRef: { current: [] } })
  const onWorkspaceLoadedRef = useRef(null)
  const clearCanvasHistoryRef = useRef(null)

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
    clearCanvasHistoryRef,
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
    clearCanvasHistoryRef.current = canvasWithWorkspace.clearCanvasHistory
  }, [canvasWithWorkspace])

  // We use canvasWithWorkspace as the authoritative canvas state
  const {
    shapes, setShapes, shapesRef,
    insertedImages, setInsertedImages, insertedImagesRef,
    textBoxes, setTextBoxes, textBoxesRef,
    activeShapeId, setActiveShapeId,
    activeImageId, setActiveImageId,
    activeTextBoxId, setActiveTextBoxId,
    selectedIds, setSelectedIds,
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
    copyTextBox, pasteTextBox,
    pasteFromCanvas,
    duplicateShape,
    duplicateImage,
    duplicateTextBox,
    handleOpenResizeDialog, applyCrop, insertImageFromClipboard,
    handleEditorCopy, handleEditorCut, handleEditorPaste, handleCopyForCanva, handleSelectAll,
    insertTextBox, handleTextBoxMouseDown, handleTextBoxContextMenu, handleTextBoxResizeHandleMouseDown,
    updateTextBoxContent, updateTextBoxStyle,
    imageInsertInputRef,
    alignElements,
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

  const editor = editingTextBoxId ? textBoxEditorProxy : activeEditor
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
    const editorInstance = editorRef.current
    if (!editorInstance) return

    editorInstance.chain().focus('end').run()
    if (typeof editorInstance.commands.insertPageBreak === 'function') {
      editorInstance.chain().focus('end').insertPageBreak().run()
      return
    }

    editorInstance.chain().focus('end').insertContent([
      { type: 'pageBreak' },
      { type: 'paragraph' },
    ]).run()
  }

  const insertTemplate = (latex) => {
    if (!editor) return
    editor.chain().focus().insertEquation({ latex }).run()
  }

  // ── Stable callbacks for MemoPageEditor (single-instance) ─────────────
  const onTextChangeTrackRef = useRef(null)
  const onContentChangeRef = useRef(onContentChange)
  onTextChangeTrackRef.current = onTextChangeTrack
  onContentChangeRef.current = onContentChange

  const stableOnEditorReady = useCallback((editorInstance) => {
    editorRef.current = editorInstance
    setActiveEditor(editorInstance)
  }, [])

  const stableOnPageCountChange = useCallback((count) => {
    setPageCount(count)
  }, [])

  const stableOnUpdate = useCallback((json, editorInstance) => {
    onContentChangeRef.current(json)
    setSelectionUpdateCount(prev => prev + 1)
    if (editorInstance && editorInstance.can().undo()) {
      if (onTextChangeTrackRef.current) onTextChangeTrackRef.current()
    }
  }, [])

  const stableOnSelectionUpdate = useCallback((editorInstance) => {
    setActiveEditor(editorInstance)
    setSelectionUpdateCount(prev => prev + 1)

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

    // ── BYOK: Lấy key từ IndexedDB ──────────────────────────────────────
    const provider = await loadSetting('llm_provider') || 'gemini'
    const apiKey = await loadSetting(`llm_api_key_${provider}`)

    if (!apiKey) {
      setErrorMsg(`Vui lòng nhập API Key cho ${provider.toUpperCase()} trong tab File trước khi thực hiện.`)
      setIsLoading(false)
      return
    }

    let items

    try {
      if (provider === 'groq') {
        const base64Data = await fileToBase64(file)
        const baseUrl = 'https://api.groq.com/openai/v1/chat/completions'
        const model = 'meta-llama/llama-4-scout-17b-16e-instruct'

        const response = await fetch(baseUrl, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({
            model: model,
            temperature: 0.1,
            messages: [
              { role: 'system', content: 'You convert images of math documents to structured JSON. Output format: {"paragraphs": [[...], [...]]} where each inner array is one document line, containing segment objects. Each segment has EITHER "text" (plain natural language, ZERO LaTeX) OR "equations" (LaTeX only, NO $ delimiters), NEVER both.' },
              { role: 'user', content: [
                { type: 'text', text: 'Extract ALL content from this image.\n\nOutput structure:\n{"paragraphs": [\n  [segment, segment, ...],  // line 1\n  [segment, segment, ...]   // line 2\n]}\n\nEach segment is EITHER:\n- {"text": "plain text, NO LaTeX at all"} \n- {"equations": "LaTeX math, NO $ delimiters"}\n\nFor a line with BOTH text and equations inline, use MULTIPLE segments per line:\n  {"text": "text before math"}, {"equations": "the math"}, {"text": "text after math"}\n\nWRONG (FORBIDDEN):\n  {"text": "Câu 4: ... $(d): \\\\frac{x-3}{4}=...$ Vecto..."} ← LaTeX inside text!\n\nRIGHT:\n  [{"text": "Câu 4: ... "}, {"equations": "(d): \\\\frac{x-3}{4}=..."}, {"text": " Vecto nào... "}, {"equations": "(d)"}, {"text": "?"}]\n\nWRONG (FORBIDDEN):\n  {"text": "Câu 6: ... $(u_n)$ có $u_1=4$ và $d=-3$..."} ← all math in text!\n\nRIGHT:\n  [{"text": "Câu 6: Cho cấp số cộng "}, {"equations": "(u_n)"}, {"text": " có "}, {"equations": "u_1=4"}, {"text": " và công sai "}, {"equations": "d=-3"}, {"text": ". Giá trị của "}, {"equations": "u_5"}, {"text": " bằng"}]\n\nEach answer choice is its own line:\n  [{"text": "A. "}, {"equations": "\\\\vec{v_3}=(4;5;2)"}]\n  [{"text": "B. "}, {"equations": "\\\\vec{v_1}=(3;-2;1)"}]\n\nThe "text" field must be 100% clean natural language. Scan every word: if it looks like math (\\\\, ^, _, {, }, $, \\\\frac, \\\\vec, \\\\log), it goes in "equations". Return ONLY valid JSON. No explanation.' },
                { type: 'image_url', image_url: { url: `data:${file.type};base64,${base64Data}` } }
              ]}
            ],
            response_format: { type: 'json_object' }
          })
        })
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}))
          throw new Error(errorData.error?.message || `${provider.toUpperCase()} API error ${response.status}`)
        }
        const data = await response.json()
        const content = data.choices?.[0]?.message?.content
        if (!content) throw new Error(`No content returned from ${provider.toUpperCase()} API`)
        console.log(`Raw LLM Response (${provider.toUpperCase()}):`, content)
        const parsed = JSON.parse(content)
        
        // Cải thiện logic bóc tách dữ liệu từ object
        if (Array.isArray(parsed)) {
          items = parsed
        } else {
          // Nếu là object, tìm key chứa array hoặc trả về chính object đó trong array
          const arrayKey = Object.keys(parsed).find(key => Array.isArray(parsed[key]))
          items = arrayKey ? parsed[arrayKey] : [parsed]
        }


      } else {
        // Mặc định là Google AI
        const genAI = new GoogleGenerativeAI(apiKey)
        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash-lite' })
        const imagePart = await new Promise((resolve, reject) => {
          const reader = new FileReader()
          reader.onloadend = () => resolve({ inlineData: { data: reader.result.split(',')[1], mimeType: file.type } })
          reader.onerror = reject
          reader.readAsDataURL(file)
        })
        const result = await model.generateContent(['Extract all text and math equations from this image in order. Return a JSON array of objects, where each object represents a separate line or paragraph of the document in the image. Follow these rules for the JSON objects: 1) For a line containing only plain text, return: {"text": "plain text content"}. 2) For a line containing both text and a mathematical equation (like "b) Chứng minh: BD.CE = DE^2/4"), return: {"text": "text content before equation", "equations": "LaTeX string of the equation"}. 3) For a line containing only a mathematical equation, return: {"equations": "LaTeX string of the equation"}. Do NOT include LaTeX commands or mathematical formulas inside the "text" field. In the "equations" field, write the formula as a clean LaTeX string. Do NOT wrap it in $, $$, or any LaTeX delimiters. Preserve the exact layout and line breaks of the original image. IMPORTANT: The examples in parentheses (like "b) Chứng minh: BD.CE = DE^2/4") are ONLY format examples to show the JSON structure. Do NOT include these example texts in your output. Extract ONLY the actual content from the image. Do NOT include any information that is not present in the image. Return only the raw JSON array.', imagePart])
        const responseText = result.response.text()
        console.log('Raw LLM Response (Google AI):', responseText)
        let cleanedText = responseText.trim().replace(/```[a-zA-Z]*\n?/g, '').replace(/```/g, '').trim()
        const arrayMatch = cleanedText.match(/\[[\s\S]*\]/)
        if (arrayMatch) { items = JSON.parse(arrayMatch[0]) }
        else {
          // Fallback nếu AI trả về object thay vì array
          try {
            const parsedObj = JSON.parse(cleanedText)
            items = Array.isArray(parsedObj) ? parsedObj : [parsedObj]
          } catch(e) {
            throw new Error('No valid JSON found in Gemini response.')
          }
        }
      }

      const flatItems = Array.isArray(items) ? items.flat(Infinity).filter(item => item && typeof item === 'object') : []
      if (flatItems.length === 0) { setErrorMsg('No content found in image'); return }

      // Nhóm các item liên tiếp vào paragraph
      // Hai item cùng loại (text-text hoặc equations-equations) = xuống dòng
      // Item text rồi equations (hoặc ngược lại) = cùng một dòng
      const itemKind = (item) => item.text && !item.equations ? 't' : !item.text && item.equations ? 'e' : 'm'
      const groups = []
      let cur = []
      for (let i = 0; i < flatItems.length; i++) {
        const kind = itemKind(flatItems[i])
        if (cur.length > 0 && itemKind(cur[cur.length - 1]) === kind) {
          groups.push(cur)
          cur = []
        }
        cur.push(flatItems[i])
      }
      if (cur.length > 0) groups.push(cur)

      let chain = ocrEditor.chain().focus()
      let insertedCount = 0
      for (const group of groups) {
        const paragraphNodes = []
        for (const item of group) {
          if (item.text) {
            let cleanTextStr = item.text
              .replace(/\$/g, '')
              .replace(/\\[{}]/g, '')
              .replace(/[{}]/g, '')
              .trim()
            if (cleanTextStr) {
              paragraphNodes.push({
                type: 'text',
                text: cleanTextStr + (item.equations ? ' ' : '')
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
        }
        if (paragraphNodes.length > 0) {
          chain = chain.insertContent({
            type: 'paragraph',
            content: paragraphNodes
          })
          insertedCount++
        }
      }
      chain.run()
      setSuccessCount(insertedCount)
    } catch (err) {
      console.error(err)
      const errMsg = String(err.message || err).toLowerCase()
      const serviceName = provider.toUpperCase()
      let friendlyMsg = `An error occurred while analyzing the image via ${serviceName}. Please try again!`
      if (errMsg.includes('503') || errMsg.includes('overloaded')) friendlyMsg = `${serviceName} server is overloaded. Please retry!`
      else if (errMsg.includes('429') || errMsg.includes('quota')) friendlyMsg = 'Rate limit reached. Please wait and try again!'
      else if (errMsg.includes('api key') || errMsg.includes('400')) friendlyMsg = `Invalid ${serviceName} API key. Please check your settings in File tab!`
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
          selectedIds={selectedIds}
          alignElements={alignElements}
        />

        <TabDialog
          tabDialog={tabDialog}
          setTabDialog={setTabDialog}
          currentTabStops={currentTabStops}
          setParagraphTabStops={setParagraphTabStops}
        />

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
                  
                  // Clear canvas selection when clicking "empty" space (background or editor)
                  // and not currently drawing
                  if (!drawMode && e.button === 0) {
                    // Check if we clicked on an actual object (they should have stopped propagation, 
                    // but just in case, we check target)
                    const isObject = e.target.closest('.shape-container') || 
                                   e.target.closest('.image-container') || 
                                   e.target.closest('.text-box-shape')
                    
                    if (!isObject) {
                      setActiveShapeId(null)
                      setActiveImageId(null)
                      setActiveTextBoxId(null)
                      setSelectedIds([])
                    }
                  }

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
                onContextMenu={(e) => {
                  const isObject = e.target.closest('.shape-container') || 
                                 e.target.closest('.image-container') || 
                                 e.target.closest('.text-box-shape') ||
                                 e.target.closest('.ProseMirror')
                  
                  if (!isObject) {
                    e.preventDefault()
                    e.stopPropagation()
                    blurAllEditors()
                    setContextMenu({ open: true, x: e.clientX, y: e.clientY, type: 'canvas', targetId: null })
                  }
                }}
                onClick={(e) => {
                  // Deselect objects when clicking outside them
                  const isObject = e.target.closest('.shape-container') || 
                                 e.target.closest('.image-container') || 
                                 e.target.closest('.text-box-shape')
                  
                  if (!isObject) {
                    setActiveShapeId(null)
                    setActiveImageId(null)
                    setActiveTextBoxId(null)
                    setSelectedIds([])
                    if (editor && !drawMode) editor.commands.focus()
                  }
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
                  pageCount={pageCount}
                  onCanvasPaste={() => canvasWithWorkspace.pasteFromCanvasRef.current?.()}
                />

                {/* Inserted Images */}
                {insertedImages.map((img) => {
                  const selected = selectedIds.includes(img.id) && (!cropState || cropState.imageId !== img.id)
                  const isCropping = cropState && cropState.imageId === img.id
                  return (
                    <div
                      key={img.id}
                      onClick={(e) => e.stopPropagation()}
                      onMouseDown={(e) => canvasWithWorkspace.handleImageMouseDown(e, img)}
                      onContextMenu={(e) => canvasWithWorkspace.handleImageContextMenu(e, img)}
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
                                onMouseDown={(e) => canvasWithWorkspace.handleCropHandleMouseDown(e, img, handle)}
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
                  const selected = selectedIds.includes(shape.id)
                  // Calculate offsets to center the shape if it's smaller than the minimum 6px box
                  const offsetX = (r.w - Math.abs(shape.w)) / 2;
                  const offsetY = (r.h - Math.abs(shape.h)) / 2;

                  return (
                    <div
                      key={shape.id}
                      onClick={(e) => e.stopPropagation()}
                      onMouseDown={(e) => canvasWithWorkspace.handleShapeMouseDown(e, shape)}
                      onContextMenu={(e) => canvasWithWorkspace.handleShapeContextMenu(e, shape)}
                      style={{ position: 'absolute', left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px`, zIndex: 500, cursor: drawMode ? 'crosshair' : 'move' }}
                    >
                      <svg width={r.w} height={r.h} style={{ overflow: 'visible', display: 'block' }}>
                        {shape.type === 'rectangle' && <rect x="0" y="0" width={r.w} height={r.h} fill={shape.fill} stroke={shape.stroke === 'transparent' ? 'none' : shape.stroke} strokeWidth={shape.stroke === 'transparent' ? 0 : (shape.strokeWidth || 2)} />}
                        {shape.type === 'circle' && <ellipse cx={r.w / 2} cy={r.h / 2} rx={r.w / 2} ry={r.h / 2} fill={shape.fill} stroke={shape.stroke === 'transparent' ? 'none' : shape.stroke} strokeWidth={shape.stroke === 'transparent' ? 0 : (shape.strokeWidth || 2)} />}
                        {shape.type === 'triangle' && <polygon points={`${r.w / 2},0 0,${r.h} ${r.w},${r.h}`} fill={shape.fill} stroke={shape.stroke === 'transparent' ? 'none' : shape.stroke} strokeWidth={shape.stroke === 'transparent' ? 0 : (shape.strokeWidth || 2)} />}
                        {shape.type === 'line' && (
                          <line 
                            x1={(shape.w < 0 ? Math.abs(shape.w) : 0) + offsetX} 
                            y1={(shape.h < 0 ? Math.abs(shape.h) : 0) + offsetY} 
                            x2={(shape.w < 0 ? 0 : Math.abs(shape.w)) + offsetX} 
                            y2={(shape.h < 0 ? 0 : Math.abs(shape.h)) + offsetY} 
                            stroke={shape.stroke === 'transparent' ? 'none' : shape.stroke} 
                            strokeWidth={shape.stroke === 'transparent' ? 0 : (shape.strokeWidth || 3)} 
                          />
                        )}
                      </svg>
                      {selected && (shape.type === 'line' ? ['start', 'end'] : ['nw', 'ne', 'sw', 'se']).map(handle => {
                        // Tính toán vị trí chính xác của 2 đầu line
                        const startX = shape.w < 0 ? Math.abs(shape.w) : 0;
                        const startY = shape.h < 0 ? Math.abs(shape.h) : 0;
                        const endX = shape.w < 0 ? 0 : Math.abs(shape.w);
                        const endY = shape.h < 0 ? 0 : Math.abs(shape.h);

                        const handleTop = (handle === 'start' ? startY : endY) + offsetY;
                        const handleLeft = (handle === 'start' ? startX : endX) + offsetX;

                        return (
                          <div key={handle}
                            onMouseDown={(e) => canvasWithWorkspace.handleShapeResizeHandleMouseDown(e, shape, handle)}
                            style={shape.type === 'line' ? {
                              position: 'absolute',
                              width: '10px',
                              height: '10px',
                              background: '#ffffff',
                              border: '2px solid #1d4ed8',
                              borderRadius: '50%',
                              left: `${handleLeft - 5}px`,
                              top: `${handleTop - 5}px`,
                              cursor: 'move',
                              zIndex: 10
                            } : {
                              position: 'absolute',
                              width: '8px',
                              height: '8px',
                              background: '#ffffff',
                              border: '1px solid #1d4ed8',
                              left: handle.includes('w') ? '-4px' : `${r.w - 4}px`,
                              top: handle.includes('n') ? '-4px' : `${r.h - 4}px`,
                              cursor: `${handle}-resize`
                            }}
                          />
                        );
                      })}
                    </div>
                  )
                })}

                {/* Text Boxes */}
                {textBoxes.map((textBox) => (
                  <TextBoxShape
                    key={textBox.id}
                    textBox={textBox}
                    isSelected={selectedIds.includes(textBox.id)}
                    onMouseDown={(e) => handleTextBoxMouseDown(e, textBox)}
                    onContextMenu={(e) => handleTextBoxContextMenu(e, textBox)}
                    onResizeHandleMouseDown={handleTextBoxResizeHandleMouseDown}
                    onUpdateContent={updateTextBoxContent}
                    onUpdateStyle={updateTextBoxStyle}
                    onSelectionChange={(styles) => setTextBoxStyles(styles)}
                    onEditingStart={() => setEditingTextBoxId(textBox.id)}
                    onEditingEnd={() => {
                      setEditingTextBoxId(null)
                      setTextBoxStyles(null)
                    }}
                    onClick={(e) => e.stopPropagation()}
                  />
                ))}
              </div>
            </div>
          </main>
        <TaskPane
          ref={paneRef}
          isPaneOpen={isPaneOpen}
          isLoading={isLoading}
          errorMsg={errorMsg}
          imagePreview={imagePreview}
          successCount={successCount}
          isDragging={isDragging}
          lastProcessedFile={lastProcessedFile}
          processImageFile={processImageFile}
          setIsDragging={setIsDragging}
          onClose={() => setIsPaneOpen(false)}
        />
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
          copyTextBox={copyTextBox}
          pasteTextBox={pasteTextBox}
          pasteFromCanvas={pasteFromCanvas}
          duplicateShape={duplicateShape}
          duplicateImage={duplicateImage}
          duplicateTextBox={duplicateTextBox}
          handleOpenResizeDialog={handleOpenResizeDialog}
          handleEditorCopy={handleEditorCopy}
          handleEditorCut={handleEditorCut}
          handleEditorPaste={handleEditorPaste}
          handleCopyForCanva={handleCopyForCanva}
          handleSelectAll={handleSelectAll}
          closeCtx={closeCtx}
          selectedIds={selectedIds}
          alignElements={alignElements}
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
        <SaveStatusIndicator saveStatus={saveStatus} />

        {/* Zoom Bar */}
        <ZoomBar zoomLevel={zoomLevel} setZoomLevel={setZoomLevel} />
      </div>
    </EditorBridgeProvider>
  )
}
