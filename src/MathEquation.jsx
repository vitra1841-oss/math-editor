import { Node, mergeAttributes } from '@tiptap/core'
import { ReactNodeViewRenderer } from '@tiptap/react'
import MathQuillEquationView from './MathQuillEquationView'

export const MathEquation = Node.create({
  name: 'mathQuillEquation',

  group: 'inline',

  inline: true,

  atom: true,

  draggable: false,

  addAttributes() {
    return {
      latex: {
        default: '',
      },
      fill: {
        default: 'transparent',
      },
      stroke: {
        default: 'transparent',
      },
      strokeWidth: {
        default: 0,
      },
    }
  },

  parseHTML() {
    return [
      {
        tag: 'span[data-type="mathquill-equation"]',
        getAttrs: element => ({
          latex: element.getAttribute('data-latex'),
        }),
      },
    ]
  },

  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes, { 'data-type': 'mathquill-equation' })]
  },

  addNodeView() {
    return ReactNodeViewRenderer(MathQuillEquationView)
  },

  addCommands() {
    return {
      insertEquation:
        attributes =>
        ({ commands }) => {
          return commands.insertContent({
            type: this.name,
            attrs: attributes,
          })
        },
    }
  },
})
