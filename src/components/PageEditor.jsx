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

function PageEditor({
  id,
  initialContent,
  onFocus,
  onUpdate,
  onSelectionUpdate,
  editorsRef,
  onCheckFlow,
  onBackspaceAtStart,
  onContextMenu,
  hasActiveCanvas
}) {
  const checkTimerRef = useRef(null);
  const hasActiveCanvasRef = useRef(hasActiveCanvas);

  useEffect(() => {
    hasActiveCanvasRef.current = hasActiveCanvas;
  }, [hasActiveCanvas]);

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
        if (hasActiveCanvasRef.current) {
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

export const MemoPageEditor = React.memo(PageEditor);
