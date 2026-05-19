import React, { useState, useEffect, useRef, useCallback } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import html2canvas from 'html2canvas'
import { jsPDF } from 'jspdf'
import { GoogleGenerativeAI } from '@google/generative-ai'
import { Mark, Extension, Node, mergeAttributes } from '@tiptap/core'
import { MathEquation } from './MathEquation'
import './App.css'

const PAGE_WIDTH_PX = 794
const PAGE_HEIGHT_PX = 1123
const CM_PX = 37.8
const FIXED_VERTICAL_PADDING_PX = CM_PX
const FIXED_LEFT_PADDING_PX = CM_PX * 2
const FIXED_RIGHT_PADDING_PX = CM_PX
const DEFAULT_TAB_INTERVAL_CM = 1.25
const roundCm = (value) => Math.round(Number(value) * 100) / 100

const MATH_TEMPLATES = [
  { label: 'Fraction', latex: '__cmd__:\\frac', icon: '½' },
  { label: 'Square Root', latex: '__cmd__:\\sqrt', icon: '√' },
  { label: 'Power', latex: '__cmd__:^', icon: 'xʸ' },
  { label: 'Subscript', latex: '__cmd__:_', icon: 'xᵧ' },
  { label: 'Sum', latex: '__cmd__:\\sum', icon: '∑' },
  { label: 'Integral', latex: '__cmd__:\\int', icon: '∫' },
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

const DEFAULT_FONTS = ['Arial', 'Times New Roman', 'Georgia', 'Courier New']

/* -------------------------------------------------------------------------
   CUSTOM TIPTAP EXTENSIONS (Zero extra package dependencies)
   ------------------------------------------------------------------------- */

// 1. Custom Underline Mark Extension
const CustomUnderline = Mark.create({
  name: 'customUnderline',
  parseHTML() {
    return [
      { tag: 'u' },
      { style: 'text-decoration=underline' },
    ]
  },
  renderHTML({ HTMLAttributes }) {
    return ['u', HTMLAttributes, 0]
  },
})

// 2. Text Color Mark Extension
const TextColor = Mark.create({
  name: 'textColor',
  addAttributes() {
    return {
      color: {
        default: null,
        parseHTML: element => element.style.color || null,
        renderHTML: attributes => {
          if (!attributes.color) return {}
          return { style: `color: ${attributes.color}` }
        },
      },
    }
  },
  parseHTML() {
    return [
      {
        tag: 'span',
        getAttrs: element => element.style.color ? { color: element.style.color } : false,
      },
    ]
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', HTMLAttributes, 0]
  },
  addCommands() {
    return {
      setTextColor: color => ({ commands }) => {
        return commands.setMark(this.name, { color })
      },
      unsetTextColor: () => ({ commands }) => {
        return commands.unsetMark(this.name)
      },
    }
  },
})

// 3. Highlight Color Mark Extension
const TextHighlight = Mark.create({
  name: 'textHighlight',
  addAttributes() {
    return {
      color: {
        default: null,
        parseHTML: element => element.style.backgroundColor || null,
        renderHTML: attributes => {
          if (!attributes.color) return {}
          return { style: `background-color: ${attributes.color}` }
        },
      },
    }
  },
  parseHTML() {
    return [
      {
        tag: 'span',
        getAttrs: element => element.style.backgroundColor ? { color: element.style.backgroundColor } : false,
      },
    ]
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', HTMLAttributes, 0]
  },
  addCommands() {
    return {
      setTextHighlight: color => ({ commands }) => {
        return commands.setMark(this.name, { color })
      },
      unsetTextHighlight: () => ({ commands }) => {
        return commands.unsetMark(this.name)
      },
    }
  },
})

// 4. Font Size Mark Extension
const FontSize = Mark.create({
  name: 'fontSize',
  addAttributes() {
    return {
      size: {
        default: null,
        parseHTML: element => element.style.fontSize || null,
        renderHTML: attributes => {
          if (!attributes.size) return {}
          return { style: `font-size: ${attributes.size}` }
        },
      },
    }
  },
  parseHTML() {
    return [
      {
        tag: 'span',
        getAttrs: element => element.style.fontSize ? { size: element.style.fontSize } : false,
      },
    ]
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', HTMLAttributes, 0]
  },
  addCommands() {
    return {
      setFontSize: size => ({ commands }) => {
        return commands.setMark(this.name, { size })
      },
      unsetFontSize: () => ({ commands }) => {
        return commands.unsetMark(this.name)
      },
    }
  },
})

// 5. Font Family Mark Extension
const FontFamily = Mark.create({
  name: 'fontFamily',
  addAttributes() {
    return {
      font: {
        default: null,
        parseHTML: element => element.style.fontFamily || null,
        renderHTML: attributes => {
          if (!attributes.font) return {}
          return { style: `font-family: "${attributes.font}", sans-serif` }
        },
      },
    }
  },
  parseHTML() {
    return [
      {
        tag: 'span',
        getAttrs: element => element.style.fontFamily ? { font: element.style.fontFamily.replace(/"/g, '') } : false,
      },
    ]
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', HTMLAttributes, 0]
  },
  addCommands() {
    return {
      setFontFamily: font => ({ commands }) => {
        return commands.setMark(this.name, { font })
      },
      unsetFontFamily: () => ({ commands }) => {
        return commands.unsetMark(this.name)
      },
    }
  },
})

// 6. Global Block Alignment Attribute Extension
const TextAlign = Extension.create({
  name: 'textAlign',
  addGlobalAttributes() {
    return [
      {
        types: ['paragraph', 'heading'],
        attributes: {
          align: {
            default: null,
            parseHTML: element => element.style.textAlign || null,
            renderHTML: attributes => {
              if (!attributes.align) return {}
              return { style: `text-align: ${attributes.align}` }
            },
          },
        },
      },
    ]
  },
})

const TabStops = Extension.create({
  name: 'tabStops',
  addGlobalAttributes() {
    return [
      {
        types: ['paragraph'],
        attributes: {
          tabStops: {
            default: [],
            parseHTML: element => {
              const raw = element.getAttribute('data-tab-stops')
              if (!raw) return []
              try {
                const parsed = JSON.parse(raw)
                return Array.isArray(parsed) ? parsed : []
              } catch {
                return []
              }
            },
            renderHTML: attributes => {
              if (!attributes.tabStops || !Array.isArray(attributes.tabStops) || attributes.tabStops.length === 0) {
                return {}
              }
              return { 'data-tab-stops': JSON.stringify(attributes.tabStops) }
            },
          },
        },
      },
    ]
  },
  addKeyboardShortcuts() {
    return {
      Tab: () => {
        const editor = this.editor
        const { state, view } = editor
        const { from, to } = state.selection
        if (from !== to) return false
        const $from = state.selection.$from
        if (!$from.parent || !$from.parent.isTextblock) return false

        let caretLeft
        try {
          caretLeft = view.coordsAtPos(from).left
        } catch {
          return false
        }

        const pageEl = view.dom.closest('.page-editor-container')
        const pageRect = pageEl?.getBoundingClientRect()
        const contentStartX = pageRect ? (pageRect.left + FIXED_LEFT_PADDING_PX) : view.dom.getBoundingClientRect().left
        const cursorContentX = Math.max(0, caretLeft - contentStartX)

        const paragraphAttrs = editor.getAttributes('paragraph')
        const tabStops = Array.isArray(paragraphAttrs.tabStops) ? paragraphAttrs.tabStops : []
        const sortedStops = tabStops
          .map(stop => (typeof stop === 'number'
            ? { positionCm: stop, leader: 'none' }
            : { positionCm: stop?.positionCm, leader: stop?.leader || 'none' }))
          .filter(stop => Number.isFinite(stop.positionCm))
          .sort((a, b) => a.positionCm - b.positionCm)

        const nextStop = sortedStops.find(stop => (stop.positionCm * CM_PX) > cursorContentX + 1)
        const defaultPx = DEFAULT_TAB_INTERVAL_CM * CM_PX
        const targetContentX = nextStop
          ? (nextStop.positionCm * CM_PX)
          : ((Math.floor(cursorContentX / defaultPx) + 1) * defaultPx)
        const deltaPx = Math.max(1, targetContentX - cursorContentX)
        const leader = nextStop?.leader || 'none'
        const style = window.getComputedStyle(view.dom)
        const fontSize = parseFloat(style.fontSize) || 15
        const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d')
        const char = leader === 'dot' ? '.' : leader === 'dash' ? '-' : leader === 'underline' ? '_' : ' '
        const charWidth = (() => {
          if (!ctx) return Math.max(1, fontSize * 0.55)
          ctx.font = `${style.fontWeight || '400'} ${fontSize}px ${style.fontFamily || 'Arial'}`
          return Math.max(1, ctx.measureText(char).width)
        })()
        const count = Math.max(1, Math.round(deltaPx / charWidth))
        const text = char.repeat(count)
        editor.chain().focus().insertContent(text).run()
        return true
      },
    }
  },
})

// 7. IndexedDB Helper Functions for Workspace Auto-save
const DB_NAME = 'math-editor-db'
const STORE_NAME = 'workspaces'
const META_KEY = 'math-editor-active-workspace'

// Recursive helper to filter out "pageBreak" nodes from TipTap JSON structure
const cleanDocumentNode = (node) => {
  if (!node || typeof node !== 'object') return node;

  if (Array.isArray(node)) {
    return node.map(cleanDocumentNode);
  }

  // If this is a page object in pages state: { id, content }
  if ('id' in node && 'content' in node) {
    return {
      ...node,
      content: cleanDocumentNode(node.content)
    };
  }

  const newNode = { ...node };
  if (Array.isArray(newNode.content)) {
    newNode.content = newNode.content
      .filter(child => child && child.type !== 'pageBreak')
      .map(cleanDocumentNode);
  }

  return newNode;
};

const openDB = () => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 3)
    request.onupgradeneeded = (event) => {
      const db = event.target.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' })
      }
    }
    request.onsuccess = (event) => {
      resolve(event.target.result)
    }
    request.onerror = (event) => {
      reject(event.target.error)
    }
  })
}

export const saveWorkspaceToDB = async (workspace) => {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite')
    const store = transaction.objectStore(STORE_NAME)
    const request = store.put({ ...workspace, updatedAt: Date.now() })
    request.onsuccess = () => resolve()
    request.onerror = (e) => reject(e.target.error)
  })
}

export const loadWorkspaceFromDB = async (id) => {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readonly')
    const store = transaction.objectStore(STORE_NAME)
    const request = store.get(id)
    request.onsuccess = () => resolve(request.result)
    request.onerror = (e) => reject(e.target.error)
  })
}

export const listWorkspacesFromDB = async () => {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readonly')
    const store = transaction.objectStore(STORE_NAME)
    const request = store.getAll()
    request.onsuccess = () => resolve(request.result || [])
    request.onerror = (e) => reject(e.target.error)
  })
}

export const deleteWorkspaceFromDB = async (id) => {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite')
    const store = transaction.objectStore(STORE_NAME)
    const request = store.delete(id)
    request.onsuccess = () => resolve()
    request.onerror = (e) => reject(e.target.error)
  })
}

/* -------------------------------------------------------------------------
   MAIN COMPONENT
   ------------------------------------------------------------------------- */

/* -------------------------------------------------------------------------
   PAGE EDITOR COMPONENT
   ------------------------------------------------------------------------- */
// Check if a TipTap JSON node content is empty
const isPageJSONEmpty = (json) => {
  if (!json || !json.content) return true;
  if (json.content.length === 0) return true;
  if (json.content.length === 1) {
    const node = json.content[0];
    if (node.type === 'paragraph' && (!node.content || node.content.length === 0)) {
      return true;
    }
  }
  return false;
};

function PageEditor({ id, initialContent, onFocus, onUpdate, onSelectionUpdate, editorsRef, onCheckFlow, onBackspaceAtStart, onContextMenu }) {
  const checkTimerRef = useRef(null);

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (checkTimerRef.current) clearTimeout(checkTimerRef.current);
    };
  }, []);

  const editor = useEditor({
    extensions: [
      StarterKit,
      MathEquation,
      CustomUnderline,
      TextColor,
      TextHighlight,
      FontSize,
      FontFamily,
      TextAlign,
      TabStops,
    ],
    content: initialContent,
    editorProps: {
      attributes: {
        class: 'prose focus:outline-none math-editor-content',
      },
      handleKeyDown(view, event) {
        if (window.hasActiveCanvas) {
          return true; // Swallow all keys inside TipTap when a canvas shape or image is selected
        }
        if (event.key === 'Backspace') {
          const { selection } = view.state;
          if (selection.empty && selection.anchor === 1) {
            onBackspaceAtStart(id);
            return true; // prevent default Backspace behavior
          }
        }
        return false;
      }
    },
    onUpdate({ editor }) {
      onUpdate(id, editor.getJSON(), editor);

      // Debounce the overflow and merge check by 300ms
      if (checkTimerRef.current) clearTimeout(checkTimerRef.current);
      checkTimerRef.current = setTimeout(() => {
        onCheckFlow(id);
      }, 300);
    },
    onFocus({ editor }) {
      onFocus(id, editor);
    },
    onSelectionUpdate({ editor }) {
      if (onSelectionUpdate) {
        onSelectionUpdate(id, editor);
      }
    }
  });

  // Keep the editorsRef map up-to-date
  useEffect(() => {
    if (editor) {
      editorsRef.current[id] = editor;
      return () => {
        delete editorsRef.current[id];
      };
    }
  }, [editor, id, editorsRef]);

  return (
    <div
      className="page-editor-container"
      onContextMenu={(e) => {
        if (onContextMenu) {
          onContextMenu(e, editor);
        }
      }}
      onMouseDown={() => {
        if (editor) {
          editor.commands.focus();
        }
      }}
      onClick={() => {
        if (editor) {
          editor.commands.focus();
        }
      }}
    >
      <EditorContent
        editor={editor}
        onMouseDown={() => {
          if (editor) {
            editor.commands.focus();
          }
        }}
        onClick={() => {
          if (editor) {
            editor.commands.focus();
          }
        }}
      />
    </div>
  );
}
// Memoize so that root-state updates (toolbar, shapes, zoom) don't re-render
// individual page editors. Callbacks must be stable (useCallback) for this to work.
const MemoPageEditor = React.memo(PageEditor);

