import { Extension } from '@tiptap/core'
import { Plugin, PluginKey } from 'prosemirror-state'
import { Decoration, DecorationSet } from 'prosemirror-view'

const pluginKey = new PluginKey('pagination')

// ── A4 layout constants ────────────────────────────────────────────────────
// A4 at ~96dpi: 794 × 1123 px
// Margins: left = 2cm = 75.6px (set via CSS padding-left)
//          top = bottom = right = 1cm = 37.8px
const PAGE_HEIGHT_PX = 1123
const PAGE_MARGIN_PX = 37.8        // 1 cm — top / bottom / right margin
const PAGE_GAP_PX   = 20           // visual gap drawn between pages
// Content-area height on each A4 page (excludes top + bottom margins)
const PAGE_CONTENT_HEIGHT = PAGE_HEIGHT_PX - PAGE_MARGIN_PX * 2  // ≈ 1047.4 px
// Total visual stride from one page start to the next (used in gap formula)
// gap widget must fill: remaining content area + bottom margin + page gap + top margin
const BETWEEN_PAGES = PAGE_MARGIN_PX + PAGE_GAP_PX + PAGE_MARGIN_PX  // 95.6 px

// ── DOM helper ────────────────────────────────────────────────────────────

/** Create the spacer div that visually separates pages. */
function createGapWidget(height) {
  const div = document.createElement('div')
  div.className = 'page-gap-widget'
  div.style.height   = `${height}px`
  div.style.display  = 'block'
  div.style.pointerEvents = 'none'
  return div
}

/**
 * Return the top-level child elements of the ProseMirror editor,
 * filtering out our own gap-widget decorations so the array index
 * matches view.state.doc's top-level child index.
 */
function getContentChildren(view) {
  return Array.from(view.dom.children).filter(
    el => !el.classList.contains('page-gap-widget')
  )
}

// ── Core calculation ──────────────────────────────────────────────────────

/**
 * Walk every top-level block in the document, compare its rendered height
 * against the remaining space on the current A4 page, and insert a
 * `page-gap-widget` decoration wherever a page break is needed.
 *
 * Rules implemented:
 *  • Every page has: top margin = 1 cm, bottom margin = 1 cm,
 *    left margin = 2 cm (handled by CSS padding), right margin = 1 cm.
 *  • Content that overflows the current page is pushed to the next page
 *    automatically — no manual "Add Page" needed.
 *  • A `pageBreak` node forces an immediate page transition.
 */
function recalculateDecorations(view) {
  const decorations = []
  let accumulatedHeight = 0  // height consumed on the *current* page
  let pageCount = 1

  // Snapshot DOM children now (before the loop may queue mutations)
  const domChildren = getContentChildren(view)

  view.state.doc.forEach((node, offset, index) => {
    // ── Manual / explicit page-break node ───────────────────────────────
    if (node.type?.name === 'pageBreak') {
      const remaining  = Math.max(0, PAGE_CONTENT_HEIGHT - accumulatedHeight)
      const gapHeight  = remaining + BETWEEN_PAGES

      decorations.push(
        Decoration.widget(
          offset,
          () => createGapWidget(gapHeight),
          { side: -1, block: true, key: `pb-${offset}` }
        )
      )
      pageCount++
      accumulatedHeight = 0
      return   // the pageBreak node itself takes 0 rendered height
    }

    // ── Measure this block ───────────────────────────────────────────────
    const domNode = domChildren[index] ?? null
    let nodeHeight = 24  // safe fallback while DOM hasn't mounted yet

    if (domNode && domNode.nodeType === Node.ELEMENT_NODE) {
      const style       = window.getComputedStyle(domNode)
      const marginBottom = parseFloat(style.marginBottom) || 0
      // offsetHeight = border + padding + content (no margin)
      // Add marginBottom to get the true space this block occupies
      nodeHeight = domNode.offsetHeight + marginBottom
    }

    // ── Overflow check ───────────────────────────────────────────────────
    if (accumulatedHeight + nodeHeight > PAGE_CONTENT_HEIGHT) {
      if (accumulatedHeight > 0) {
        // Auto page break: insert gap widget BEFORE this block
        const remaining = Math.max(0, PAGE_CONTENT_HEIGHT - accumulatedHeight)
        const gapHeight = remaining + BETWEEN_PAGES

        decorations.push(
          Decoration.widget(
            offset,
            () => createGapWidget(gapHeight),
            { side: -1, block: true, key: `auto-${offset}` }
          )
        )
        pageCount++
        accumulatedHeight = nodeHeight   // this block is now the first on the new page
      } else {
        // Block is taller than a full page — let it span as many pages as needed
        const extraPages   = Math.floor(nodeHeight / PAGE_CONTENT_HEIGHT)
        pageCount         += extraPages
        accumulatedHeight  = nodeHeight % PAGE_CONTENT_HEIGHT
      }
    } else {
      accumulatedHeight += nodeHeight
    }
  })

  return {
    decorationSet: DecorationSet.create(view.state.doc, decorations),
    pageCount,
  }
}

// ── ProseMirror plugin ────────────────────────────────────────────────────

export const PaginationExtension = Extension.create({
  name: 'pagination',

  addOptions() {
    return { onPageCountChange: null }
  },

  addProseMirrorPlugins() {
    const extension = this

    return [
      new Plugin({
        key: pluginKey,

        state: {
          init()       { return DecorationSet.empty },
          apply(tr, value) {
            const meta = tr.getMeta(pluginKey)
            if (meta !== undefined) return meta
            // Keep decorations in sync with document edits
            return value.map(tr.mapping, tr.doc)
          },
        },

        props: {
          decorations(state) {
            return pluginKey.getState(state)
          },
        },

        view(editorView) {
          let scheduled = null

          /**
           * Perform one measurement + decoration dispatch.
           * Safe to call repeatedly — RAF batching prevents double work.
           * Does NOT loop: the dispatched transaction changes only meta,
           * not the doc, so the `update` guard below won't re-schedule.
           */
          const doRecalculate = () => {
            scheduled = null
            if (!editorView.dom) return

            const { decorationSet, pageCount } = recalculateDecorations(editorView)

            editorView.dispatch(
              editorView.state.tr.setMeta(pluginKey, decorationSet)
            )

            if (typeof extension.options.onPageCountChange === 'function') {
              extension.options.onPageCountChange(pageCount)
            }
          }

          const scheduleRecalculate = () => {
            if (scheduled !== null) cancelAnimationFrame(scheduled)
            scheduled = requestAnimationFrame(doRecalculate)
          }

          // First calculation after the editor has painted
          scheduleRecalculate()

          return {
            update(view, prevState) {
              // Only re-measure when the document itself changed.
              // Meta-only transactions (our own dispatch) do NOT change doc,
              // so this guard prevents infinite loops.
              if (view.state.doc !== prevState.doc) {
                scheduleRecalculate()
              }
            },
            destroy() {
              if (scheduled !== null) cancelAnimationFrame(scheduled)
            },
          }
        },
      }),
    ]
  },
})
