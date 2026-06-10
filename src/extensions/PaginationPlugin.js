import { Extension } from '@tiptap/core'
import { Plugin, PluginKey } from 'prosemirror-state'
import { Decoration, DecorationSet } from 'prosemirror-view'

const pluginKey = new PluginKey('pagination')

function recalculateDecorations(view) {
  const decorations = []
  let accumulatedHeight = 0
  let pageCount = 1
  const PAGE_CONTENT_HEIGHT = 1047 // 1123px - 2 * 37.8px

  view.state.doc.forEach((node, offset) => {
    const domNode = view.nodeDOM(offset)
    let nodeHeight = 0
    if (domNode && domNode.getBoundingClientRect) {
      nodeHeight = domNode.getBoundingClientRect().height
    } else if (domNode && domNode.offsetHeight) {
      nodeHeight = domNode.offsetHeight
    } else {
      nodeHeight = 24 // Fallback height
    }

    if (accumulatedHeight + nodeHeight > PAGE_CONTENT_HEIGHT) {
      if (accumulatedHeight > 0) {
        // Overflow detected: insert grey gap widget before this node
        const remainingSpace = PAGE_CONTENT_HEIGHT - accumulatedHeight
        const gapHeight = remainingSpace + 20 // Remaining space + 20px page gap

        const widget = Decoration.widget(offset, () => {
          const div = document.createElement('div')
          div.className = 'page-gap-widget'
          div.style.height = `${gapHeight}px`
          div.style.backgroundColor = '#f0f0f0'
          div.style.width = 'calc(100% + 113.4px)'
          div.style.marginLeft = '-75.6px'
          div.style.pointerEvents = 'none'
          div.style.boxSizing = 'border-box'
          return div
        }, {
          side: -1, // Place decoration before the node
          block: true // Block decoration
        })

        decorations.push(widget)
        pageCount++
        accumulatedHeight = nodeHeight
      } else {
        // Node itself is taller than a single page, allow it to overflow and advance pageCount
        const extraPages = Math.floor(nodeHeight / PAGE_CONTENT_HEIGHT)
        pageCount += extraPages
        accumulatedHeight = nodeHeight % PAGE_CONTENT_HEIGHT
      }
    } else {
      accumulatedHeight += nodeHeight
    }
  })

  return {
    decorationSet: DecorationSet.create(view.state.doc, decorations),
    pageCount
  }
}

export const PaginationExtension = Extension.create({
  name: 'pagination',

  addOptions() {
    return {
      onPageCountChange: null,
    }
  },

  addProseMirrorPlugins() {
    const extension = this

    return [
      new Plugin({
        key: pluginKey,
        state: {
          init() {
            return DecorationSet.empty
          },
          apply(tr, value) {
            const meta = tr.getMeta(pluginKey)
            if (meta) {
              return meta
            }
            return value.map(tr.mapping, tr.doc)
          }
        },
        props: {
          decorations(state) {
            return pluginKey.getState(state)
          }
        },
        view(view) {
          // Recalculate on initial mount
          requestAnimationFrame(() => {
            const { decorationSet, pageCount } = recalculateDecorations(view)
            view.dispatch(view.state.tr.setMeta(pluginKey, decorationSet))
            if (extension.options.onPageCountChange) {
              extension.options.onPageCountChange(pageCount)
            }
          })

          return {
            update(view, prevState) {
              // Only recalculate when doc changes to prevent infinite loop of metadata dispatches
              if (view.state.doc !== prevState.doc) {
                requestAnimationFrame(() => {
                  const { decorationSet, pageCount } = recalculateDecorations(view)
                  view.dispatch(view.state.tr.setMeta(pluginKey, decorationSet))
                  if (extension.options.onPageCountChange) {
                    extension.options.onPageCountChange(pageCount)
                  }
                })
              }
            }
          }
        }
      })
    ]
  }
})
