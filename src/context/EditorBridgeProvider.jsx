import { useMemo } from 'react'
import { EditorBridgeContext } from './editorBridgeContext.js'

export function EditorBridgeProvider({
  children,
  hasActiveCanvas,
  onClearCanvasSelection,
  setActiveMathField,
  clearActiveMathField,
}) {
  const value = useMemo(
    () => ({
      hasActiveCanvas,
      clearCanvasSelection: onClearCanvasSelection,
      setActiveMathField,
      clearActiveMathField,
    }),
    [hasActiveCanvas, onClearCanvasSelection, setActiveMathField, clearActiveMathField],
  )

  return (
    <EditorBridgeContext.Provider value={value}>
      {children}
    </EditorBridgeContext.Provider>
  )
}