/* -------------------------------------------------------------------------
   MAIN COMPONENT
   ------------------------------------------------------------------------- */

export default function App() {
  const [isPaneOpen, setIsPaneOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState(null)
  const [imagePreview, setImagePreview] = useState(null)
  const [successCount, setSuccessCount] = useState(null)
  const [lastProcessedFile, setLastProcessedFile] = useState(null)
  const [isDragging, setIsDragging] = useState(false)

  // Custom Font Import states
  const [importedFonts, setImportedFonts] = useState([])
  const [importFontName, setImportFontName] = useState('')
  const [showFontInput, setShowFontInput] = useState(false)

  // Color picker popover coordinates and active state
  const [activeColorPicker, setActiveColorPicker] = useState(null) // 'text' | 'highlight' | null
  const [pickerPosition, setPickerPosition] = useState({ top: 0, left: 0 })

  // Multi-Page state
  const [pages, _setPages] = useState([{ id: 'page-1', content: { type: 'doc', content: [{ type: 'paragraph' }] } }])
  const pagesRef = useRef(pages)
  const setPages = (newPages) => {
    const value = typeof newPages === 'function' ? newPages(pagesRef.current) : newPages;
    pagesRef.current = value;
    _setPages(value);
  }
  const [activePageId, setActivePageId] = useState('page-1')
  const [activeEditor, setActiveEditor] = useState(null)
  const [restoreCounter, setRestoreCounter] = useState(0)

  const editorsRef = useRef({}) // Map of pageId -> editorInstance

  // Page Count is pages.length
  const pageCount = pages.length

  // Scroll tracking for fixed vertical ruler synchronization
  const [scrollTop, setScrollTop] = useState(0)
  const fileInputRef = useRef(null)
  const paneRef = useRef(null)

  // IndexedDB Auto-save states and refs
  const [saveStatus, setSaveStatus] = useState('All changes saved')
  const saveTimeoutRef = useRef(null)
  const isRestoringRef = useRef(true)

  // Workspace Management States
  const [currentWorkspaceId, _setCurrentWorkspaceId] = useState(() => localStorage.getItem(META_KEY) || `ws-${Date.now()}`)
  const workspaceIdRef = useRef(currentWorkspaceId)
  const setCurrentWorkspaceId = (id) => {
    localStorage.setItem(META_KEY, id)
    workspaceIdRef.current = id
    _setCurrentWorkspaceId(id)
  }

  const [workspaceTitle, _setWorkspaceTitle] = useState('Untitled Document')
  const workspaceTitleRef = useRef(workspaceTitle)
  const setWorkspaceTitle = (title) => {
    workspaceTitleRef.current = title
    _setWorkspaceTitle(title)
  }

  const [workspacesList, setWorkspacesList] = useState([])
  const [isTransitioning, setIsTransitioning] = useState(false)
  const horizontalRulerRef = useRef(null)
  const [draggingTabIndex, setDraggingTabIndex] = useState(null)
  const [tabDialog, setTabDialog] = useState({
    open: false,
    index: -1,
    positionCm: 0,
    leader: 'none',
  })
  const [activeRibbonTab, setActiveRibbonTab] = useState('home')
  const [drawMode, setDrawMode] = useState(null)

  const [shapes, _setShapes] = useState([])
  const shapesRef = useRef(shapes)
  const setShapes = (newShapes) => {
    const value = typeof newShapes === 'function' ? newShapes(shapesRef.current) : newShapes;
    shapesRef.current = value;
    _setShapes(value);
  }

  const [insertedImages, _setInsertedImages] = useState([])
  const insertedImagesRef = useRef(insertedImages)
  const setInsertedImages = (newImages) => {
    const value = typeof newImages === 'function' ? newImages(insertedImagesRef.current) : newImages;
    insertedImagesRef.current = value;
    _setInsertedImages(value);
  }

  const [activeShapeId, setActiveShapeId] = useState(null)
  const [activeImageId, setActiveImageId] = useState(null)
  const [contextMenu, setContextMenu] = useState({ open: false, x: 0, y: 0, type: null, targetId: null, editorInstance: null })
  const [resizeDialog, setResizeDialog] = useState({ open: false, imageId: null, width: 0, height: 0 })
  const [shapeContextMenu, setShapeContextMenu] = useState({ open: false, x: 0, y: 0, targetId: null, targetType: null })
  const [cropState, setCropState] = useState(null)
  const [isImageMenuOpen, setIsImageMenuOpen] = useState(false)
  const [isShapesMenuOpen, setIsShapesMenuOpen] = useState(false)
  const [fontSizeInputValue, setFontSizeInputValue] = useState(null)
  const [currentFontFamily, setCurrentFontFamily] = useState('')
  const [currentFontSize, setCurrentFontSize] = useState(16)
  const currentFontFamilyRef = useRef('')
  const currentFontSizeRef = useRef(16)
  const [isFontSizeDropdownOpen, setIsFontSizeDropdownOpen] = useState(false)
  const [zoomLevel, setZoomLevel] = useState(100)
  const [tick, setTick] = useState(0)
  const drawStateRef = useRef(null)
  const dragShapeRef = useRef(null)
  const imageInsertInputRef = useRef(null)
  const lastActiveMathFieldRef = useRef(null)
  const contextMenuMathFieldRef = useRef(null)
  const contextMenuMathFieldTextareaRef = useRef(null)
  const canvasHistoryRef = useRef([]) // Independent undo stack for shapes/images
  const canvasRedoHistoryRef = useRef([])
  const [unifiedTimeline, setUnifiedTimeline] = useState([])
  const [unifiedRedoTimeline, setUnifiedRedoTimeline] = useState([])
  const isPerformingUndoRedoRef = useRef(false)

  useEffect(() => {
    window.lastActiveMathFieldRef = lastActiveMathFieldRef
    window.clearCanvasSelection = () => {
      setActiveShapeId(null)
      setActiveImageId(null)
    }
    return () => {
      window.lastActiveMathFieldRef = null
      window.clearCanvasSelection = null
    }
  }, [])

  const blurAllEditors = () => {
    Object.values(editorsRef.current).forEach(ed => {
      if (ed && typeof ed.commands.blur === 'function') {
        ed.commands.blur();
      }
    });
    setActiveEditor(null);
    window.getSelection()?.removeAllRanges();
    if (document.activeElement && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  // Save/Load canvas and unified history stacks from localStorage
  const saveCanvasUndoHistory = (val) => {
    canvasHistoryRef.current = val;
    localStorage.setItem(`${currentWorkspaceId}_canvas_undo_history`, JSON.stringify(val));
  }

  const saveCanvasRedoHistory = (val) => {
    canvasRedoHistoryRef.current = val;
    localStorage.setItem(`${currentWorkspaceId}_canvas_redo_history`, JSON.stringify(val));
  }

  const saveUnifiedTimeline = (val) => {
    setUnifiedTimeline(val);
    localStorage.setItem(`${currentWorkspaceId}_unified_timeline`, JSON.stringify(val));
  }

  const saveUnifiedRedoTimeline = (val) => {
    setUnifiedRedoTimeline(val);
    localStorage.setItem(`${currentWorkspaceId}_unified_redo_timeline`, JSON.stringify(val));
  }

  // Load from localStorage on workspace load
  useEffect(() => {
    if (!currentWorkspaceId) return;
    try {
      const undoHist = localStorage.getItem(`${currentWorkspaceId}_canvas_undo_history`);
      const redoHist = localStorage.getItem(`${currentWorkspaceId}_canvas_redo_history`);
      const timeline = localStorage.getItem(`${currentWorkspaceId}_unified_timeline`);
      const redoTimeline = localStorage.getItem(`${currentWorkspaceId}_unified_redo_timeline`);

      canvasHistoryRef.current = undoHist ? JSON.parse(undoHist) : [];
      canvasRedoHistoryRef.current = redoHist ? JSON.parse(redoHist) : [];
      setUnifiedTimeline(timeline ? JSON.parse(timeline) : []);
      setUnifiedRedoTimeline(redoTimeline ? JSON.parse(redoTimeline) : []);
    } catch (e) {
      console.error('Failed to load canvas history:', e);
      canvasHistoryRef.current = [];
      canvasRedoHistoryRef.current = [];
      setUnifiedTimeline([]);
      setUnifiedRedoTimeline([]);
    }
  }, [currentWorkspaceId]);

  const pushCanvasHistory = () => {
    // 1. Push previous shapes + images state to canvas undo history
    const newUndoStack = [
      ...canvasHistoryRef.current,
      { shapes: [...shapesRef.current], insertedImages: [...insertedImagesRef.current] }
    ].slice(-50);
    saveCanvasUndoHistory(newUndoStack);

    // 2. Clear canvas redo history on new action
    saveCanvasRedoHistory([]);

    // 3. Push "canvas" to unified timeline
    const newTimeline = [...unifiedTimeline, 'canvas'].slice(-100);
    saveUnifiedTimeline(newTimeline);

    // 4. Clear unified redo timeline
    saveUnifiedRedoTimeline([]);
  }

  const onTextChangeTrack = useCallback(() => {
    if (isPerformingUndoRedoRef.current) return;

    // Check if the last entry in unifiedTimeline is already 'text'
    // To prevent duplicate 'text' entries for continuous typing
    if (unifiedTimeline[unifiedTimeline.length - 1] !== 'text') {
      const newTimeline = [...unifiedTimeline, 'text'].slice(-100);
      saveUnifiedTimeline(newTimeline);
      // Clear redo timelines on new user text action
      saveUnifiedRedoTimeline([]);
    }
  }, [unifiedTimeline, currentWorkspaceId]);

  const onTextChangeTrackRef = useRef(null);
  onTextChangeTrackRef.current = onTextChangeTrack;

  const performUndo = () => {
    isPerformingUndoRedoRef.current = true;
    try {
      if (unifiedTimeline.length > 0) {
        const nextTimeline = [...unifiedTimeline];
        const actionType = nextTimeline.pop();

        if (actionType === 'canvas') {
          if (canvasHistoryRef.current.length > 0) {
            // Undo canvas action
            const currentSnapshot = { shapes: [...shapesRef.current], insertedImages: [...insertedImagesRef.current] };
            const newRedoStack = [...canvasRedoHistoryRef.current, currentSnapshot].slice(-50);
            saveCanvasRedoHistory(newRedoStack);

            const prev = canvasHistoryRef.current[canvasHistoryRef.current.length - 1];
            saveCanvasUndoHistory(canvasHistoryRef.current.slice(0, -1));

            setShapes(prev.shapes);
            setInsertedImages(prev.insertedImages);
            setActiveShapeId(null);
            setActiveImageId(null);

            saveUnifiedTimeline(nextTimeline);
            saveUnifiedRedoTimeline([...unifiedRedoTimeline, 'canvas'].slice(-100));
          } else {
            // No canvas history left, remove this element from timeline and try next
            saveUnifiedTimeline(nextTimeline);
            setTimeout(performUndo, 0);
          }
        } else if (actionType === 'text') {
          if (editor && editor.can().undo()) {
            editor.chain().focus().undo().run();
            saveUnifiedTimeline(nextTimeline);
            saveUnifiedRedoTimeline([...unifiedRedoTimeline, 'text'].slice(-100));
          } else {
            // No text undo left in editor, remove this element from timeline and try next
            saveUnifiedTimeline(nextTimeline);
            setTimeout(performUndo, 0);
          }
        }
      } else {
        // Fallback: if timeline is empty but editor can undo, just undo editor
        if (editor && editor.can().undo()) {
          editor.chain().focus().undo().run();
        }
      }
    } finally {
      isPerformingUndoRedoRef.current = false;
    }
  }

  const performRedo = () => {
    isPerformingUndoRedoRef.current = true;
    try {
      if (unifiedRedoTimeline.length > 0) {
        const nextRedoTimeline = [...unifiedRedoTimeline];
        const actionType = nextRedoTimeline.pop();

        if (actionType === 'canvas') {
          if (canvasRedoHistoryRef.current.length > 0) {
            // Redo canvas action
            const currentSnapshot = { shapes: [...shapesRef.current], insertedImages: [...insertedImagesRef.current] };
            const newUndoStack = [...canvasHistoryRef.current, currentSnapshot].slice(-50);
            saveCanvasUndoHistory(newUndoStack);

            const next = canvasRedoHistoryRef.current[canvasRedoHistoryRef.current.length - 1];
            saveCanvasRedoHistory(canvasRedoHistoryRef.current.slice(0, -1));

            setShapes(next.shapes);
            setInsertedImages(next.insertedImages);
            setActiveShapeId(null);
            setActiveImageId(null);

            saveUnifiedRedoTimeline(nextRedoTimeline);
            saveUnifiedTimeline([...unifiedTimeline, 'canvas'].slice(-100));
          } else {
            // No canvas redo left, remove from redo timeline and try next
            saveUnifiedRedoTimeline(nextRedoTimeline);
            setTimeout(performRedo, 0);
          }
        } else if (actionType === 'text') {
          if (editor && editor.can().redo()) {
            editor.chain().focus().redo().run();
            saveUnifiedRedoTimeline(nextRedoTimeline);
            saveUnifiedTimeline([...unifiedTimeline, 'text'].slice(-100));
          } else {
            // No text redo left, remove from redo timeline and try next
            saveUnifiedRedoTimeline(nextRedoTimeline);
            setTimeout(performRedo, 0);
          }
        }
      } else {
        // Fallback: if redo timeline is empty but editor can redo, just redo editor
        if (editor && editor.can().redo()) {
          editor.chain().focus().redo().run();
        }
      }
    } finally {
      isPerformingUndoRedoRef.current = false;
    }
  }

  // The active editor
  const editor = activeEditor || editorsRef.current[activePageId] || Object.values(editorsRef.current)[0];

  useEffect(() => {
    if (editor) {
      window.__editor = editor;
    }
  }, [editor]);

  // Handle Ctrl + Mouse Scroll to zoom editor canvas instead of the full browser page
  useEffect(() => {
    const handleGlobalWheel = (e) => {
      if (e.ctrlKey) {
        e.preventDefault();
        if (e.deltaY < 0) {
          // Zoom in
          setZoomLevel((prev) => Math.min(200, prev + 5));
        } else if (e.deltaY > 0) {
          // Zoom out
          setZoomLevel((prev) => Math.max(50, prev - 5));
        }
      }
    };

    window.addEventListener('wheel', handleGlobalWheel, { passive: false });
    return () => {
      window.removeEventListener('wheel', handleGlobalWheel);
    };
  }, []);

  const currentTabStops = editor && Array.isArray(editor.getAttributes('paragraph')?.tabStops)
    ? editor
      .getAttributes('paragraph')
      .tabStops
      .map(stop => (typeof stop === 'number'
        ? { positionCm: stop, leader: 'none' }
        : { positionCm: stop?.positionCm, leader: stop?.leader || 'none' }))
      .filter(stop => Number.isFinite(stop.positionCm))
      .sort((a, b) => a.positionCm - b.positionCm)
    : []

  const setParagraphTabStops = (stops) => {
    if (!editor) return
    const normalized = [...stops]
      .map(stop => ({
        positionCm: roundCm(Number(stop.positionCm)),
        leader: stop.leader || 'none',
      }))
      .filter(stop => Number.isFinite(stop.positionCm))
      .sort((a, b) => a.positionCm - b.positionCm)
    editor.chain().focus().updateAttributes('paragraph', { tabStops: normalized }).run()
  }

  // Trigger full IndexedDB auto-save
  const triggerAutoSave = () => {
    if (isRestoringRef.current) return;

    setSaveStatus('Saving...')
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current)
    }
    saveTimeoutRef.current = setTimeout(async () => {
      if (isRestoringRef.current) return;
      try {
        const workspaceData = {
          id: workspaceIdRef.current,
          title: workspaceTitleRef.current,
          pages: pagesRef.current,
          shapes: shapesRef.current,
          insertedImages: insertedImagesRef.current,
        };
        await saveWorkspaceToDB(workspaceData)

        // Also update the workspace list title dynamically
        setWorkspacesList(prev => prev.map(ws => ws.id === workspaceData.id ? { ...ws, title: workspaceData.title } : ws))

        const timeStr = new Date().toLocaleTimeString()
        setSaveStatus(`Saved ${timeStr}`)
        setTimeout(() => {
          setSaveStatus('All changes saved')
        }, 3000)
      } catch (err) {
        console.error('Failed to auto-save to IndexedDB:', err)
        setSaveStatus('Save failed')
      }
    }, 1500);
  }

  // Trigger auto-save when shapes, images, or title change
  useEffect(() => {
    if (!isRestoringRef.current) {
      triggerAutoSave();
    }
  }, [shapes, insertedImages, workspaceTitle]);

  const handleNewWorkspace = async () => {
    const newId = `ws-${Date.now()}`;

    // Auto-increment title if 'Untitled Document' already exists
    let baseTitle = 'Untitled Document';
    let title = baseTitle;
    let counter = 1;
    const existingTitles = workspacesList.map(ws => ws.title || 'Untitled Document');
    while (existingTitles.includes(title)) {
      title = `${baseTitle} (${counter})`;
      counter++;
    }

    const newDoc = {
      id: newId,
      title: title,
      pages: [{ id: 'page-1', content: { type: 'doc', content: [{ type: 'paragraph' }] } }],
      shapes: [],
      insertedImages: [],
      updatedAt: Date.now()
    };
    await saveWorkspaceToDB(newDoc);
    setWorkspacesList(prev => [...prev, newDoc]);
    await switchWorkspace(newId);
  };

  const switchWorkspace = async (id) => {
    if (id === workspaceIdRef.current) return;

    setIsTransitioning(true);
    await new Promise(r => setTimeout(r, 180)); // Wait for fade-out animation

    isRestoringRef.current = true;
    setActiveEditor(null); // Reset active editor to prevent referencing a destroyed editor instance during unmount
    setCurrentWorkspaceId(id);
    const ws = await loadWorkspaceFromDB(id);
    if (ws) {
      setWorkspaceTitle(ws.title || 'Untitled Document');
      setShapes(ws.shapes || []);
      setInsertedImages(ws.insertedImages || []);

      const cleanedDoc = cleanDocumentNode(ws.pages);
      if (Array.isArray(cleanedDoc) && cleanedDoc.length > 0) {
        setPages(cleanedDoc);
        setActivePageId(cleanedDoc[0].id);
      } else {
        setPages([{ id: 'page-1', content: cleanedDoc }]);
        setActivePageId('page-1');
      }
    }
    setTimeout(() => {
      isRestoringRef.current = false;
      setRestoreCounter(c => c + 1);
      setTimeout(() => {
        setIsTransitioning(false); // Start fade-in animation
      }, 50);
    }, 100);
  };

  const deleteCurrentWorkspace = async () => {
    if (workspacesList.length <= 1) return; // Don't delete last workspace
    if (!window.confirm("Are you sure you want to delete this document? This cannot be undone.")) return;

    const currentId = workspaceIdRef.current;
    await deleteWorkspaceFromDB(currentId);

    const newList = workspacesList.filter(ws => ws.id !== currentId);
    setWorkspacesList(newList);

    if (newList.length > 0) {
      await switchWorkspace(newList[0].id);
    }
  };

  const onPageContentChange = (pageId, json) => {
    if (isRestoringRef.current) return;

    // Update the changed page content
    let updatedPages = pagesRef.current.map(p => p.id === pageId ? { ...p, content: json } : p);

    // Check if any page (other than first page, index 0) is empty
    let pageRemoved = false;
    let targetFocusPageId = null;

    const filteredPages = [];
    for (let i = 0; i < updatedPages.length; i++) {
      const page = updatedPages[i];
      if (i > 0 && isPageJSONEmpty(page.content)) {
        pageRemoved = true;
        if (filteredPages.length > 0) {
          targetFocusPageId = filteredPages[filteredPages.length - 1].id;
        }
      } else {
        filteredPages.push(page);
      }
    }

    if (pageRemoved) {
      pagesRef.current = filteredPages;
      _setPages(filteredPages);

      if (targetFocusPageId) {
        setActivePageId(targetFocusPageId);
        const prevEditor = editorsRef.current[targetFocusPageId];
        if (prevEditor) {
          setTimeout(() => {
            prevEditor.commands.focus('end');
          }, 10);
        }
      }
    } else {
      pagesRef.current = updatedPages;
      _setPages(updatedPages);
    }

    triggerAutoSave();
  }

  const onBackspaceAtStart = (pageId) => {
    const curIndex = pagesRef.current.findIndex(p => p.id === pageId);
    if (curIndex <= 0) return; // Keep the first page always

    const prevPage = pagesRef.current[curIndex - 1];
    const prevPageId = prevPage.id;
    const currentEd = editorsRef.current[pageId];

    const isCurrentPageEmpty = currentEd && currentEd.isEmpty;

    if (isCurrentPageEmpty) {
      // Delete the current page
      pagesRef.current = pagesRef.current.filter(p => p.id !== pageId);
      _setPages(pagesRef.current);
    }

    // Focus the end of the previous page
    setActivePageId(prevPageId);
    const prevEditor = editorsRef.current[prevPageId];
    if (prevEditor) {
      prevEditor.commands.focus('end');
    }

    triggerAutoSave();
  };

  const isFlowingRef = useRef(false);
  const checkPageFlowAndMerge = (pageId) => {
    if (isFlowingRef.current) return;
    const currentEd = editorsRef.current[pageId];
    if (!currentEd || !currentEd.view || !currentEd.view.dom) return;

    const dom = currentEd.view.dom;
    const PAGE_CONTENT_HEIGHT = 1047;
    const { doc } = currentEd.state;

    // 1. CHECK OVERFLOW (scrollHeight > 1047)
    if (dom.scrollHeight > PAGE_CONTENT_HEIGHT) {
      if (doc.childCount > 1) {
        const lastBlock = doc.lastChild;
        if (lastBlock) {
          isFlowingRef.current = true;
          try {
            const lastNodeJSON = lastBlock.toJSON();
            const startPos = doc.content.size - lastBlock.nodeSize;
            const endPos = doc.content.size;

            currentEd.commands.deleteRange({ from: startPos, to: endPos });

            const curIndex = pagesRef.current.findIndex(p => p.id === pageId);
            if (curIndex !== -1) {
              const nextPageIndex = curIndex + 1;
              if (nextPageIndex < pagesRef.current.length) {
                const nextPageId = pagesRef.current[nextPageIndex].id;
                const nextEditorInstance = editorsRef.current[nextPageId];
                if (nextEditorInstance) {
                  nextEditorInstance.commands.insertContentAt(0, lastNodeJSON);
                  nextEditorInstance.commands.focus();
                }
              } else {
                const newPageId = `page-${Date.now()}`;
                setPages(prev => [
                  ...prev,
                  { id: newPageId, content: { type: 'doc', content: [lastNodeJSON] } }
                ]);
                setActivePageId(newPageId);
              }
            }
          } finally {
            // Keep trying overflow check until scrollHeight <= 1047
            setTimeout(() => {
              isFlowingRef.current = false;
              checkPageFlowAndMerge(pageId);
            }, 100);
          }
        }
      }
      return; // Do not check merge if we overflowed
    }

    // 2. CHECK MERGE BACK (previous page scrollHeight < 800)
    const curIndex = pagesRef.current.findIndex(p => p.id === pageId);
    if (curIndex > 0) {
      const prevPage = pagesRef.current[curIndex - 1];
      const prevEditor = editorsRef.current[prevPage.id];
      if (prevEditor && prevEditor.view && prevEditor.view.dom) {
        const prevDom = prevEditor.view.dom;
        if (prevDom.scrollHeight < 800) {
          if (doc.childCount > 0) {
            const firstBlock = doc.firstChild;
            const firstChildDom = dom.firstElementChild;
            const firstChildHeight = firstChildDom ? (firstChildDom.offsetHeight + 30) : 0; // +30px safety buffer

            // Only merge if it safely fits on the previous page without overflowing it
            if (firstBlock && (prevDom.scrollHeight + firstChildHeight < 1047)) {
              isFlowingRef.current = true;
              try {
                const firstNodeJSON = firstBlock.toJSON();
                // Delete first node of current page
                currentEd.commands.deleteRange({ from: 0, to: firstBlock.nodeSize });

                // Append at the end of previous page
                const prevDocSize = prevEditor.state.doc.content.size;
                prevEditor.commands.insertContentAt(prevDocSize, firstNodeJSON);
                prevEditor.commands.focus();
              } finally {
                setTimeout(() => {
                  isFlowingRef.current = false;
                }, 100);
              }
            }
          }
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Stable callbacks for MemoPageEditor — these never change identity so
  // React.memo's shallow-prop check holds on every keystroke, preventing
  // toolbar / ruler / SVG re-renders from page typing.
  // ---------------------------------------------------------------------------

  // Store the latest function bodies in refs so useCallback deps stay empty.
  const onPageContentChangeRef = useRef(null);
  onPageContentChangeRef.current = onPageContentChange;

  const onBackspaceAtStartRef = useRef(null);
  onBackspaceAtStartRef.current = onBackspaceAtStart;

  const checkPageFlowAndMergeRef = useRef(null);
  checkPageFlowAndMergeRef.current = checkPageFlowAndMerge;

  const stableOnUpdate = useCallback((pageId, json, editorInstance) => {
    onPageContentChangeRef.current(pageId, json);
    if (editorInstance && editorInstance.can().undo()) {
      if (onTextChangeTrackRef.current) {
        onTextChangeTrackRef.current();
      }
    }
  }, []);

  const stableOnBackspaceAtStart = useCallback((pageId) => {
    onBackspaceAtStartRef.current(pageId);
  }, []);

  const stableOnCheckFlow = useCallback((pageId) => {
    checkPageFlowAndMergeRef.current(pageId);
  }, []);

  const stableOnFocus = useCallback((pageId, editorInstance) => {
    setActivePageId(pageId);
    setActiveEditor(editorInstance);
  }, []);

  const stableOnSelectionUpdate = useCallback((pageId, editorInstance) => {
    setActivePageId(pageId);
    setActiveEditor(editorInstance);

    const family = editorInstance.getAttributes('textStyle').fontFamily || '';
    if (family !== currentFontFamilyRef.current) {
      currentFontFamilyRef.current = family;
      setCurrentFontFamily(family);
    }

    const sizeAttr = editorInstance.getAttributes('fontSize').size;
    const size = sizeAttr ? parseInt(sizeAttr) : 16;
    if (size !== currentFontSizeRef.current) {
      currentFontSizeRef.current = size;
      setCurrentFontSize(size);
    }
  }, []);

  const stableOnContextMenu = useCallback((e, editorInstance) => {
    e.preventDefault();
    const inlineWrapper = e.target.closest('.mathquill-inline-wrapper');
    const isMath = !!inlineWrapper ||
      !!e.target.closest('.mathquill-editor-wrapper') ||
      !!e.target.closest('.mathquill-editable-field') ||
      !!e.target.closest('.mathquill-katex-confirmed');

    let latexStr = '';
    if (inlineWrapper) {
      latexStr = inlineWrapper.getAttribute('data-latex') || '';
    }
    if (isMath) {
      contextMenuMathFieldRef.current = window.activeMathField;
      contextMenuMathFieldTextareaRef.current = window.activeMathFieldTextarea;
    } else {
      contextMenuMathFieldRef.current = null;
      contextMenuMathFieldTextareaRef.current = null;
    }
    setContextMenu({
      open: true,
      x: e.clientX,
      y: e.clientY,
      type: 'editor',
      targetId: null,
      editorInstance,
      isMath,
      latex: latexStr,
    });
  }, []);


  const getRulerXFromClientX = (clientX) => {
    if (!horizontalRulerRef.current) return null
    const rect = horizontalRulerRef.current.getBoundingClientRect()
    const raw = (clientX - rect.left) / (zoomLevel / 100)
    return Math.min(PAGE_WIDTH_PX, Math.max(0, raw))
  }

  const CONTENT_WIDTH_PX = PAGE_WIDTH_PX - FIXED_LEFT_PADDING_PX - FIXED_RIGHT_PADDING_PX
  const toContentX = (rulerX) => Math.min(CONTENT_WIDTH_PX, Math.max(0, rulerX - FIXED_LEFT_PADDING_PX))
  const toRulerX = (contentX) => FIXED_LEFT_PADDING_PX + contentX

  const openTabDialog = (index) => {
    const stop = currentTabStops[index]
    if (!stop) return
    setTabDialog({
      open: true,
      index,
      positionCm: roundCm(stop.positionCm),
      leader: stop.leader || 'none',
    })
  }

  const handleAddPage = () => {
    const newPageId = `page-${Date.now()}`;
    setPages(prev => [
      ...prev,
      { id: newPageId, content: { type: 'doc', content: [{ type: 'paragraph' }] } }
    ]);
    setActivePageId(newPageId);
  }

  const insertTemplate = (latex) => {
    if (!editor) return
    editor.chain().focus().insertEquation({ latex }).run()
  }

  // Load font from Google Fonts dynamically and inject to document head
  const handleLoadFont = () => {
    const trimmed = importFontName.trim()
    if (!trimmed) return

    // Capitalize each word nicely for the Google Fonts API query format
    const formattedFont = trimmed
      .split(' ')
      .map(w => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ')

    const fontId = `google-font-${formattedFont.toLowerCase().replace(/\s+/g, '-')}`

    if (!document.getElementById(fontId)) {
      const link = document.createElement('link')
      link.id = fontId
      link.rel = 'stylesheet'
      link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(formattedFont)}:wght@400;700&display=swap`
      document.head.appendChild(link)
    }

    if (!importedFonts.includes(formattedFont)) {
      setImportedFonts(prev => [...prev, formattedFont])
    }

    setImportFontName('')
    setShowFontInput(false)
  }

  // Convert image binary file to base64 for Groq vision API
  const fileToBase64 = async (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onloadend = () => {
        resolve(reader.result.split(',')[1])
      }
      reader.onerror = reject
      reader.readAsDataURL(file)
    })
  }

  // Common image processor for all three file import paths (upload, drag, paste)
  const processImageFile = async (file) => {
    if (!file) return

    setLastProcessedFile(file)
    // Show image preview thumbnail
    const objectUrl = URL.createObjectURL(file)
    setImagePreview(objectUrl)
    setSuccessCount(null)
    setErrorMsg(null)
    setIsLoading(true)

    const apiKey = import.meta.env.VITE_GEMINI_API_KEY
    if (!apiKey) {
      setErrorMsg('🔑 API key is not configured in .env')
      setIsLoading(false)
      return
    }

    const isGroq = apiKey.startsWith('gsk_')
    let equations = null

    try {
      if (isGroq) {
        // Groq API Vision Flow
        const base64Data = await fileToBase64(file)
        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: 'meta-llama/llama-4-scout-17b-16e-instruct',
            messages: [
              {
                role: 'user',
                content: [
                  {
                    type: 'text',
                    text: 'Extract all math equations in this image as a JSON array of LaTeX strings. Example: ["x^2=y", "\\\\frac{a}{b}"]. Return a JSON object with a single key "equations" containing the array of LaTeX strings.'
                  },
                  {
                    type: 'image_url',
                    image_url: {
                      url: `data:${file.type};base64,${base64Data}`
                    }
                  }
                ]
              }
            ],
            response_format: { type: 'json_object' }
          })
        })

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}))
          throw new Error(errorData.error?.message || `Groq API returned error status ${response.status}`)
        }

        const data = await response.json()
        const content = data.choices?.[0]?.message?.content
        if (!content) {
          throw new Error('No content returned from Groq API')
        }

        let parsed = null
        try {
          parsed = JSON.parse(content)
        } catch (e) {
          throw new Error('JSON response from Groq has syntax errors. Please try again.')
        }
        equations = parsed.equations || parsed

      } else {
        // Gemini Generative SDK Flow
        const genAI = new GoogleGenerativeAI(apiKey)
        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash-lite' })

        const fileToGenerativePart = async (f) => {
          return new Promise((resolve, reject) => {
            const reader = new FileReader()
            reader.onloadend = () => {
              resolve({
                inlineData: {
                  data: reader.result.split(',')[1],
                  mimeType: f.type
                },
              })
            }
            reader.onerror = reject
            reader.readAsDataURL(f)
          })
        }

        const imagePart = await fileToGenerativePart(file)
        const prompt = 'Extract all math equations in this image as a JSON array of LaTeX strings. Example: ["x^2=y", "\\frac{a}{b}"]. Return only the raw JSON array.'

        const result = await model.generateContent([prompt, imagePart])
        const responseText = result.response.text()

        // Strip potential markdown surrounding blocks
        let cleanedText = responseText.trim()
        cleanedText = cleanedText.replace(/```[a-zA-Z]*\n?/g, '').replace(/```/g, '').trim()

        const arrayMatch = cleanedText.match(/\[[\s\S]*\]/)
        if (arrayMatch) {
          try {
            equations = JSON.parse(arrayMatch[0])
          } catch (e) {
            throw new Error('JSON response from Gemini has syntax errors. Please try again.')
          }
        } else {
          throw new Error('No valid JSON array found in Gemini response.')
        }
      }

      if (!Array.isArray(equations) || equations.length === 0) {
        setErrorMsg('No equations found in image')
        return
      }

      // Inline helper to strip math delimiters so MathQuill doesn't render literal $ or \( \)
      const cleanLatex = (latex) => {
        if (!latex) return '';
        let cleaned = String(latex).trim();
        if (cleaned.startsWith('$$') && cleaned.endsWith('$$')) {
          cleaned = cleaned.substring(2, cleaned.length - 2).trim();
        } else if (cleaned.startsWith('$') && cleaned.endsWith('$')) {
          cleaned = cleaned.substring(1, cleaned.length - 1).trim();
        }
        if (cleaned.startsWith('\\(') && cleaned.endsWith('\\)')) {
          cleaned = cleaned.substring(2, cleaned.length - 2).trim();
        }
        if (cleaned.startsWith('\\[') && cleaned.endsWith('\\]')) {
          cleaned = cleaned.substring(2, cleaned.length - 2).trim();
        }
        // Đổi \frac → \dfrac để font size đồng nhất với text ngoài
        cleaned = cleaned.replace(/\\dfrac/g, '__DFRAC__')
        cleaned = cleaned.replace(/\\frac/g, '\\dfrac')
        cleaned = cleaned.replace(/__DFRAC__/g, '\\dfrac')
        // \binom → \dbinom
        cleaned = cleaned.replace(/\\dbinom/g, '__DBINOM__')
        cleaned = cleaned.replace(/\\binom/g, '\\dbinom')
        cleaned = cleaned.replace(/__DBINOM__/g, '\\dbinom')

        // \sum, \int, \prod inline → thêm \displaystyle phía trước
        cleaned = cleaned.replace(
          /(?<!\\displaystyle\s*)\\(sum|int|prod)(?=[\s_{^\\]|$)/g,
          '\\displaystyle\\$1'
        )
        return cleaned;
      };

      // Insert extracted math equations sequentially inline, one per line
      let chain = editor.chain().focus()
      let insertedCount = 0
      equations.forEach((latex) => {
        const cleanedLatex = cleanLatex(latex)
        if (!cleanedLatex) return
        chain = chain
          .insertContent({
            type: 'mathQuillEquation',
            attrs: { latex: cleanedLatex },
          })
          .insertContent('<p></p>')
        insertedCount++
      })
      chain.run()

      setSuccessCount(insertedCount)

    } catch (err) {
      console.error(err)
      const errMsg = String(err.message || err).toLowerCase();
      const serviceName = isGroq ? 'Groq' : 'Gemini';
      let friendlyMsg = `An error occurred while analyzing the image via ${serviceName}. Please verify and try again!`;

      if (errMsg.includes('503') || errMsg.includes('high demand') || errMsg.includes('overloaded') || errMsg.includes('service unavailable')) {
        friendlyMsg = `⚠️ ${serviceName} server is overloaded due to high traffic (Error 503). Please click retry in a few seconds!`;
      } else if (errMsg.includes('429') || errMsg.includes('quota') || errMsg.includes('rate limit') || errMsg.includes('exhausted')) {
        friendlyMsg = `⏳ Free tier request rate limit reached (Error 429). Please wait a moment and try again!`;
      } else if (errMsg.includes('api key') || errMsg.includes('api_key') || errMsg.includes('400') || errMsg.includes('key is not configured') || errMsg.includes('invalid authorization')) {
        friendlyMsg = `🔑 Invalid ${serviceName} API key or not configured correctly in .env. Please check and configure it!`;
      } else if (errMsg.includes('network') || errMsg.includes('fetch') || errMsg.includes('internet') || errMsg.includes('failed to fetch')) {
        friendlyMsg = '🌐 Network connection error. Please verify your internet connection and try again!';
      } else if (err.message) {
        friendlyMsg = `❌ Error: ${err.message.replace(/https?:\/\/[^\s]+/, 'API Service')}`;
      }

      setErrorMsg(friendlyMsg)
    } finally {
      setIsLoading(false)
    }
  }

  // Clipboard Paste (Ctrl+V) listener when Task Pane is active
  useEffect(() => {
    if (!isPaneOpen) return

    const handleGlobalPaste = (e) => {
      const items = e.clipboardData?.items
      if (!items) return
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
          const file = items[i].getAsFile()
          if (file) {
            e.preventDefault()
            processImageFile(file)
          }
          break
        }
      }
    }

    window.addEventListener('paste', handleGlobalPaste)
    return () => window.removeEventListener('paste', handleGlobalPaste)
  }, [isPaneOpen])

  // Drag and drop event handlers
  const handleDragOver = (e) => {
    e.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = () => {
    setIsDragging(false)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file && file.type.startsWith('image/')) {
      processImageFile(file)
    }
  }

  const handleFileSelect = (event) => {
    const file = event.target.files?.[0]
    if (file) {
      processImageFile(file)
    }
    event.target.value = '' // Clear input
  }

  const triggerFilePicker = () => {
    fileInputRef.current?.click()
  }

  const togglePane = () => {
    setIsPaneOpen(prev => !prev)
    setErrorMsg(null)
    setSuccessCount(null)
    setImagePreview(null)
  }

  const getShapeRect = (shape) => {
    const x = Math.min(shape.x, shape.x + shape.w)
    const y = Math.min(shape.y, shape.y + shape.h)
    const w = Math.max(6, Math.abs(shape.w))
    const h = Math.max(6, Math.abs(shape.h))
    return { x, y, w, h }
  }

  // Handle color picker trigger positioning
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

  // Close color picker dropdowns when clicking anywhere outside
  useEffect(() => {
    const handleGlobalClick = () => {
      setActiveColorPicker(null)
      setIsImageMenuOpen(false)
      setIsShapesMenuOpen(false)
      setIsFontSizeDropdownOpen(false)
      setContextMenu(prev => prev.open ? { ...prev, open: false } : prev)
    }
    window.addEventListener('click', handleGlobalClick)
    return () => window.removeEventListener('click', handleGlobalClick)
  }, [])

  useEffect(() => {
    if (!editor) return;
    const handler = () => setTick((t) => t + 1);
    editor.on('selectionUpdate', handler);
    return () => {
      editor.off('selectionUpdate', handler);
    };
  }, [editor]);

  // Close context menu on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setContextMenu(prev => prev.open ? { ...prev, open: false } : prev)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const closeCtx = () => {
    setContextMenu(prev => ({ ...prev, open: false }))
  }

  const handleEditorCopy = async () => {
    const activeMathField = contextMenuMathFieldRef.current;
    if (contextMenu.isMath) {
      if (activeMathField) {
        const activeEl = contextMenuMathFieldTextareaRef.current;
        if (activeEl && typeof activeEl.focus === 'function') {
          activeEl.focus();
          document.execCommand('copy');
          return;
        }
      }
      // Fallback/Confirmed mode: Focus editor (which selects the KaTeX block node) and run native copy
      if (editor) {
        editor.commands.focus();
        document.execCommand('copy');
      }
      return;
    }

    if (editor) {
      editor.commands.focus();
      document.execCommand('copy');
    }
  }

  const handleEditorCut = async () => {
    const activeMathField = contextMenuMathFieldRef.current;
    if (contextMenu.isMath) {
      if (activeMathField) {
        const activeEl = contextMenuMathFieldTextareaRef.current;
        if (activeEl && typeof activeEl.focus === 'function') {
          activeEl.focus();
          document.execCommand('cut');
          return;
        }
      }
      // Confirmed mode: Focus editor (which selects the KaTeX block node) and run native cut
      if (editor) {
        editor.commands.focus();
        document.execCommand('cut');
      }
      return;
    }

    if (editor) {
      editor.commands.focus();
      document.execCommand('cut');
    }
  }

  const handleEditorPaste = async () => {
    const activeMathField = contextMenuMathFieldRef.current;
    if (contextMenu.isMath && activeMathField) {
      try {
        const text = await navigator.clipboard.readText()
        if (text) {
          activeMathField.write(text);
          const activeEl = contextMenuMathFieldTextareaRef.current;
          if (activeEl && typeof activeEl.focus === 'function') {
            activeEl.focus();
          }
        }
      } catch (err) {
        console.error('Failed to paste to MathQuill:', err)
      }
      return;
    }

    if (!editor) return
    try {
      // Try to read HTML from clipboard to preserve rich equations and formatting
      const clipboardItems = await navigator.clipboard.read();
      for (const item of clipboardItems) {
        if (item.types.includes('text/html')) {
          const blob = await item.getType('text/html');
          const htmlText = await blob.text();
          editor.chain().focus().insertContent(htmlText).run();
          return;
        }
      }
      // Fallback: Read plain text
      const text = await navigator.clipboard.readText()
      if (text) {
        editor.chain().focus().insertContent(text).run()
      }
    } catch (err) {
      console.error('Failed to paste:', err)
      // Standard fallback
      try {
        const text = await navigator.clipboard.readText()
        if (text) {
          editor.chain().focus().insertContent(text).run()
        }
      } catch (e) { }
    }
  }

  const handleSelectAll = () => {
    const activeMathField = contextMenuMathFieldRef.current;
    if (contextMenu.isMath && activeMathField) {
      activeMathField.select();
      const activeEl = contextMenuMathFieldTextareaRef.current;
      if (activeEl && typeof activeEl.focus === 'function') {
        activeEl.focus();
      }
      return;
    }
    if (editor) {
      editor.chain().focus().selectAll().run();
    }
  }

  const bringShapeToFront = (id) => {
    pushCanvasHistory()
    setShapes(prev => {
      const target = prev.find(s => s.id === id)
      if (!target) return prev
      return [...prev.filter(s => s.id !== id), target]
    })
  }

  const sendShapeToBack = (id) => {
    pushCanvasHistory()
    setShapes(prev => {
      const target = prev.find(s => s.id === id)
      if (!target) return prev
      return [target, ...prev.filter(s => s.id !== id)]
    })
  }

  const bringImageToFront = (id) => {
    pushCanvasHistory()
    setInsertedImages(prev => {
      const target = prev.find(img => img.id === id)
      if (!target) return prev
      return [...prev.filter(img => img.id !== id), target]
    })
  }

  const sendImageToBack = (id) => {
    pushCanvasHistory()
    setInsertedImages(prev => {
      const target = prev.find(img => img.id === id)
      if (!target) return prev
      return [target, ...prev.filter(img => img.id !== id)]
    })
  }

  const handleOpenResizeDialog = (imageId) => {
    const img = insertedImages.find(i => i.id === imageId)
    if (!img) return
    setResizeDialog({
      open: true,
      imageId,
      width: Math.round(img.w),
      height: Math.round(img.h),
    })
  }

  const applyCrop = (img) => {
    if (!cropState) return;
    const { top, right, bottom, left } = cropState;
    if (top === 0 && right === 0 && bottom === 0 && left === 0) {
      setCropState(null);
      return;
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      const scaleX = image.width / img.w;
      const scaleY = image.height / img.h;
      const cropW = img.w - left - right;
      const cropH = img.h - top - bottom;
      if (cropW <= 0 || cropH <= 0) {
        setCropState(null);
        return;
      }
      canvas.width = cropW * scaleX;
      canvas.height = cropH * scaleY;
      ctx.drawImage(
        image,
        left * scaleX, top * scaleY, cropW * scaleX, cropH * scaleY,
        0, 0, canvas.width, canvas.height
      );
      const newSrc = canvas.toDataURL('image/png');
      pushCanvasHistory()
      setInsertedImages(prev => prev.map(i => {
        if (i.id !== img.id) return i;
        return { ...i, src: newSrc, x: i.x + left, y: i.y + top, w: cropW, h: cropH };
      }));
      setCropState(null);
    };
    image.src = img.src;
  }

  const renderEditorMenu = () => {
    const activeEditor = contextMenu.editorInstance || editor
    if (!activeEditor) return null
    const isMathFocused = !!contextMenu.isMath;
    return (
      <>
        <button className="ctx-item" onClick={() => { handleEditorCut(); closeCtx(); }}>
          <span className="ctx-label">Cut</span>
          <span className="ctx-shortcut">Ctrl+X</span>
        </button>
        <button className="ctx-item" onClick={() => { handleEditorCopy(); closeCtx(); }}>
          <span className="ctx-label">Copy</span>
          <span className="ctx-shortcut">Ctrl+C</span>
        </button>
        <button className="ctx-item" onClick={() => { handleEditorPaste(); closeCtx(); }}>
          <span className="ctx-label">Paste</span>
          <span className="ctx-shortcut">Ctrl+V</span>
        </button>
        <button className="ctx-item" onClick={() => { handleEditorPaste(); closeCtx(); }}>
          <span className="ctx-label">Paste without formatting</span>
          <span className="ctx-shortcut">Ctrl+Shift+V</span>
        </button>
        {!isMathFocused && (
          <>
            <div className="ctx-separator" />
            <button className={`ctx-item ${activeEditor.isActive('bold') ? 'is-active' : ''}`} onClick={() => { activeEditor.chain().focus().toggleBold().run(); closeCtx(); }}>
              <span className="ctx-label" style={{ fontWeight: 'bold' }}>Bold</span>
            </button>
            <button className={`ctx-item ${activeEditor.isActive('italic') ? 'is-active' : ''}`} onClick={() => { activeEditor.chain().focus().toggleItalic().run(); closeCtx(); }}>
              <span className="ctx-label" style={{ fontStyle: 'italic' }}>Italic</span>
            </button>
            <button className={`ctx-item ${activeEditor.isActive('customUnderline') ? 'is-active' : ''}`} onClick={() => { activeEditor.chain().focus().toggleMark('customUnderline').run(); closeCtx(); }}>
              <span className="ctx-label" style={{ textDecoration: 'underline' }}>Underline</span>
            </button>
          </>
        )}
        <div className="ctx-separator" />
        <button className="ctx-item" onClick={() => { handleSelectAll(); closeCtx(); }}>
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
            >
              No Fill
            </button>
            <div className="ctx-color-picker-wrapper">
              <input
                type="color"
                value={shape.fill === 'transparent' || shape.fill.startsWith('rgba') ? '#3b82f6' : shape.fill}
                onChange={(e) => {
                  const val = e.target.value
                  pushCanvasHistory()
                  setShapes(prev => prev.map(s => s.id === shape.id ? { ...s, fill: val } : s))
                }}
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
            >
              No Outline
            </button>
            <div className="ctx-color-picker-wrapper">
              <input
                type="color"
                value={shape.stroke === 'transparent' ? '#1d4ed8' : shape.stroke}
                onChange={(e) => {
                  const val = e.target.value
                  pushCanvasHistory()
                  setShapes(prev => prev.map(s => s.id === shape.id ? { ...s, stroke: val, strokeWidth: shape.strokeWidth === 0 ? 2 : (shape.strokeWidth || 2) } : s))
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
                onClick={() => {
                  pushCanvasHistory()
                  setShapes(prev => prev.map(s => s.id === shape.id ? { ...s, strokeWidth: w } : s))
                }}
              >
                {w}px
              </button>
            ))}
          </div>
        </div>
        <div className="ctx-separator" />
        <button className="ctx-item" onClick={() => { bringShapeToFront(shape.id); closeCtx(); }}>
          <span className="ctx-label">Bring to Front</span>
        </button>
        <button className="ctx-item" onClick={() => { sendShapeToBack(shape.id); closeCtx(); }}>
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
        <button className="ctx-item" onClick={() => { handleOpenResizeDialog(img.id); closeCtx(); }}>
          <span className="ctx-label">Resize</span>
        </button>
        <button className="ctx-item" onClick={() => { setCropState({ imageId: img.id, top: 0, right: 0, bottom: 0, left: 0 }); closeCtx(); }}>
          <span className="ctx-label">Crop</span>
        </button>
        <div className="ctx-separator" />
        <button className="ctx-item" onClick={() => { bringImageToFront(img.id); closeCtx(); }}>
          <span className="ctx-label">Bring to Front</span>
        </button>
        <button className="ctx-item" onClick={() => { sendImageToBack(img.id); closeCtx(); }}>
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

  const insertImageFromClipboard = async () => {
    try {
      if (!navigator.clipboard?.read) return
      const items = await navigator.clipboard.read()
      for (const item of items) {
        const imageType = item.types.find(t => t.startsWith('image/'))
        if (!imageType) continue
        const blob = await item.getType(imageType)
        const url = URL.createObjectURL(blob)
        pushCanvasHistory()
        setInsertedImages(prev => [...prev, { id: `img-${Date.now()}`, src: url, x: 120, y: 120, w: 220, h: 150 }])
        break
      }
    } catch (err) {
      console.error('Clipboard image insert failed:', err)
    }
  }

  useEffect(() => {
    const handleMove = (e) => {
      const st = drawStateRef.current
      if (!st?.wrapperRect) return
      const x = (e.clientX - st.wrapperRect.left) / (zoomLevel / 100)
      const y = (e.clientY - st.wrapperRect.top) / (zoomLevel / 100)
      let w = x - st.startX
      let h = y - st.startY

      if (e.shiftKey) {
        if (st.shapeType === 'line') {
          if (Math.abs(w) > Math.abs(h)) {
            h = 0
          } else {
            w = 0
          }
        } else {
          const size = Math.max(Math.abs(w), Math.abs(h))
          w = w < 0 ? -size : size
          h = h < 0 ? -size : size
        }
      }

      setShapes(prev => prev.map(s => s.id === st.shapeId ? { ...s, w, h } : s))
    }
    const handleUp = () => {
      drawStateRef.current = null
      setDrawMode(null)
    }
    window.addEventListener('mousemove', handleMove)
    window.addEventListener('mouseup', handleUp)
    return () => {
      window.removeEventListener('mousemove', handleMove)
      window.removeEventListener('mouseup', handleUp)
    }
  }, [zoomLevel])

  useEffect(() => {
    const calculateResize = (st, isImage, dx, dy, shiftKey) => {
      let newW = st.startW;
      let newH = st.startH;

      if (st.handle.includes('e')) newW = st.startW + dx;
      if (st.handle.includes('w')) newW = st.startW - dx;
      if (st.handle.includes('s')) newH = st.startH + dy;
      if (st.handle.includes('n')) newH = st.startH - dy;

      if (shiftKey && st.startH !== 0 && st.startW !== 0) {
        const ratio = Math.abs(st.startW / st.startH);
        if (st.handle === 'e' || st.handle === 'w') {
          newH = Math.sign(st.startH) * (Math.abs(newW) / ratio);
        } else if (st.handle === 'n' || st.handle === 's') {
          newW = Math.sign(st.startW) * (Math.abs(newH) * ratio);
        } else {
          if (Math.abs(newW - st.startW) > Math.abs(newH - st.startH)) {
            newH = Math.sign(st.startH) * (Math.abs(newW) / ratio);
          } else {
            newW = Math.sign(st.startW) * (Math.abs(newH) * ratio);
          }
        }
      }

      if (isImage) {
        newW = Math.max(20, newW);
        newH = Math.max(20, newH);
      }

      const next = { w: newW, h: newH, x: st.startX, y: st.startY };
      if (st.handle.includes('w')) next.x = st.startX + st.startW - newW;
      if (st.handle.includes('n')) next.y = st.startY + st.startH - newH;

      return next;
    };

    const handleMove = (e) => {
      const st = dragShapeRef.current
      if (!st) return
      let dx = (e.clientX - st.startClientX) / (zoomLevel / 100)
      let dy = (e.clientY - st.startClientY) / (zoomLevel / 100)

      if (e.shiftKey && st.mode === 'move') {
        if (Math.abs(dx) > Math.abs(dy)) {
          dy = 0
        } else {
          dx = 0
        }
      }

      if (st.targetType === 'shape') {
        setShapes(prev => prev.map(s => {
          if (s.id !== st.shapeId) return s
          if (st.mode === 'move') return { ...s, x: st.startX + dx, y: st.startY + dy }
          if (st.mode === 'resize') {
            return { ...s, ...calculateResize(st, false, dx, dy, e.shiftKey) }
          }
          return s
        }))
      }
      if (st.targetType === 'image') {
        setInsertedImages(prev => prev.map(img => {
          if (img.id !== st.imageId) return img
          if (st.mode === 'move') return { ...img, x: st.startX + dx, y: st.startY + dy }
          if (st.mode === 'resize') {
            return { ...img, ...calculateResize(st, true, dx, dy, e.shiftKey) }
          }
          return img
        }))
      }
      if (st.targetType === 'crop') {
        setCropState(prev => {
          if (!prev || prev.imageId !== st.imageId) return prev;
          const next = { ...prev };
          if (st.handle.includes('n')) next.top = Math.max(0, Math.min(st.startTop + dy, st.imgH - next.bottom - 10));
          if (st.handle.includes('s')) next.bottom = Math.max(0, Math.min(st.startBottom - dy, st.imgH - next.top - 10));
          if (st.handle.includes('e')) next.right = Math.max(0, Math.min(st.startRight - dx, st.imgW - next.left - 10));
          if (st.handle.includes('w')) next.left = Math.max(0, Math.min(st.startLeft + dx, st.imgW - next.right - 10));
          return next;
        });
      }
    }
    const handleUp = () => { dragShapeRef.current = null }
    window.addEventListener('mousemove', handleMove)
    window.addEventListener('mouseup', handleUp)
    return () => {
      window.removeEventListener('mousemove', handleMove)
      window.removeEventListener('mouseup', handleUp)
    }
  }, [zoomLevel])

  useEffect(() => {
    const handleKeyDown = async (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') {
        return;
      }
      const cmdOrCtrl = e.metaKey || e.ctrlKey;

      if ((e.key === 'Delete' || e.key === 'Backspace') && !cmdOrCtrl) {
        if (activeImageId) {
          e.preventDefault();
          pushCanvasHistory()
          setInsertedImages(prev => prev.filter(img => img.id !== activeImageId));
          setActiveImageId(null);
          return;
        }
        if (activeShapeId) {
          e.preventDefault();
          pushCanvasHistory()
          setShapes(prev => prev.filter(s => s.id !== activeShapeId));
          setActiveShapeId(null);
          return;
        }
      }

      if (cmdOrCtrl && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        performUndo();
        return;
      }

      if ((cmdOrCtrl && e.key.toLowerCase() === 'y') || (cmdOrCtrl && e.shiftKey && e.key.toLowerCase() === 'z')) {
        e.preventDefault();
        performRedo();
        return;
      }

      if (cmdOrCtrl && e.key.toLowerCase() === 'c') {
        if (activeShapeId) {
          const shape = shapes.find(s => s.id === activeShapeId);
          if (shape) {
            const copyStr = JSON.stringify({ type: 'shape-copy', data: shape });
            await navigator.clipboard.writeText(copyStr).catch(() => null);
          }
        } else if (activeImageId) {
          const img = insertedImages.find(i => i.id === activeImageId);
          if (img) {
            const copyStr = JSON.stringify({ type: 'image-copy', data: img });
            await navigator.clipboard.writeText(copyStr).catch(() => null);
          }
        }
      }

      if (cmdOrCtrl && e.key.toLowerCase() === 'v') {
        try {
          const text = await navigator.clipboard.readText();
          if (text && (text.includes('shape-copy') || text.includes('image-copy'))) {
            const parsed = JSON.parse(text);
            if (parsed.type === 'shape-copy') {
              e.preventDefault();
              const newShape = { ...parsed.data, id: `shape-${Date.now()}`, x: parsed.data.x + 20, y: parsed.data.y + 20 };
              pushCanvasHistory()
              setShapes(prev => [...prev, newShape]);
              setActiveShapeId(newShape.id);
              return;
            } else if (parsed.type === 'image-copy') {
              e.preventDefault();
              const newImg = { ...parsed.data, id: `img-${Date.now()}`, x: parsed.data.x + 20, y: parsed.data.y + 20 };
              pushCanvasHistory()
              setInsertedImages(prev => [...prev, newImg]);
              setActiveImageId(newImg.id);
              return;
            }
          }
        } catch (err) { }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [activeImageId, activeShapeId, shapes, insertedImages, editor])
  // Render SVG major (1cm) and minor (0.5cm) measurement ticks
  // Numbers represent absolute cm from the LEFT edge of the 794px page
  const renderRulerTicks = () => {
    const ticks = []
    const totalCM = Math.ceil(PAGE_WIDTH_PX / CM_PX) // ~21 cm wide page

    for (let i = 0; i <= totalCM; i++) {
      const x = i * CM_PX
      if (x >= 0 && x <= PAGE_WIDTH_PX) {
        // Major tick
        ticks.push(
          <g key={`major-${i}`}>
            <line x1={x} y1="0" x2={x} y2="10" stroke="#9ca3af" strokeWidth="1" />
            <text x={x + 3} y="20" fill="#4b5563" fontSize="9.5" fontFamily="var(--font-sans), sans-serif" fontWeight="500">{i}</text>
          </g>
        )
      }

      // Minor tick (half-cm)
      const xHalf = x + CM_PX / 2
      if (xHalf >= 0 && xHalf <= PAGE_WIDTH_PX) {
        ticks.push(
          <line key={`minor-${i}`} x1={xHalf} y1="0" x2={xHalf} y2="6" stroke="#cbcbcb" strokeWidth="1" />
        )
      }
    }
    return ticks
  }

  const renderTabStopMarker = (stop, index) => {
    const x = toRulerX(stop.positionCm * CM_PX)
    const TRIANGLE_W = 10
    const TRIANGLE_H = 10
    return (
      <div
        key={`tab-stop-${index}-${stop.positionCm}`}
        style={{
          position: 'absolute',
          left: `${x - TRIANGLE_W}px`,
          top: '4px',
          width: `${TRIANGLE_W}px`,
          height: `${TRIANGLE_H}px`,
          zIndex: 220,
          cursor: 'ew-resize',
        }}
        title={`Left tab: ${stop.positionCm.toFixed(2)} cm`}
        onMouseDown={(e) => {
          e.preventDefault()
          e.stopPropagation()
          setDraggingTabIndex(index)
        }}
        onDoubleClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          openTabDialog(index)
        }}
      >
        <svg width={TRIANGLE_W} height={TRIANGLE_H} viewBox={`0 0 ${TRIANGLE_W} ${TRIANGLE_H}`}>
          <polygon points={`0,0 0,${TRIANGLE_H} ${TRIANGLE_W},${TRIANGLE_H / 2}`} fill="#2563eb" />
        </svg>
      </div>
    )
  }

  // Render SVG vertical centimeter ticks for vertical ruler
  const renderVerticalTicks = () => {
    const ticks = []
    const CM_PX = 37.8 // 1cm = 37.8px at 96dpi

    // 1. Render all centimeter marks continuously
    const START_Y = 72 + 37.8 // 72px wrapper margin + 37.8px top padding
    const maxCM = Math.ceil((pageCount * 1103) / CM_PX) + 5

    for (let c = -1; c < maxCM; c++) {
      const y = START_Y + c * CM_PX

      // Major Centimeter Tick
      ticks.push(
        <g key={`v-major-${c}`}>
          <line x1="0" y1={y} x2="10" y2={y} stroke="#9ca3af" strokeWidth="1" />
          <text x="12" y={y + 3.5} fill="#4b5563" fontSize="8.5" fontFamily="var(--font-sans), sans-serif" fontWeight="500">{c}</text>
        </g>
      )

      // Minor Half-Centimeter Tick
      const yHalf = y + (CM_PX / 2)
      ticks.push(
        <line key={`v-minor-${c}`} x1="0" y1={yHalf} x2="6" y2={yHalf} stroke="#cbcbcb" strokeWidth="1" />
      )
    }

    // 2. Render Page Break Gap Marks
    for (let p = 0; p < pageCount; p++) {
      const gapY = 72 + p * 1103 + 1083 // Start of 72px gap
      ticks.push(
        <g key={`v-break-${p}`}>
          {/* Subtle gap filler background in the ruler */}
          <rect x="0" y={gapY} width="24" height="20" fill="#e5e7eb" />
          {/* Gap borders */}
          <line x1="0" y1={gapY} x2="24" y2={gapY} stroke="#d1d5db" strokeWidth="1" />
          <line x1="0" y1={gapY + 20} x2="24" y2={gapY + 20} stroke="#d1d5db" strokeWidth="1" />
          {/* Subtle gap indicator */}
          <line x1="4" y1={gapY + 8} x2="20" y2={gapY + 8} stroke="#9ca3af" strokeWidth="1.5" />
          <line x1="4" y1={gapY + 12} x2="20" y2={gapY + 12} stroke="#9ca3af" strokeWidth="1.5" />
        </g>
      )
    }

    return ticks
  }

  // Synchronize scrollTop with window scroll, and dismiss all floating menus on scroll
  useEffect(() => {
    const handleScroll = () => {
      setScrollTop(window.scrollY || document.documentElement.scrollTop)
      // Dismiss any open floating menus so they don't drift from their anchors
      setContextMenu(prev => prev.open ? { ...prev, open: false } : prev)
      setIsFontSizeDropdownOpen(false)
      setIsImageMenuOpen(false)
      setIsShapesMenuOpen(false)
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', handleScroll)
    }
  }, [])

  // 9. Restore initial content from IndexedDB on App Load
  useEffect(() => {
    const initWorkspace = async () => {
      try {
        isRestoringRef.current = true;
        const list = await listWorkspacesFromDB();
        setWorkspacesList(list);

        let activeId = localStorage.getItem(META_KEY);
        let workspace = null;

        if (activeId) {
          workspace = await loadWorkspaceFromDB(activeId);
        }

        if (!workspace && list.length > 0) {
          activeId = list[0].id;
          workspace = await loadWorkspaceFromDB(activeId);
          setCurrentWorkspaceId(activeId);
        }

        if (workspace) {
          setCurrentWorkspaceId(workspace.id);
          setWorkspaceTitle(workspace.title || 'Untitled Document');
          setShapes(workspace.shapes || []);
          setInsertedImages(workspace.insertedImages || []);

          const cleanedDoc = cleanDocumentNode(workspace.pages);
          if (Array.isArray(cleanedDoc) && cleanedDoc.length > 0) {
            setPages(cleanedDoc);
            setRestoreCounter(prev => prev + 1);
            setActivePageId(cleanedDoc[0].id);
          } else {
            setPages([{ id: 'page-1', content: cleanedDoc }]);
            setRestoreCounter(prev => prev + 1);
            setActivePageId('page-1');
          }
        } else {
          // Create new fallback workspace
          const newId = `ws-${Date.now()}`;
          setCurrentWorkspaceId(newId);
          const newDoc = {
            id: newId,
            title: 'Untitled Document',
            pages: [{ id: 'page-1', content: { type: 'doc', content: [{ type: 'paragraph' }] } }],
            shapes: [],
            insertedImages: [],
            updatedAt: Date.now()
          };
          await saveWorkspaceToDB(newDoc);
          setWorkspacesList([newDoc]);
          setPages(newDoc.pages);
          setRestoreCounter(prev => prev + 1);
          setActivePageId('page-1');
        }
      } catch (err) {
        console.error('Failed to restore workspace:', err);
      } finally {
        setTimeout(() => {
          isRestoringRef.current = false;
        }, 300);
      }
    }
    initWorkspace();
  }, [])

  useEffect(() => {
    if (draggingTabIndex === null) return

    const handleMove = (e) => {
      const x = getRulerXFromClientX(e.clientX)
      if (x === null) return
      const positionCm = toContentX(x) / CM_PX
      const next = [...currentTabStops]
      if (!next[draggingTabIndex]) return
      next[draggingTabIndex] = {
        ...next[draggingTabIndex],
        positionCm: roundCm(positionCm),
      }
      setParagraphTabStops(next)
    }

    const handleUp = (e) => {
      if (!horizontalRulerRef.current) {
        setDraggingTabIndex(null)
        return
      }
      const rect = horizontalRulerRef.current.getBoundingClientRect()
      if (e.clientY > rect.bottom + 24) {
        const next = [...currentTabStops]
        next.splice(draggingTabIndex, 1)
        setParagraphTabStops(next)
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

  // 10. 30-Second Interval Backup Auto-save
  useEffect(() => {
    const interval = setInterval(() => {
      if (!isRestoringRef.current) {
        triggerAutoSave();
      }
    }, 30000)
    return () => clearInterval(interval)
  }, [])

  const canUndo = unifiedTimeline.length > 0 || !!(editor && editor.can?.()?.undo?.());
  const canRedo = unifiedRedoTimeline.length > 0 || !!(editor && editor.can?.()?.redo?.());

  const hasActiveCanvas = !!(activeShapeId || activeImageId);
  window.hasActiveCanvas = hasActiveCanvas;

  const allFonts = [...DEFAULT_FONTS, ...importedFonts]

  return (
    <div className={`math-app ${hasActiveCanvas ? 'has-active-canvas' : ''}`} onClick={() => shapeContextMenu.open && setShapeContextMenu({ open: false, x: 0, y: 0, targetId: null, targetType: null })}>
      {/* Unified Single-Row High-Usability Toolbar */}
      {editor && (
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
                        onClick={() => editor.chain().focus().toggleBold().run()}
                        className={`btn-format ${editor.isActive('bold') ? 'is-active' : ''}`}
                        title="Bold"
                      >
                        <b>B</b>
                      </button>
                      <button
                        onClick={() => editor.chain().focus().toggleItalic().run()}
                        className={`btn-format ${editor.isActive('italic') ? 'is-active' : ''}`}
                        title="Italic"
                      >
                        <i>I</i>
                      </button>
                      <button
                        onClick={() => editor.chain().focus().toggleMark('customUnderline').run()}
                        className={`btn-format ${editor.isActive('customUnderline') ? 'is-active' : ''}`}
                        title="Underline"
                      >
                        <u>U</u>
                      </button>
                      <button
                        onClick={() => editor.chain().focus().toggleStrike().run()}
                        className={`btn-format ${editor.isActive('strike') ? 'is-active' : ''}`}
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
                        if (font === '') {
                          editor.chain().focus().unsetFontFamily().run()
                        } else {
                          editor.chain().focus().setFontFamily(font).run()
                        }
                      }}
                      className="select-format font-family-select"
                      title="Font Family"
                    >
                      <option value="">EB Garamond (Default)</option>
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
                            if (!isNaN(val)) {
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
                                editor.chain().focus().setFontSize(`${size}px`).run();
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
                        editor.chain().focus().setFontSize(`${val}px`).run();
                        setCurrentFontSize(val);
                      }}
                      title="Increase Font Size"
                    >
                      <span style={{ fontSize: '15px', fontWeight: 'bold' }}>A↑</span>
                    </button>

                    <button
                      type="button"
                      className="btn-format"
                      onClick={() => {
                        let val = currentFontSize || 16;
                        val = Math.max(1, val - 1);
                        editor.chain().focus().setFontSize(`${val}px`).run();
                        setCurrentFontSize(val);
                      }}
                      title="Decrease Font Size"
                    >
                      <span style={{ fontSize: '12px', fontWeight: 'bold' }}>A↓</span>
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
                          <span className="color-indicator" style={{ backgroundColor: editor.getAttributes('textColor').color || '#000000' }} />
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
                                  editor.chain().focus().setTextColor(hex).run()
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
                                editor.chain().focus().unsetTextColor().run()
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
                          <span className="highlight-indicator" style={{ backgroundColor: editor.getAttributes('textHighlight').color || 'transparent' }} />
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
                                  editor.chain().focus().setTextHighlight(hex).run()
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
                                editor.chain().focus().unsetTextHighlight().run()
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
                      onClick={() => editor.chain().focus().updateAttributes('paragraph', { align: 'left' }).updateAttributes('heading', { align: 'left' }).run()}
                      className={`btn-format ${editor.isActive('paragraph', { align: 'left' }) || editor.isActive('heading', { align: 'left' }) ? 'is-active' : ''}`}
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
                      onClick={() => editor.chain().focus().updateAttributes('paragraph', { align: 'center' }).updateAttributes('heading', { align: 'center' }).run()}
                      className={`btn-format ${editor.isActive('paragraph', { align: 'center' }) || editor.isActive('heading', { align: 'center' }) ? 'is-active' : ''}`}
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
                      onClick={() => editor.chain().focus().updateAttributes('paragraph', { align: 'right' }).updateAttributes('heading', { align: 'right' }).run()}
                      className={`btn-format ${editor.isActive('paragraph', { align: 'right' }) || editor.isActive('heading', { align: 'right' }) ? 'is-active' : ''}`}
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
                      onClick={() => editor.chain().focus().toggleBulletList().run()}
                      className={`btn-format ${editor.isActive('bulletList') ? 'is-active' : ''}`}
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
                      onClick={() => editor.chain().focus().toggleOrderedList().run()}
                      className={`btn-format ${editor.isActive('orderedList') ? 'is-active' : ''}`}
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

                {/* Panel 3: Math Templates */}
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

          </div> {/* End of toolbar-controls-row */}


        </div>
      )}



      {tabDialog.open && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(17,24,39,0.35)',
            zIndex: 3000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
          onClick={() => setTabDialog({ open: false, index: -1, positionCm: 0, leader: 'none' })}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '360px',
              minWidth: '320px',
              backgroundColor: '#ffffff',
              borderRadius: '8px',
              boxShadow: '0 12px 30px rgba(0,0,0,0.2)',
              padding: '20px',
              fontFamily: 'var(--font-sans), sans-serif',
              fontSize: '14px',
            }}
          >
            <div style={{ fontSize: '16px', fontWeight: 700, marginBottom: '14px', color: '#111827' }}>Tab Stops</div>
            <label style={{ display: 'block', fontSize: '14px', marginBottom: '6px', color: '#374151' }}>Tab stop position (cm)</label>
            <input
              type="number"
              step="0.01"
              value={Number.isFinite(tabDialog.positionCm) ? tabDialog.positionCm.toFixed(2) : '0.00'}
              onChange={(e) => setTabDialog(prev => ({ ...prev, positionCm: roundCm(parseFloat(e.target.value || '0')) }))}
              style={{ width: '100%', height: '36px', marginBottom: '12px', border: '1px solid #d1d5db', borderRadius: '6px', padding: '0 10px', fontSize: '14px' }}
            />
            <div style={{ fontSize: '14px', marginBottom: '8px', color: '#374151' }}>Leader</div>
            <div style={{ display: 'grid', gap: '8px', marginBottom: '14px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '14px', color: '#374151' }}>
                <input type="radio" name="leader" checked={tabDialog.leader === 'none'} onChange={() => setTabDialog(prev => ({ ...prev, leader: 'none' }))} style={{ width: '16px', height: '16px' }} />
                <span>1 None</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '14px', color: '#374151' }}>
                <input type="radio" name="leader" checked={tabDialog.leader === 'dot'} onChange={() => setTabDialog(prev => ({ ...prev, leader: 'dot' }))} style={{ width: '16px', height: '16px' }} />
                <span>2 ......</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '14px', color: '#374151' }}>
                <input type="radio" name="leader" checked={tabDialog.leader === 'dash'} onChange={() => setTabDialog(prev => ({ ...prev, leader: 'dash' }))} style={{ width: '16px', height: '16px' }} />
                <span>3 -------</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '14px', color: '#374151' }}>
                <input type="radio" name="leader" checked={tabDialog.leader === 'underline'} onChange={() => setTabDialog(prev => ({ ...prev, leader: 'underline' }))} style={{ width: '16px', height: '16px' }} />
                <span>4 ___</span>
              </label>
            </div>
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button
                className="btn-dialog-action primary"
                onClick={() => {
                  const next = [...currentTabStops]
                  if (!next[tabDialog.index]) return
                  next[tabDialog.index] = { positionCm: roundCm(Math.max(0, tabDialog.positionCm)), leader: tabDialog.leader || 'none' }
                  setParagraphTabStops(next)
                  setTabDialog({ open: false, index: -1, positionCm: 0, leader: 'none' })
                }}
              >
                Set
              </button>
              <button
                className="btn-dialog-action danger"
                onClick={() => {
                  const next = [...currentTabStops]
                  next.splice(tabDialog.index, 1)
                  setParagraphTabStops(next)
                  setTabDialog({ open: false, index: -1, positionCm: 0, leader: 'none' })
                }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top-Left Corner Square (where rulers meet, fixed at top-left below toolbar controls) */}


      {/* Editor & Task Pane Workspace */}
      <div className="editor-workspace-wrapper">
        <main
          className={`editor-container ${isTransitioning ? 'document-switching' : ''}`}
          style={{
            zoom: zoomLevel / 100,
            display: 'flex',
            flexDirection: 'row', /* Sibling layout: [vertical ruler] [canvas area] */
            justifyContent: 'flex-start',
            alignItems: 'stretch',
            overflow: 'visible',
            height: 'auto'
          }}
        >
          {/* Column 1: Vertical Ruler sitting in normal document flow at the far left edge */}
          {editor && (
            <div
              className="vertical-ruler"
              style={{
                position: 'sticky',
                top: '154px',
                marginTop: '72px',
                alignSelf: 'flex-start',
                width: '24px',
                backgroundColor: '#f3f4f6',
                borderRight: '1px solid #e5e7eb',
                userSelect: 'none',
                boxSizing: 'border-box',
                flexShrink: 0,
                height: 'calc(100vh - 154px)' /* viewport minus toolbar+ruler stack */
              }}
            >
              <svg width="24" height={pageCount * (PAGE_HEIGHT_PX + 20)} style={{ display: 'block' }}>
                {renderVerticalTicks()}
              </svg>
            </div>
          )}

          {/* Column 2: Canvas Area Column – centered */}
          <div
            className="canvas-area-column"
            style={{
              flexGrow: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              boxSizing: 'border-box',
              overflow: 'visible'
            }}
          >
            {/* Sticky Second Row: Horizontal Centimeter Ruler - Locked inside the Zoom container */}
            {editor && (
              <div
                className="horizontal-ruler-outer"
                style={{
                  width: `${PAGE_WIDTH_PX}px`,
                  height: '28px',
                  backgroundColor: '#ffffff',
                  borderBottom: '1px solid #d1d5db',
                  display: 'flex',
                  userSelect: 'none',
                  boxSizing: 'border-box',
                  position: 'sticky',
                  top: `${126 * 100 / zoomLevel}px`, // Dynamically calculated to stick exactly below toolbar
                  zIndex: 999,
                  left: '12px',
                  borderRadius: '4px',
                  boxShadow: '0 4px 10px rgba(0, 0, 0, 0.05)'
                }}
              >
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
                    if (existingIndex >= 0) {
                      // Keep behavior simple: ignore click when a stop already exists at this spot.
                      return
                    }
                    setParagraphTabStops([...currentTabStops, { positionCm: roundCm(contentX / CM_PX), leader: 'none' }])
                  }}
                  style={{
                    position: 'relative',
                    width: `${PAGE_WIDTH_PX}px`,
                    margin: '0 auto',
                    height: '100%'
                  }}
                >
                  <svg width={PAGE_WIDTH_PX} height="28" style={{ display: 'block' }}>
                    {/* Shaded left margin region */}
                    <rect x="0" y="0" width={FIXED_LEFT_PADDING_PX} height="28" fill="rgba(209,213,219,0.35)" />
                    {/* Shaded right margin region */}
                    <rect x={PAGE_WIDTH_PX - FIXED_RIGHT_PADDING_PX} y="0" width={FIXED_RIGHT_PADDING_PX} height="28" fill="rgba(209,213,219,0.35)" />
                    {renderRulerTicks()}
                  </svg>
                  {currentTabStops.map((stop, index) => renderTabStopMarker(stop, index))}

                  {/* Static Left Margin Indicator Upward Triangle */}
                  <div
                    className="margin-indicator left-indicator"
                    style={{
                      position: 'absolute',
                      top: '14px',
                      left: `${FIXED_LEFT_PADDING_PX}px`,
                      zIndex: 111
                    }}
                    title={`Left margin: ${(FIXED_LEFT_PADDING_PX / CM_PX).toFixed(2)} cm`}
                  >
                    <svg width="10" height="12" viewBox="0 0 10 12" style={{ display: 'block', transform: 'translateX(-50%)' }}>
                      <polygon points="5,0 0,12 10,12" fill="#4b5563" />
                    </svg>
                  </div>

                  {/* Static Right Margin Indicator Upward Triangle */}
                  <div
                    className="margin-indicator right-indicator"
                    style={{
                      position: 'absolute',
                      top: '14px',
                      left: `${PAGE_WIDTH_PX - FIXED_RIGHT_PADDING_PX}px`,
                      zIndex: 111
                    }}
                    title={`Right margin: ${(FIXED_RIGHT_PADDING_PX / CM_PX).toFixed(2)} cm`}
                  >
                    <svg width="10" height="12" viewBox="0 0 10 12" style={{ display: 'block', transform: 'translateX(-50%)' }}>
                      <polygon points="5,0 0,12 10,12" fill="#4b5563" />
                    </svg>
                  </div>
                </div>
              </div>
            )}
            {/* 794px page container column wrapper */}
            <div
              className="editor-canvas-wrapper"
              onMouseDown={(e) => {
                setShapeContextMenu({ open: false, x: 0, y: 0, targetId: null, targetType: null })
                setActiveShapeId(null)
                setActiveImageId(null)
                if (!drawMode || e.button !== 0) return
                e.preventDefault()
                const rect = e.currentTarget.getBoundingClientRect()
                const x = (e.clientX - rect.left) / (zoomLevel / 100)
                const y = (e.clientY - rect.top) / (zoomLevel / 100)
                const shapeId = `shape-${Date.now()}`
                pushCanvasHistory()
                setShapes(prev => [...prev, { id: shapeId, type: drawMode, x, y, w: 1, h: 1, fill: 'rgba(59,130,246,0.2)', stroke: '#1d4ed8' }])
                drawStateRef.current = { shapeId, shapeType: drawMode, startX: x, startY: y, wrapperRect: rect }
              }}
              onClick={() => {
                setActiveShapeId(null)
                setActiveImageId(null)
                if (editor && !drawMode) {
                  editor.commands.focus()
                }
              }}
              style={{
                position: 'relative',
                width: `${PAGE_WIDTH_PX}px`,
                flexShrink: 0,
                margin: '72px auto 180px',
                display: 'flex',
                flexDirection: 'column',
                gap: '20px',
                cursor: drawMode ? 'crosshair' : 'text',
                overflow: 'visible',
                backgroundColor: 'transparent',
                boxShadow: 'none',
                boxSizing: 'border-box'
              }}
            >
              {/* Restored Multi-Page TipTap Editors */}
              {pages.map((page) => (
                <MemoPageEditor
                  key={`${page.id}-${restoreCounter}`}
                  id={page.id}
                  initialContent={page.content}
                  onFocus={stableOnFocus}
                  onUpdate={stableOnUpdate}
                  onSelectionUpdate={stableOnSelectionUpdate}
                  editorsRef={editorsRef}
                  onCheckFlow={stableOnCheckFlow}
                  onBackspaceAtStart={stableOnBackspaceAtStart}
                  onContextMenu={stableOnContextMenu}
                />
              ))}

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
                      setActiveImageId(img.id)
                      setActiveShapeId(null)
                      blurAllEditors()
                      pushCanvasHistory()
                      dragShapeRef.current = { targetType: 'image', mode: 'move', imageId: img.id, startClientX: e.clientX, startClientY: e.clientY, startX: img.x, startY: img.y }
                    }}
                    onContextMenu={(e) => {
                      if (isCropping) return
                      e.preventDefault()
                      e.stopPropagation()
                      setActiveImageId(img.id)
                      setActiveShapeId(null)
                      blurAllEditors()
                      setContextMenu({ open: true, x: e.clientX, y: e.clientY, targetId: img.id, type: 'image' })
                    }}
                    style={{ position: 'absolute', left: `${img.x}px`, top: `${img.y}px`, width: `${img.w}px`, height: `${img.h}px`, zIndex: isCropping ? 550 : 450, cursor: drawMode ? 'crosshair' : (isCropping ? 'default' : 'move') }}
                  >
                    <img src={img.src} alt="Inserted" style={{ width: '100%', height: '100%', objectFit: 'fill', border: selected ? '2px solid #2563eb' : (isCropping ? 'none' : '1px solid #94a3b8') }} />
                    {selected && ['nw', 'ne', 'sw', 'se'].map(handle => (
                      <div
                        key={handle}
                        onMouseDown={(e) => {
                          e.stopPropagation()
                          blurAllEditors()
                          pushCanvasHistory()
                          dragShapeRef.current = {
                            targetType: 'image',
                            mode: 'resize',
                            handle,
                            imageId: img.id,
                            startClientX: e.clientX,
                            startClientY: e.clientY,
                            startX: img.x,
                            startY: img.y,
                            startW: img.w,
                            startH: img.h,
                          }
                        }}
                        style={{
                          position: 'absolute',
                          width: '8px',
                          height: '8px',
                          background: '#ffffff',
                          border: '1px solid #1d4ed8',
                          left: handle.includes('w') ? '-4px' : `${img.w - 4}px`,
                          top: handle.includes('n') ? '-4px' : `${img.h - 4}px`,
                          cursor: `${handle}-resize`,
                        }}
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
                            <div
                              key={`crop-${handle}`}
                              onMouseDown={(e) => {
                                e.stopPropagation();
                                dragShapeRef.current = {
                                  targetType: 'crop',
                                  handle,
                                  imageId: img.id,
                                  startClientX: e.clientX,
                                  startClientY: e.clientY,
                                  startTop: cropState.top,
                                  startRight: cropState.right,
                                  startBottom: cropState.bottom,
                                  startLeft: cropState.left,
                                  imgW: img.w,
                                  imgH: img.h
                                }
                              }}
                              style={{
                                position: 'absolute',
                                width: '12px', height: '12px',
                                background: '#2563eb',
                                border: '2px solid #fff',
                                borderRadius: '50%',
                                [handle.includes('n') ? 'top' : 'bottom']: '-6px',
                                [handle.includes('w') ? 'left' : 'right']: '-6px',
                                cursor: `${handle}-resize`
                              }}
                            />
                          ))}
                        </div>
                        <div style={{ position: 'absolute', bottom: '-36px', left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: '8px' }}>
                          <button onClick={(e) => { e.stopPropagation(); setCropState(null); }} style={{ background: '#ef4444', color: '#fff', border: 'none', padding: '4px 10px', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 600, boxShadow: '0 2px 5px rgba(0,0,0,0.2)' }}>Cancel</button>
                          <button onClick={(e) => { e.stopPropagation(); applyCrop(img); }} style={{ background: '#10b981', color: '#fff', border: 'none', padding: '4px 10px', borderRadius: '4px', cursor: 'pointer', fontSize: '13px', fontWeight: 600, boxShadow: '0 2px 5px rgba(0,0,0,0.2)' }}>Confirm</button>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}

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
                      setActiveShapeId(shape.id)
                      setActiveImageId(null)
                      blurAllEditors()
                      pushCanvasHistory()
                      dragShapeRef.current = { targetType: 'shape', mode: 'move', shapeId: shape.id, startClientX: e.clientX, startClientY: e.clientY, startX: shape.x, startY: shape.y }
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      setActiveShapeId(shape.id)
                      setActiveImageId(null)
                      blurAllEditors()
                      setContextMenu({ open: true, x: e.clientX, y: e.clientY, targetId: shape.id, type: 'shape' })
                    }}
                    style={{ position: 'absolute', left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px`, zIndex: 500, cursor: drawMode ? 'crosshair' : 'move' }}
                  >
                    <svg width={r.w} height={r.h} style={{ overflow: 'visible' }}>
                      {shape.type === 'rectangle' && <rect x="0" y="0" width={r.w} height={r.h} fill={shape.fill} stroke={shape.stroke} strokeWidth={shape.strokeWidth || 2} />}
                      {shape.type === 'circle' && <ellipse cx={r.w / 2} cy={r.h / 2} rx={r.w / 2} ry={r.h / 2} fill={shape.fill} stroke={shape.stroke} strokeWidth={shape.strokeWidth || 2} />}
                      {shape.type === 'triangle' && <polygon points={`${r.w / 2},0 0,${r.h} ${r.w},${r.h}`} fill={shape.fill} stroke={shape.stroke} strokeWidth={shape.strokeWidth || 2} />}
                      {shape.type === 'line' && (
                        <line
                          x1={shape.w < 0 ? Math.abs(shape.w) : 0}
                          y1={shape.h < 0 ? Math.abs(shape.h) : 0}
                          x2={shape.w < 0 ? 0 : Math.abs(shape.w)}
                          y2={shape.h < 0 ? 0 : Math.abs(shape.h)}
                          stroke={shape.stroke}
                          strokeWidth={shape.strokeWidth || 3}
                        />
                      )}
                    </svg>
                    {selected && ['nw', 'ne', 'sw', 'se'].map(handle => (
                      <div
                        key={handle}
                        onMouseDown={(e) => {
                          e.stopPropagation()
                          blurAllEditors()
                          dragShapeRef.current = {
                            targetType: 'shape',
                            mode: 'resize',
                            handle,
                            shapeId: shape.id,
                            startClientX: e.clientX,
                            startClientY: e.clientY,
                            startX: shape.x,
                            startY: shape.y,
                            startW: shape.w,
                            startH: shape.h,
                          }
                        }}
                        style={{
                          position: 'absolute',
                          width: '8px',
                          height: '8px',
                          background: '#ffffff',
                          border: '1px solid #1d4ed8',
                          left: handle.includes('w') ? '-4px' : `${r.w - 4}px`,
                          top: handle.includes('n') ? '-4px' : `${r.h - 4}px`,
                          cursor: `${handle}-resize`,
                        }}
                      />
                    ))}
                  </div>
                )
              })}
            </div>
          </div>
        </main>

        {/* Groq Vision Side Task Pane */}
        <aside
          ref={paneRef}
          className={`math-task-pane ${isPaneOpen ? 'is-open' : ''}`}
          style={{ top: '154px' }}
        >
          <div className="pane-header">
            <h3 className="pane-title">Import from Image</h3>
            <button
              onClick={() => setIsPaneOpen(false)}
              className="btn-close-pane"
              title="Close Panel"
            >
              ×
            </button>
          </div>

          <div className="pane-content">
            {/* Click to upload / Drag zone */}
            <div
              onClick={triggerFilePicker}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`pane-upload-zone ${isDragging ? 'is-dragging' : ''} ${imagePreview ? 'has-preview' : ''}`}
            >
              {imagePreview ? (
                <div className="preview-container">
                  <img src={imagePreview} alt="Uploaded Preview" className="preview-thumbnail" />
                  <p className="preview-caption">Click or drop here to change image</p>
                </div>
              ) : (
                <div className="upload-placeholder">
                  <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="upload-icon">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                    <polyline points="17 8 12 3 7 8"></polyline>
                    <line x1="12" y1="3" x2="12" y2="15"></line>
                  </svg>
                  <p className="upload-text">
                    <strong>Drag & drop</strong> image here, <br />
                    <strong>paste (Ctrl+V)</strong>, or <br />
                    <strong>click</strong> to browse
                  </p>
                </div>
              )}
            </div>

            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileSelect}
              accept="image/png, image/jpeg"
              style={{ display: 'none' }}
            />

            {/* Analysis Loading Indicator */}
            {isLoading && (
              <div className="pane-loading-bar">
                <span className="spinner" />
                Analyzing equations...
              </div>
            )}

            {/* Success Message Banner */}
            {successCount !== null && (
              <div className="pane-success-banner">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="success-icon">
                  <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
                <span>{successCount} equation{successCount !== 1 ? 's' : ''} inserted.</span>
              </div>
            )}

            {/* Error Banner */}
            {errorMsg && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', margin: '8px 0' }}>
                <div className="pane-error-banner" style={{ margin: 0 }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="error-icon" style={{ flexShrink: 0 }}>
                    <circle cx="12" cy="12" r="10"></circle>
                    <line x1="12" y1="8" x2="12" y2="12"></line>
                    <line x1="12" y1="16" x2="12.01" y2="16"></line>
                  </svg>
                  <span>{errorMsg}</span>
                </div>
                {lastProcessedFile && (
                  <button
                    onClick={() => processImageFile(lastProcessedFile)}
                    className="pane-retry-btn"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ marginRight: '6px' }}>
                      <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l.73-.73" />
                    </svg>
                    Try Again
                  </button>
                )}
              </div>
            )}

            <div className="pane-instructions">
              <h4>Instructions:</h4>
              <ul>
                <li>Supports standard <strong>PNG</strong> and <strong>JPEG</strong> formats.</li>
                <li>Ensure formula handwriting or screenshot is clear.</li>
                <li>Global keyboard paste (<strong>Ctrl+V</strong>) automatically triggers extraction when this panel is open.</li>
              </ul>
            </div>
          </div>
        </aside>
      </div>

      {contextMenu.open && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="custom-context-menu"
          style={{
            position: 'fixed',
            top: `${contextMenu.y}px`,
            left: `${contextMenu.x}px`,
            zIndex: 99999,
          }}
        >
          {contextMenu.type === 'editor' && renderEditorMenu()}
          {contextMenu.type === 'shape' && renderShapeMenu()}
          {contextMenu.type === 'image' && renderImageMenu()}
        </div>
      )}

      {resizeDialog.open && (
        <div className="resize-dialog-overlay" onClick={() => setResizeDialog({ open: false, imageId: null, width: 0, height: 0 })}>
          <div className="resize-dialog-card" onClick={(e) => e.stopPropagation()}>
            <h4>Resize Image</h4>
            <div className="input-group">
              <label>Width (px)</label>
              <input
                type="number"
                value={resizeDialog.width}
                onChange={(e) => setResizeDialog(prev => ({ ...prev, width: parseInt(e.target.value) || 0 }))}
              />
            </div>
            <div className="input-group">
              <label>Height (px)</label>
              <input
                type="number"
                value={resizeDialog.height}
                onChange={(e) => setResizeDialog(prev => ({ ...prev, height: parseInt(e.target.value) || 0 }))}
              />
            </div>
            <div className="dialog-actions">
              <button className="btn-cancel" onClick={() => setResizeDialog({ open: false, imageId: null, width: 0, height: 0 })}>Cancel</button>
              <button className="btn-save" onClick={() => {
                pushCanvasHistory()
                setInsertedImages(prev => prev.map(img => img.id === resizeDialog.imageId ? { ...img, w: resizeDialog.width, h: resizeDialog.height } : img))
                setResizeDialog({ open: false, imageId: null, width: 0, height: 0 })
              }}>Apply</button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Auto-save Status Pill Indicator */}
      <div
        className="save-status-indicator"
        style={{
          position: 'fixed',
          right: '24px',
          bottom: '110px',
          padding: '8px 14px',
          backgroundColor: 'rgba(255, 255, 255, 0.95)',
          border: '1px solid #e5e7eb',
          borderRadius: '20px',
          boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
          backdropFilter: 'blur(8px)',
          fontSize: '12px',
          fontWeight: '600',
          color: saveStatus === 'Saving...' ? '#2563eb' : saveStatus.startsWith('Saved') ? '#059669' : '#4b5563',
          zIndex: 1050,
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          transition: 'all 0.3s ease',
          pointerEvents: 'none',
          fontFamily: 'var(--font-sans), sans-serif'
        }}
      >
        <span
          style={{
            width: '6px',
            height: '6px',
            borderRadius: '50%',
            backgroundColor: saveStatus === 'Saving...' ? '#2563eb' : saveStatus.startsWith('Saved') ? '#059669' : '#9ca3af',
            display: 'inline-block',
            animation: saveStatus === 'Saving...' ? 'pulse 1.2s infinite ease-in-out' : 'none'
          }}
        />
        <span>{saveStatus}</span>
      </div>

      {/* Zoom Bar MS Word Style */}
      <div
        className="zoom-bar-container"
        style={{
          position: 'fixed',
          right: '32px',
          bottom: '32px',
          backgroundColor: '#ffffff',
          border: '1px solid #e5e7eb',
          borderRadius: '30px',
          padding: '8px 24px',
          display: 'flex',
          alignItems: 'center',
          gap: '18px',
          boxShadow: '0 6px 12px -2px rgba(0, 0, 0, 0.15), 0 3px 6px -2px rgba(0, 0, 0, 0.1)',
          zIndex: 1050,
          fontFamily: 'var(--font-sans), sans-serif',
          userSelect: 'none'
        }}
      >
        <button
          onClick={() => setZoomLevel(prev => Math.max(50, prev - 10))}
          style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '26px', fontWeight: 'bold', color: '#4b5563', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px' }}
        >−</button>

        <input
          type="range"
          min="50"
          max="200"
          step="10"
          value={zoomLevel}
          onChange={(e) => setZoomLevel(Number(e.target.value))}
          style={{ width: '150px', cursor: 'pointer' }}
        />

        <button
          onClick={() => setZoomLevel(prev => Math.min(200, prev + 10))}
          style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '26px', fontWeight: 'bold', color: '#4b5563', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px' }}
        >+</button>

        <span style={{ fontSize: '18px', fontWeight: '600', color: '#374151', minWidth: '55px', textAlign: 'right', cursor: 'pointer' }} onClick={() => setZoomLevel(100)} title="Reset to 100%">
          {zoomLevel}%
        </span>
      </div>

    </div>
  )
}
