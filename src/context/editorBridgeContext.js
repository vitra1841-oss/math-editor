import { createContext, useContext } from 'react'

export const EditorBridgeContext = createContext(null)

const noop = () => {}

const fallbackBridge = {
  hasActiveCanvas: false,
  clearCanvasSelection: noop,
  setActiveMathField: noop,
  clearActiveMathField: noop,
}

export function useEditorBridge() {
  return useContext(EditorBridgeContext) ?? fallbackBridge
}
