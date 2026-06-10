import { Mark, Node, Extension } from '@tiptap/core'
import {
  CM_PX,
  FIXED_LEFT_PADDING_PX,
  DEFAULT_TAB_INTERVAL_CM,
} from '../constants/layout.js'

export const CustomUnderline = Mark.create({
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

export const TextColor = Mark.create({
  name: 'textColor',
  addAttributes() {
    return {
      color: {
        default: null,
        parseHTML: (element) => element.style.color || null,
        renderHTML: (attributes) => {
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
        getAttrs: (element) => (element.style.color ? { color: element.style.color } : false),
      },
    ]
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', HTMLAttributes, 0]
  },
  addCommands() {
    return {
      setTextColor:
        (color) =>
        ({ commands }) =>
          commands.setMark(this.name, { color }),
      unsetTextColor:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name),
    }
  },
})

export const TextHighlight = Mark.create({
  name: 'textHighlight',
  addAttributes() {
    return {
      color: {
        default: null,
        parseHTML: (element) => element.style.backgroundColor || null,
        renderHTML: (attributes) => {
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
        getAttrs: (element) =>
          element.style.backgroundColor ? { color: element.style.backgroundColor } : false,
      },
    ]
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', HTMLAttributes, 0]
  },
  addCommands() {
    return {
      setTextHighlight:
        (color) =>
        ({ commands }) =>
          commands.setMark(this.name, { color }),
      unsetTextHighlight:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name),
    }
  },
})

export const FontSize = Mark.create({
  name: 'fontSize',
  addAttributes() {
    return {
      size: {
        default: null,
        parseHTML: (element) => element.style.fontSize || null,
        renderHTML: (attributes) => {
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
        getAttrs: (element) => (element.style.fontSize ? { size: element.style.fontSize } : false),
      },
    ]
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', HTMLAttributes, 0]
  },
  addCommands() {
    return {
      setFontSize:
        (size) =>
        ({ commands }) =>
          commands.setMark(this.name, { size }),
      unsetFontSize:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name),
    }
  },
})

export const FontFamily = Mark.create({
  name: 'fontFamily',
  addAttributes() {
    return {
      font: {
        default: null,
        parseHTML: (element) => element.style.fontFamily || null,
        renderHTML: (attributes) => {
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
        getAttrs: (element) =>
          element.style.fontFamily ? { font: element.style.fontFamily.replace(/"/g, '') } : false,
      },
    ]
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', HTMLAttributes, 0]
  },
  addCommands() {
    return {
      setFontFamily:
        (font) =>
        ({ commands }) =>
          commands.setMark(this.name, { font }),
      unsetFontFamily:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name),
    }
  },
})

export const TextAlign = Extension.create({
  name: 'textAlign',
  addGlobalAttributes() {
    return [
      {
        types: ['paragraph', 'heading'],
        attributes: {
          align: {
            default: null,
            parseHTML: (element) => element.style.textAlign || null,
            renderHTML: (attributes) => {
              if (!attributes.align) return {}
              return { style: `text-align: ${attributes.align}` }
            },
          },
        },
      },
    ]
  },
})

export const TabStops = Extension.create({
  name: 'tabStops',
  addGlobalAttributes() {
    return [
      {
        types: ['paragraph'],
        attributes: {
          tabStops: {
            default: [],
            parseHTML: (element) => {
              const raw = element.getAttribute('data-tab-stops')
              if (!raw) return []
              try {
                const parsed = JSON.parse(raw)
                return Array.isArray(parsed) ? parsed : []
              } catch {
                return []
              }
            },
            renderHTML: (attributes) => {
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
        const contentStartX = pageRect
          ? pageRect.left + FIXED_LEFT_PADDING_PX
          : view.dom.getBoundingClientRect().left
        const cursorContentX = Math.max(0, caretLeft - contentStartX)

        const paragraphAttrs = editor.getAttributes('paragraph')
        const tabStops = Array.isArray(paragraphAttrs.tabStops) ? paragraphAttrs.tabStops : []
        const sortedStops = tabStops
          .map((stop) =>
            typeof stop === 'number'
              ? { positionCm: stop, leader: 'none' }
              : { positionCm: stop?.positionCm, leader: stop?.leader || 'none' },
          )
          .filter((stop) => Number.isFinite(stop.positionCm))
          .sort((a, b) => a.positionCm - b.positionCm)

        const nextStop = sortedStops.find((stop) => stop.positionCm * CM_PX > cursorContentX + 1)
        const defaultPx = DEFAULT_TAB_INTERVAL_CM * CM_PX
        const targetContentX = nextStop
          ? nextStop.positionCm * CM_PX
          : (Math.floor(cursorContentX / defaultPx) + 1) * defaultPx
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

export const PageBreak = Node.create({
  name: 'pageBreak',
  group: 'block',
  atom: true,
  isolating: true,
  selectable: false,
  draggable: false,

  parseHTML() {
    return [
      {
        tag: 'div[data-page-break="true"]',
      },
    ]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', { ...HTMLAttributes, 'data-page-break': 'true', class: 'page-break-node' }]
  },

  addCommands() {
    return {
      insertPageBreak:
        () =>
        ({ chain }) =>
          chain()
            .insertContent([
              { type: this.name },
              { type: 'paragraph' },
            ])
            .run(),
    }
  },
})

export const editorExtensions = [
  CustomUnderline,
  TextColor,
  TextHighlight,
  FontSize,
  FontFamily,
  TextAlign,
  TabStops,
  PageBreak,
]
