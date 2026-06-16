import React, { useEffect, useRef } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { MathEquation } from '../MathEquation'
import { editorExtensions } from '../extensions/tiptapExtensions.js'
import { PaginationExtension } from '../extensions/PaginationPlugin.js'

function DocumentEditor({
  initialContent,
  onEditorReady,
  onUpdate,
  onSelectionUpdate,
  onContextMenu,
  onPageCountChange,
  hasActiveCanvas,
  pageCount,
  onCanvasPaste
}) {
  const hasActiveCanvasRef = useRef(hasActiveCanvas);
  const onEditorReadyRef = useRef(onEditorReady);
  const onCanvasPasteRef = useRef(onCanvasPaste);

  useEffect(() => {
    hasActiveCanvasRef.current = hasActiveCanvas;
  }, [hasActiveCanvas]);

  useEffect(() => {
    onEditorReadyRef.current = onEditorReady;
  }, [onEditorReady]);

  useEffect(() => {
    onCanvasPasteRef.current = onCanvasPaste;
  }, [onCanvasPaste]);

  const editor = useEditor({
    extensions: [
      StarterKit,
      MathEquation,
      ...editorExtensions,
      PaginationExtension.configure({
        onPageCountChange: onPageCountChange
      }),
    ],
    content: initialContent,
    editorProps: {
      attributes: {
        class: 'prose focus:outline-none math-editor-content',
      },
      handleKeyDown(view, event) {
        if (hasActiveCanvasRef.current) {
          return true; // Swallow all keys inside TipTap when a canvas shape or image is selected
        }
        return false;
      },
      handlePaste(view, event) {
        const text = event.clipboardData?.getData('text/plain') || ''
        if (
          text.includes('"type":"shape-copy"') ||
          text.includes('"type":"image-copy"') ||
          text.includes('"type":"textbox-copy"')
        ) {
          event.preventDefault()
          if (typeof onCanvasPasteRef.current === 'function') {
            onCanvasPasteRef.current()
          }
          return true
        }
        return false
      }
    },
    onUpdate({ editor }) {
      if (onUpdate) {
        onUpdate(editor.getJSON(), editor);
      }
    },
    onSelectionUpdate({ editor }) {
      if (onSelectionUpdate) {
        onSelectionUpdate(editor);
      }
    }
  });

  // Call onEditorReady when editor mounts/unmounts
  useEffect(() => {
    if (editor) {
      onEditorReadyRef.current(editor);
      return () => {
        onEditorReadyRef.current(null);
      };
    }
  }, [editor]);

  return (
    <div
      className="page-editor-container"
      style={{ height: `${(pageCount || 1) * 1143 - 20}px` }}
      onContextMenu={(e) => {
        if (onContextMenu) {
          onContextMenu(e, editor);
        }
      }}
    >
      <EditorContent editor={editor} />
    </div>
  );
}

export const MemoPageEditor = React.memo(DocumentEditor);
