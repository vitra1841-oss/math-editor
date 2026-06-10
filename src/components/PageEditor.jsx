import React, { useEffect, useRef } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { MathEquation } from '../MathEquation'
import {
  CustomUnderline,
  TextColor,
  TextHighlight,
  FontSize,
  FontFamily,
  TextAlign,
  TabStops,
} from '../extensions/tiptapExtensions.js'
import { PaginationExtension } from '../extensions/PaginationPlugin.js'

function DocumentEditor({
  initialContent,
  onEditorReady,
  onUpdate,
  onSelectionUpdate,
  onContextMenu,
  onPageCountChange,
  hasActiveCanvas
}) {
  const hasActiveCanvasRef = useRef(hasActiveCanvas);
  const onEditorReadyRef = useRef(onEditorReady);

  useEffect(() => {
    hasActiveCanvasRef.current = hasActiveCanvas;
  }, [hasActiveCanvas]);

  useEffect(() => {
    onEditorReadyRef.current = onEditorReady;
  }, [onEditorReady]);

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

export const MemoPageEditor = React.memo(DocumentEditor);
