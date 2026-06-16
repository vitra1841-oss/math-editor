import { useState, useEffect, useRef, useCallback } from 'react'
import { roundCm, PAGE_WIDTH_PX } from '../constants/layout.js'
import { copySelection, readPlainTextFromClipboard, copySelectionAsImage } from '../utils/clipboard.js'

export function useCanvas({
  currentWorkspaceId,
  editor,
  zoomLevel,
  editorsRef,
  setActiveEditor,
  activePageId,
}) {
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

  const [textBoxes, _setTextBoxes] = useState([])
  const textBoxesRef = useRef(textBoxes)
  const setTextBoxes = (newTextBoxes) => {
    const value = typeof newTextBoxes === 'function' ? newTextBoxes(textBoxesRef.current) : newTextBoxes;
    textBoxesRef.current = value;
    _setTextBoxes(value);
  }

  const [activeShapeId, setActiveShapeId] = useState(null)
  const [activeImageId, setActiveImageId] = useState(null)
  const [activeTextBoxId, setActiveTextBoxId] = useState(null)
  const [selectedIds, _setSelectedIds] = useState([])
  const selectedIdsRef = useRef(selectedIds)
  const setSelectedIds = (newSelected) => {
    const value = typeof newSelected === 'function' ? newSelected(selectedIdsRef.current) : newSelected;
    selectedIdsRef.current = value;
    _setSelectedIds(value);
  }

  useEffect(() => {
    const activeShape = selectedIds.find(id => id.startsWith('shape-')) || null
    const activeImage = selectedIds.find(id => id.startsWith('img-')) || null
    const activeTextBox = selectedIds.find(id => id.startsWith('textbox-')) || null
    
    setActiveShapeId(activeShape)
    setActiveImageId(activeImage)
    setActiveTextBoxId(activeTextBox)
  }, [selectedIds])

  const [drawMode, setDrawMode] = useState(null)
  const [cropState, setCropState] = useState(null)

  const [contextMenu, setContextMenu] = useState({ open: false, x: 0, y: 0, type: null, targetId: null, editorInstance: null })
  const [resizeDialog, setResizeDialog] = useState({ open: false, imageId: null, width: 0, height: 0 })
  const [shapeContextMenu, setShapeContextMenu] = useState({ open: false, x: 0, y: 0, targetId: null, targetType: null })

  const [unifiedTimeline, setUnifiedTimeline] = useState([])
  const [unifiedRedoTimeline, setUnifiedRedoTimeline] = useState([])
  const unifiedTimelineRef = useRef([])
  const unifiedRedoTimelineRef = useRef([])
  const isPerformingUndoRedoRef = useRef(false)

  const drawStateRef = useRef(null)
  const dragShapeRef = useRef(null)
  const imageInsertInputRef = useRef(null)
  const activeMathFieldRef = useRef({ field: null, textarea: null })
  const contextMenuMathFieldRef = useRef(null)
  const contextMenuMathFieldTextareaRef = useRef(null)
  const contextMenuMathNodePosRef = useRef(null)

  const canvasHistoryRef = useRef([])
  const canvasRedoHistoryRef = useRef([])

  const clearCanvasSelection = useCallback(() => {
    setSelectedIds([])
    setActiveShapeId(null)
    setActiveImageId(null)
    setActiveTextBoxId(null)
  }, [])

  const setActiveMathField = useCallback((field, textarea) => {
    activeMathFieldRef.current = { field, textarea }
  }, [])

  const clearActiveMathField = useCallback((field) => {
    if (activeMathFieldRef.current.field === field) {
      activeMathFieldRef.current = { field: null, textarea: null }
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

  const getShapeRect = (shape) => {
    const x = Math.min(shape.x, shape.x + shape.w)
    const y = Math.min(shape.y, shape.y + shape.h)
    const w = Math.max(6, Math.abs(shape.w))
    const h = Math.max(6, Math.abs(shape.h))
    return { x, y, w, h }
  }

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
    unifiedTimelineRef.current = val;
    setUnifiedTimeline(val);
    localStorage.setItem(`${currentWorkspaceId}_unified_timeline`, JSON.stringify(val));
  }

  const saveUnifiedRedoTimeline = (val) => {
    unifiedRedoTimelineRef.current = val;
    setUnifiedRedoTimeline(val);
    localStorage.setItem(`${currentWorkspaceId}_unified_redo_timeline`, JSON.stringify(val));
  }

  const clearCanvasHistory = () => {
    canvasHistoryRef.current = [];
    canvasRedoHistoryRef.current = [];
    unifiedTimelineRef.current = [];
    unifiedRedoTimelineRef.current = [];
    saveCanvasUndoHistory([]);
    saveCanvasRedoHistory([]);
    saveUnifiedTimeline([]);
    saveUnifiedRedoTimeline([]);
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
      saveUnifiedTimeline(timeline ? JSON.parse(timeline) : []);
      saveUnifiedRedoTimeline(redoTimeline ? JSON.parse(redoTimeline) : []);
    } catch (e) {
      console.error('Failed to load canvas history:', e);
      canvasHistoryRef.current = [];
      canvasRedoHistoryRef.current = [];
      saveUnifiedTimeline([]);
      saveUnifiedRedoTimeline([]);
    }
  }, [currentWorkspaceId]);

  const pushCanvasHistory = () => {
    const newUndoStack = [
      ...canvasHistoryRef.current,
      { shapes: [...shapesRef.current], insertedImages: [...insertedImagesRef.current], textBoxes: [...textBoxesRef.current] }
    ].slice(-50);
    saveCanvasUndoHistory(newUndoStack);
    saveCanvasRedoHistory([]);

    const newTimeline = [...unifiedTimelineRef.current, 'canvas'].slice(-100);
    saveUnifiedTimeline(newTimeline);
    saveUnifiedRedoTimeline([]);
  }

  const onTextChangeTrack = useCallback(() => {
    if (isPerformingUndoRedoRef.current) return;

    if (unifiedTimelineRef.current[unifiedTimelineRef.current.length - 1] !== 'text') {
      const newTimeline = [...unifiedTimelineRef.current, 'text'].slice(-100);
      saveUnifiedTimeline(newTimeline);
      saveUnifiedRedoTimeline([]);
    }
  }, [unifiedTimeline, currentWorkspaceId]);

  const performUndo = () => {
    isPerformingUndoRedoRef.current = true;
    try {
      if (unifiedTimelineRef.current.length > 0) {
        const nextTimeline = [...unifiedTimelineRef.current];
        const actionType = nextTimeline.pop();

        if (actionType === 'canvas') {
          if (canvasHistoryRef.current.length > 0) {
            const currentSnapshot = { shapes: [...shapesRef.current], insertedImages: [...insertedImagesRef.current], textBoxes: [...textBoxesRef.current] };
            const newRedoStack = [...canvasRedoHistoryRef.current, currentSnapshot].slice(-50);
            saveCanvasRedoHistory(newRedoStack);

            const prev = canvasHistoryRef.current[canvasHistoryRef.current.length - 1];
            saveCanvasUndoHistory(canvasHistoryRef.current.slice(0, -1));

            setShapes(prev.shapes);
            setInsertedImages(prev.insertedImages);
            setTextBoxes(prev.textBoxes || []);
            setActiveShapeId(null);
            setActiveImageId(null);
            setActiveTextBoxId(null);

            saveUnifiedTimeline(nextTimeline);
            saveUnifiedRedoTimeline([...unifiedRedoTimelineRef.current, 'canvas'].slice(-100));
          } else {
            saveUnifiedTimeline(nextTimeline);
            setTimeout(performUndo, 0);
          }
        } else if (actionType === 'text') {
          if (editor && editor.can().undo()) {
            editor.chain().focus().undo().run();
            saveUnifiedTimeline(nextTimeline);
            saveUnifiedRedoTimeline([...unifiedRedoTimelineRef.current, 'text'].slice(-100));
          } else {
            saveUnifiedTimeline(nextTimeline);
            setTimeout(performUndo, 0);
          }
        }
      } else {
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
      if (unifiedRedoTimelineRef.current.length > 0) {
        const nextRedoTimeline = [...unifiedRedoTimelineRef.current];
        const actionType = nextRedoTimeline.pop();

        if (actionType === 'canvas') {
          if (canvasRedoHistoryRef.current.length > 0) {
            const currentSnapshot = { shapes: [...shapesRef.current], insertedImages: [...insertedImagesRef.current], textBoxes: [...textBoxesRef.current] };
            const newUndoStack = [...canvasHistoryRef.current, currentSnapshot].slice(-50);
            saveCanvasUndoHistory(newUndoStack);

            const next = canvasRedoHistoryRef.current[canvasRedoHistoryRef.current.length - 1];
            saveCanvasRedoHistory(canvasRedoHistoryRef.current.slice(0, -1));

            setShapes(next.shapes);
            setInsertedImages(next.insertedImages);
            setTextBoxes(next.textBoxes || []);
            setActiveShapeId(null);
            setActiveImageId(null);
            setActiveTextBoxId(null);

            saveUnifiedRedoTimeline(nextRedoTimeline);
            saveUnifiedTimeline([...unifiedTimelineRef.current, 'canvas'].slice(-100));
          } else {
            saveUnifiedRedoTimeline(nextRedoTimeline);
            setTimeout(performRedo, 0);
          }
        } else if (actionType === 'text') {
          if (editor && editor.can().redo()) {
            editor.chain().focus().redo().run();
            saveUnifiedRedoTimeline(nextRedoTimeline);
            saveUnifiedTimeline([...unifiedTimelineRef.current, 'text'].slice(-100));
          } else {
            saveUnifiedRedoTimeline(nextRedoTimeline);
            setTimeout(performRedo, 0);
          }
        }
      } else {
        if (editor && editor.can().redo()) {
          editor.chain().focus().redo().run();
        }
      }
    } finally {
      isPerformingUndoRedoRef.current = false;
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

  const handleEditorCopy = async () => {
    try {
      if (contextMenu.isMath) {
        const activeMathField = contextMenuMathFieldRef.current

        if (activeMathField?.latex) {
          const latex = activeMathField.latex()
          if (latex) {
            await navigator.clipboard.writeText(latex)
          }
          return
        }

        const activeEditor = contextMenu.editorInstance || editor
        if (activeEditor) {
          const pos = contextMenuMathNodePosRef.current
          if (pos != null) {
            activeEditor.commands.setNodeSelection(pos)
          }
          activeEditor.commands.focus()
          document.execCommand('copy')
        }
        return
      }

      if (editor) {
        editor.commands.focus()
        await copySelection()
      }
    } catch (err) {
      console.error('Failed to copy:', err)
    }
  }

  const handleEditorCut = async () => {
    try {
      if (contextMenu.isMath) {
        const activeMathField = contextMenuMathFieldRef.current

        if (activeMathField?.latex) {
          const latex = activeMathField.latex()
          if (latex) {
            await navigator.clipboard.writeText(latex)
            activeMathField.latex('')
          }
          return
        }

        const activeEditor = contextMenu.editorInstance || editor
        if (activeEditor) {
          const pos = contextMenuMathNodePosRef.current
          if (pos != null) {
            activeEditor.commands.setNodeSelection(pos)
          }
          activeEditor.commands.focus()
          document.execCommand('cut')
        }
        return
      }

      if (editor) {
        editor.commands.focus()
        const { from, to } = editor.state.selection
        if (from === to) return
        const text = editor.state.doc.textBetween(from, to)
        await navigator.clipboard.writeText(text)
        editor.commands.deleteSelection()
      }
    } catch (err) {
      console.error('Failed to cut:', err)
    }
  }

  const handleEditorPaste = async () => {
    try {
      if (contextMenu.isMath) {
        const activeMathField = contextMenuMathFieldRef.current

        if (activeMathField?.write) {
          const text = await readPlainTextFromClipboard()
          if (text) {
            activeMathField.write(text)
            contextMenuMathFieldTextareaRef.current?.focus?.()
          }
          return
        }

        const activeEditor = contextMenu.editorInstance || editor
        if (!activeEditor) return

        try {
          const clipboardItems = await navigator.clipboard.read()
          for (const item of clipboardItems) {
            if (item.types.includes('text/html')) {
              const blob = await item.getType('text/html')
              const htmlText = await blob.text()
              activeEditor.chain().focus().insertContent(htmlText).run()
              return
            }
          }
        } catch {
          // ignore
        }

        const text = await readPlainTextFromClipboard()
        if (text) {
          activeEditor.chain().focus().insertContent({
            type: 'mathQuillEquation',
            attrs: { latex: text },
          }).run()
        }
        return
      }

      if (!editor) return
      try {
        const clipboardItems = await navigator.clipboard.read()
        for (const item of clipboardItems) {
          if (item.types.includes('text/html')) {
            const blob = await item.getType('text/html')
            const htmlText = await blob.text()
            editor.chain().focus().insertContent(htmlText).run()
            return
          }
        }
      } catch {
        // ignore
      }
      const text = await readPlainTextFromClipboard()
      if (text) {
        editor.chain().focus().insertContent(text).run()
      }
    } catch (err) {
      console.error('Failed to paste:', err)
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

  const handleCopyForCanva = async () => {
    try {
      if (editor) {
        editor.commands.focus()
        await copySelectionAsImage()
      }
    } catch (err) {
      console.error('Failed to copy for Canva:', err)
    }
  }

  // TextBox handlers
  const insertTextBox = (x = 120, y = 120) => {
    const textBoxId = `textbox-${Date.now()}`
    pushCanvasHistory()
    setTextBoxes(prev => [
      ...prev,
      {
        id: textBoxId,
        x,
        y,
        w: 200,
        h: 100,
        content: '',
        fontFamily: 'Times New Roman',
        fontSize: 16,
        color: '#000000',
        bold: false,
        italic: false,
        underline: false,
      }
    ])
    setActiveTextBoxId(textBoxId)
  }

  const startDragging = useCallback((e, clickedId, mode = 'move', handle = null) => {
    if (drawMode) return
    e.stopPropagation()
    blurAllEditors()

    const isShiftOrCtrl = e.shiftKey || e.ctrlKey;
    let currentSelected = selectedIdsRef.current;
    if (isShiftOrCtrl) {
      if (selectedIdsRef.current.includes(clickedId)) {
        currentSelected = selectedIdsRef.current.filter(id => id !== clickedId);
        setSelectedIds(currentSelected);
      } else {
        currentSelected = [...selectedIdsRef.current, clickedId];
        setSelectedIds(currentSelected);
      }
    } else {
      if (!selectedIdsRef.current.includes(clickedId)) {
        currentSelected = [clickedId];
        setSelectedIds(currentSelected);
      }
    }

    if (mode === 'move') {
      pushCanvasHistory()
      const activeSelectedIds = currentSelected.includes(clickedId) ? currentSelected : [clickedId];
      dragShapeRef.current = {
        mode: 'move',
        startClientX: e.clientX,
        startClientY: e.clientY,
        draggedItems: activeSelectedIds.map(id => {
          let item = shapesRef.current.find(s => s.id === id) || 
                     textBoxesRef.current.find(tb => tb.id === id) || 
                     insertedImagesRef.current.find(img => img.id === id);
          return {
            id,
            startX: item ? item.x : 0,
            startY: item ? item.y : 0,
            type: id.startsWith('shape-') ? 'shape' : (id.startsWith('textbox-') ? 'textbox' : 'image')
          }
        })
      }
    } else if (mode === 'resize') {
      pushCanvasHistory()
      let item = shapesRef.current.find(s => s.id === clickedId) || 
                 textBoxesRef.current.find(tb => tb.id === clickedId) || 
                 insertedImagesRef.current.find(img => img.id === clickedId);
      if (!item) return
      
      dragShapeRef.current = {
        targetType: clickedId.startsWith('shape-') ? 'shape' : (clickedId.startsWith('textbox-') ? 'textbox' : 'image'),
        mode: 'resize',
        handle,
        shapeId: clickedId,
        textBoxId: clickedId,
        imageId: clickedId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startX: item.x,
        startY: item.y,
        startW: item.w,
        startH: item.h,
        shapeType: item.type || null
      }
    }
  }, [drawMode])

  const alignElements = useCallback((alignmentType) => {
    if (selectedIdsRef.current.length < 2) return;
    pushCanvasHistory();
    
    const getElementRect = (item) => {
      if (item.id.startsWith('shape-')) {
        return getShapeRect(item);
      }
      return { x: item.x, y: item.y, w: item.w, h: item.h };
    }
    
    // Collect all selected items with their rects
    const selectedItems = selectedIdsRef.current.map(id => {
      const item = shapesRef.current.find(s => s.id === id) || 
                   textBoxesRef.current.find(tb => tb.id === id) || 
                   insertedImagesRef.current.find(img => img.id === id);
      if (!item) return null;
      return { id, item, rect: getElementRect(item) };
    }).filter(Boolean);
    
    if (selectedItems.length < 2) return;
    
    // Compute anchor reference values based on alignment direction
    let anchorRect = { x: 0, y: 0, w: 0, h: 0 };
    
    if (alignmentType === 'left') {
      const minX = Math.min(...selectedItems.map(si => si.rect.x));
      anchorRect = { x: minX, y: 0, w: 0, h: 0 };
    } else if (alignmentType === 'right') {
      const maxRight = Math.max(...selectedItems.map(si => si.rect.x + si.rect.w));
      anchorRect = { x: maxRight, y: 0, w: 0, h: 0 };
    } else if (alignmentType === 'center') {
      const minX = Math.min(...selectedItems.map(si => si.rect.x));
      const maxRight = Math.max(...selectedItems.map(si => si.rect.x + si.rect.w));
      const centerX = (minX + maxRight) / 2;
      anchorRect = { x: centerX, y: 0, w: 0, h: 0 };
    } else if (alignmentType === 'top') {
      const minY = Math.min(...selectedItems.map(si => si.rect.y));
      anchorRect = { x: 0, y: minY, w: 0, h: 0 };
    } else if (alignmentType === 'bottom') {
      const maxBottom = Math.max(...selectedItems.map(si => si.rect.y + si.rect.h));
      anchorRect = { x: 0, y: maxBottom, w: 0, h: 0 };
    } else if (alignmentType === 'middle') {
      const minY = Math.min(...selectedItems.map(si => si.rect.y));
      const maxBottom = Math.max(...selectedItems.map(si => si.rect.y + si.rect.h));
      const centerY = (minY + maxBottom) / 2;
      anchorRect = { x: 0, y: centerY, w: 0, h: 0 };
    }
    
    const shapeUpdates = {};
    const textboxUpdates = {};
    const imageUpdates = {};
    
    selectedItems.forEach(({ id, item, rect: itemRect }) => {
      let dx = 0;
      let dy = 0;
      
      if (alignmentType === 'left') {
        dx = anchorRect.x - itemRect.x;
      } else if (alignmentType === 'right') {
        dx = anchorRect.x - (itemRect.x + itemRect.w);
      } else if (alignmentType === 'center') {
        dx = anchorRect.x - (itemRect.x + itemRect.w / 2);
      } else if (alignmentType === 'top') {
        dy = anchorRect.y - itemRect.y;
      } else if (alignmentType === 'bottom') {
        dy = anchorRect.y - (itemRect.y + itemRect.h);
      } else if (alignmentType === 'middle') {
        dy = anchorRect.y - (itemRect.y + itemRect.h / 2);
      }
      
      if (id.startsWith('shape-')) {
        shapeUpdates[id] = { x: item.x + dx, y: item.y + dy };
      } else if (id.startsWith('textbox-')) {
        textboxUpdates[id] = { x: item.x + dx, y: item.y + dy };
      } else if (id.startsWith('img-')) {
        imageUpdates[id] = { x: item.x + dx, y: item.y + dy };
      }
    });
    
    if (Object.keys(shapeUpdates).length > 0) {
      setShapes(prev => prev.map(s => shapeUpdates[s.id] ? { ...s, ...shapeUpdates[s.id] } : s));
    }
    if (Object.keys(textboxUpdates).length > 0) {
      setTextBoxes(prev => prev.map(tb => textboxUpdates[tb.id] ? { ...tb, ...textboxUpdates[tb.id] } : tb));
    }
    if (Object.keys(imageUpdates).length > 0) {
      setInsertedImages(prev => prev.map(img => imageUpdates[img.id] ? { ...img, ...imageUpdates[img.id] } : img));
    }
  }, [])

  const handleTextBoxMouseDown = (e, textBox) => {
    startDragging(e, textBox.id, 'move')
  }

  const handleTextBoxContextMenu = (e, textBox) => {
    e.preventDefault()
    e.stopPropagation()
    let currentSelect = selectedIdsRef.current
    if (!selectedIdsRef.current.includes(textBox.id)) {
      currentSelect = [textBox.id]
      setSelectedIds(currentSelect)
    }
    blurAllEditors()
    setContextMenu({ open: true, x: e.clientX, y: e.clientY, targetId: textBox.id, type: currentSelect.length >= 2 ? 'multi' : 'textbox' })
  }

  const handleTextBoxResizeHandleMouseDown = (e, textBox, handle) => {
    startDragging(e, textBox.id, 'resize', handle)
  }

  const updateTextBoxContent = (textBoxId, content) => {
    setTextBoxes(prev => prev.map(tb => tb.id === textBoxId ? { ...tb, content } : tb))
  }

  const updateTextBoxStyle = (textBoxId, style, value) => {
    setTextBoxes(prev => {
      const tb = prev.find(t => t.id === textBoxId)
      if (!tb || tb[style] === value) return prev // 🔥 RETURN SAME ARRAY

      return prev.map(t =>
        t.id === textBoxId
          ? { ...t, [style]: value }
          : t
      )
    })
  }

  const bringTextBoxToFront = (id) => {
    pushCanvasHistory()
    setTextBoxes(prev => {
      const target = prev.find(tb => tb.id === id)
      if (!target) return prev
      return [...prev.filter(tb => tb.id !== id), target]
    })
  }

  const sendTextBoxToBack = (id) => {
    pushCanvasHistory()
    setTextBoxes(prev => {
      const target = prev.find(tb => tb.id === id)
      if (!target) return prev
      return [target, ...prev.filter(tb => tb.id !== id)]
    })
  }

  const copyTextBox = async (textBoxId) => {
    const textBox = textBoxesRef.current.find(tb => tb.id === textBoxId)
    if (!textBox) return
    const copyStr = JSON.stringify({ type: 'textbox-copy', data: textBox })
    await navigator.clipboard.writeText(copyStr).catch(() => null)
  }

  const pasteTextBox = async () => {
    try {
      const text = await navigator.clipboard.readText()
      if (text && text.includes('textbox-copy')) {
        const parsed = JSON.parse(text)
        if (parsed.type === 'textbox-copy') {
          const newTextBox = { ...parsed.data, id: `textbox-${Date.now()}`, x: parsed.data.x + 20, y: parsed.data.y + 20 }
          pushCanvasHistory()
          setTextBoxes(prev => [...prev, newTextBox])
          setSelectedIds([newTextBox.id])
          setActiveTextBoxId(newTextBox.id)
          return true
        }
      }
    } catch {
      // ignore
    }
    return false
  }

  const pasteFromCanvasRef = useRef(null)
  
  const pasteFromCanvas = async () => {
    try {
      const text = await navigator.clipboard.readText()
      if (text && (text.includes('shape-copy') || text.includes('image-copy') || text.includes('textbox-copy'))) {
        const parsed = JSON.parse(text)
        if (parsed.type === 'shape-copy') {
          const newShape = { ...parsed.data, id: `shape-${Date.now()}`, x: parsed.data.x + 20, y: parsed.data.y + 20 }
          pushCanvasHistory()
          setShapes(prev => [...prev, newShape])
          setSelectedIds([newShape.id])
          setActiveShapeId(newShape.id)
          return true
        } else if (parsed.type === 'image-copy') {
          const newImg = { ...parsed.data, id: `img-${Date.now()}`, x: parsed.data.x + 20, y: parsed.data.y + 20 }
          pushCanvasHistory()
          setInsertedImages(prev => [...prev, newImg])
          setSelectedIds([newImg.id])
          setActiveImageId(newImg.id)
          return true
        } else if (parsed.type === 'textbox-copy') {
          const newTextBox = { ...parsed.data, id: `textbox-${Date.now()}`, x: parsed.data.x + 20, y: parsed.data.y + 20 }
          pushCanvasHistory()
          setTextBoxes(prev => [...prev, newTextBox])
          setSelectedIds([newTextBox.id])
          setActiveTextBoxId(newTextBox.id)
          return true
        }
      }
    } catch {
      // ignore
    }
    return false
  }
  
  pasteFromCanvasRef.current = pasteFromCanvas

  const duplicateShape = async (shapeId) => {
    const shape = shapesRef.current.find(s => s.id === shapeId)
    if (!shape) return
    const newShape = { ...shape, id: `shape-${Date.now()}`, x: shape.x + 20, y: shape.y + 20 }
    pushCanvasHistory()
    setShapes(prev => [...prev, newShape])
    setSelectedIds([newShape.id])
    setActiveShapeId(newShape.id)
  }

  const duplicateImage = async (imageId) => {
    const img = insertedImagesRef.current.find(i => i.id === imageId)
    if (!img) return
    const newImg = { ...img, id: `img-${Date.now()}`, x: img.x + 20, y: img.y + 20 }
    pushCanvasHistory()
    setInsertedImages(prev => [...prev, newImg])
    setSelectedIds([newImg.id])
    setActiveImageId(newImg.id)
  }

  const duplicateTextBox = async (textBoxId) => {
    const textBox = textBoxesRef.current.find(tb => tb.id === textBoxId)
    if (!textBox) return
    const newTextBox = { ...textBox, id: `textbox-${Date.now()}`, x: textBox.x + 20, y: textBox.y + 20 }
    pushCanvasHistory()
    setTextBoxes(prev => [...prev, newTextBox])
    setSelectedIds([newTextBox.id])
    setActiveTextBoxId(newTextBox.id)
  }

  const onCanvasMouseDown = (e) => {
    setShapeContextMenu({ open: false, x: 0, y: 0, targetId: null, targetType: null })
    setSelectedIds([])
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
    drawStateRef.current = { shapeId, shapeType: drawMode, startX: x, startY: y, wrapperRect: rect }
  }

  const onCanvasClick = () => {
    setSelectedIds([])
    setActiveShapeId(null)
    setActiveImageId(null)
    setActiveTextBoxId(null)
    if (editor && !drawMode) {
      editor.commands.focus()
    }
  }

  const handleImageMouseDown = (e, img) => {
    const isCropping = cropState && cropState.imageId === img.id
    if (drawMode || isCropping) return
    startDragging(e, img.id, 'move')
  }

  const handleImageContextMenu = (e, img) => {
    const isCropping = cropState && cropState.imageId === img.id
    if (isCropping) return
    e.preventDefault()
    e.stopPropagation()
    let currentSelect = selectedIdsRef.current
    if (!selectedIdsRef.current.includes(img.id)) {
      currentSelect = [img.id]
      setSelectedIds(currentSelect)
    }
    blurAllEditors()
    setContextMenu({ open: true, x: e.clientX, y: e.clientY, targetId: img.id, type: currentSelect.length >= 2 ? 'multi' : 'image' })
  }

  const handleShapeMouseDown = (e, shape) => {
    if (drawMode) return
    startDragging(e, shape.id, 'move')
  }

  const handleShapeContextMenu = (e, shape) => {
    e.preventDefault()
    e.stopPropagation()
    let currentSelect = selectedIdsRef.current
    if (!selectedIdsRef.current.includes(shape.id)) {
      currentSelect = [shape.id]
      setSelectedIds(currentSelect)
    }
    blurAllEditors()
    setContextMenu({ open: true, x: e.clientX, y: e.clientY, targetId: shape.id, type: currentSelect.length >= 2 ? 'multi' : 'shape' })
  }

  const handleResizeHandleMouseDown = (e, img, handle) => {
    startDragging(e, img.id, 'resize', handle)
  }

  const handleShapeResizeHandleMouseDown = (e, shape, handle) => {
    startDragging(e, shape.id, 'resize', handle)
  }

  const handleCropHandleMouseDown = (e, img, handle) => {
    e.stopPropagation()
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
  }

  // Handle global key events (Delete, Undo, Redo, Copy, Paste shapes)
  useEffect(() => {
    const handleKeyDown = async (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') {
        return;
      }
      // Guard: if active element is contentEditable (textbox in editing mode), skip delete handler
      if (document.activeElement && document.activeElement.getAttribute('contentEditable') === 'true') {
        return;
      }
      const cmdOrCtrl = e.metaKey || e.ctrlKey;

      if ((e.key === 'Delete' || e.key === 'Backspace') && !cmdOrCtrl) {
        const ids = selectedIdsRef.current
        if (ids.length > 0) {
          e.preventDefault();
          pushCanvasHistory()
          setShapes(prev => prev.filter(s => !ids.includes(s.id)))
          setInsertedImages(prev => prev.filter(img => !ids.includes(img.id)))
          setTextBoxes(prev => prev.filter(tb => !ids.includes(tb.id)))
          setSelectedIds([])
          setActiveShapeId(null)
          setActiveImageId(null)
          setActiveTextBoxId(null)
          return;
        }
      }

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && !cmdOrCtrl) {
        const ids = selectedIdsRef.current
        if (ids.length > 0) {
          e.preventDefault();
          pushCanvasHistory();
          let dx = 0, dy = 0;
          if (e.key === 'ArrowUp') dy = -2;
          else if (e.key === 'ArrowDown') dy = 2;
          else if (e.key === 'ArrowLeft') dx = -2;
          else if (e.key === 'ArrowRight') dx = 2;
          setShapes(prev => prev.map(s => ids.includes(s.id) ? { ...s, x: s.x + dx, y: s.y + dy } : s))
          setTextBoxes(prev => prev.map(tb => ids.includes(tb.id) ? { ...tb, x: tb.x + dx, y: tb.y + dy } : tb))
          setInsertedImages(prev => prev.map(img => ids.includes(img.id) ? { ...img, x: img.x + dx, y: img.y + dy } : img))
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
          const shape = shapesRef.current.find(s => s.id === activeShapeId);
          if (shape) {
            const copyStr = JSON.stringify({ type: 'shape-copy', data: shape });
            await navigator.clipboard.writeText(copyStr).catch(() => null);
          }
        } else if (activeImageId) {
          const img = insertedImagesRef.current.find(i => i.id === activeImageId);
          if (img) {
            const copyStr = JSON.stringify({ type: 'image-copy', data: img });
            await navigator.clipboard.writeText(copyStr).catch(() => null);
          }
        } else if (activeTextBoxId) {
          const textBox = textBoxesRef.current.find(tb => tb.id === activeTextBoxId);
          if (textBox) {
            const copyStr = JSON.stringify({ type: 'textbox-copy', data: textBox });
            await navigator.clipboard.writeText(copyStr).catch(() => null);
          }
        }
      }

      if (cmdOrCtrl && e.key.toLowerCase() === 'v') {
        try {
          const text = await navigator.clipboard.readText();
          if (text && (text.includes('shape-copy') || text.includes('image-copy') || text.includes('textbox-copy'))) {
            const parsed = JSON.parse(text);
            if (parsed.type === 'shape-copy') {
              e.preventDefault();
              const newShape = { ...parsed.data, id: `shape-${Date.now()}`, x: parsed.data.x + 20, y: parsed.data.y + 20 };
              pushCanvasHistory()
              setShapes(prev => [...prev, newShape]);
              setSelectedIds([newShape.id]);
              return;
            } else if (parsed.type === 'image-copy') {
              e.preventDefault();
              const newImg = { ...parsed.data, id: `img-${Date.now()}`, x: parsed.data.x + 20, y: parsed.data.y + 20 };
              pushCanvasHistory()
              setInsertedImages(prev => [...prev, newImg]);
              setSelectedIds([newImg.id]);
              return;
            } else if (parsed.type === 'textbox-copy') {
              e.preventDefault();
              const newTextBox = { ...parsed.data, id: `textbox-${Date.now()}`, x: parsed.data.x + 20, y: parsed.data.y + 20 };
              pushCanvasHistory()
              setTextBoxes(prev => [...prev, newTextBox]);
              setSelectedIds([newTextBox.id]);
              setActiveTextBoxId(newTextBox.id);
              return;
            }
          }
        } catch {
          // ignore
        }
      }

      if (cmdOrCtrl && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        if (activeShapeId) {
          duplicateShape(activeShapeId);
        } else if (activeImageId) {
          duplicateImage(activeImageId);
        } else if (activeTextBoxId) {
          duplicateTextBox(activeTextBoxId);
        }
        return;
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [activeImageId, activeShapeId, activeTextBoxId, editor, unifiedTimeline, unifiedRedoTimeline])

  // Handle shape and crop mouse moves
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

  // Handle shape/image drag movement & resizes
  useEffect(() => {
    const calculateResize = (st, isImage, dx, dy, shiftKey) => {
      let newW = st.startW;
      let newH = st.startH;

      // Xử lý riêng cho line shape với 2 handles ở 2 đầu
      if (st.shapeType === 'line') {
        if (st.handle === 'start') {
          // Di chuyển điểm đầu: tính toán lại x, y, w, h dựa trên vị trí mới của điểm đầu
          // Điểm đầu mới: (st.startX + dx, st.startY + dy)
          // Điểm cuối giữ nguyên: (st.startX + st.startW, st.startY + st.startH)
          const newStartX = st.startX + dx;
          const newStartY = st.startY + dy;
          const endX = st.startX + st.startW;
          const endY = st.startY + st.startH;
          const newW = endX - newStartX;
          const newH = endY - newStartY;

          const next = { x: newStartX, y: newStartY, w: newW, h: newH };
          return next;
        } else if (st.handle === 'end') {
          // Di chuyển điểm cuối: tính toán lại w, h dựa trên vị trí mới của điểm cuối
          // Điểm đầu giữ nguyên: (st.startX, st.startY)
          // Điểm cuối mới: (st.startX + st.startW + dx, st.startY + st.startH + dy)
          const newW = st.startW + dx;
          const newH = st.startH + dy;

          const next = { x: st.startX, y: st.startY, w: newW, h: newH };
          return next;
        }
      }

      // Xử lý bình thường cho các shape khác với 4 handles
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

      if (st.mode === 'move' && st.draggedItems) {
        const shapeUpdates = {}
        const textboxUpdates = {}
        const imageUpdates = {}
        st.draggedItems.forEach(item => {
          if (item.type === 'shape') {
            shapeUpdates[item.id] = { x: item.startX + dx, y: item.startY + dy }
          } else if (item.type === 'textbox') {
            textboxUpdates[item.id] = { x: item.startX + dx, y: item.startY + dy }
          } else if (item.type === 'image') {
            imageUpdates[item.id] = { x: item.startX + dx, y: item.startY + dy }
          }
        })
        if (Object.keys(shapeUpdates).length > 0) {
          setShapes(prev => prev.map(s => shapeUpdates[s.id] ? { ...s, ...shapeUpdates[s.id] } : s))
        }
        if (Object.keys(textboxUpdates).length > 0) {
          setTextBoxes(prev => prev.map(tb => textboxUpdates[tb.id] ? { ...tb, ...textboxUpdates[tb.id] } : tb))
        }
        if (Object.keys(imageUpdates).length > 0) {
          setInsertedImages(prev => prev.map(img => imageUpdates[img.id] ? { ...img, ...imageUpdates[img.id] } : img))
        }
        return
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
      if (st.targetType === 'textbox') {
        setTextBoxes(prev => prev.map(tb => {
          if (tb.id !== st.textBoxId) return tb
          if (st.mode === 'move') return { ...tb, x: st.startX + dx, y: st.startY + dy }
          if (st.mode === 'resize') {
            return { ...tb, ...calculateResize(st, false, dx, dy, e.shiftKey) }
          }
          return tb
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

  // Escape key closes context menu
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setContextMenu(prev => prev.open ? { ...prev, open: false } : prev)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  return {
    shapes,
    setShapes,
    shapesRef,
    insertedImages,
    setInsertedImages,
    insertedImagesRef,
    textBoxes,
    setTextBoxes,
    textBoxesRef,
    activeShapeId,
    setActiveShapeId,
    activeImageId,
    setActiveImageId,
    activeTextBoxId,
    setActiveTextBoxId,
    selectedIds,
    setSelectedIds,
    drawMode,
    setDrawMode,
    cropState,
    setCropState,
    contextMenu,
    setContextMenu,
    resizeDialog,
    setResizeDialog,
    shapeContextMenu,
    setShapeContextMenu,
    unifiedTimeline,
    unifiedRedoTimeline,
    clearCanvasSelection,
    setActiveMathField,
    clearActiveMathField,
    activeMathFieldRef,
    contextMenuMathFieldRef,
    contextMenuMathFieldTextareaRef,
    contextMenuMathNodePosRef,
    dragShapeRef,
    drawStateRef,
    blurAllEditors,
    getShapeRect,
    pushCanvasHistory,
    onTextChangeTrack,
    performUndo,
    performRedo,
    bringShapeToFront,
    sendShapeToBack,
    bringImageToFront,
    sendImageToBack,
    bringTextBoxToFront,
    sendTextBoxToBack,
    copyTextBox,
    pasteTextBox,
    pasteFromCanvas,
    pasteFromCanvasRef,
    duplicateShape,
    duplicateImage,
    duplicateTextBox,
    handleOpenResizeDialog,
    applyCrop,
    insertImageFromClipboard,
    handleEditorCopy,
    handleEditorCut,
    handleEditorPaste,
    handleCopyForCanva,
    handleSelectAll,
    insertTextBox,
    handleTextBoxMouseDown,
    handleTextBoxContextMenu,
    handleTextBoxResizeHandleMouseDown,
    updateTextBoxContent,
    updateTextBoxStyle,
    onCanvasMouseDown,
    onCanvasClick,
    handleImageMouseDown,
    handleImageContextMenu,
    handleShapeMouseDown,
    handleShapeContextMenu,
    handleResizeHandleMouseDown,
    handleShapeResizeHandleMouseDown,
    handleCropHandleMouseDown,
    imageInsertInputRef,
    clearCanvasHistory,
    alignElements,
    startDragging
  }
}
