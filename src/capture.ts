// Runs in an isolated world, only on top-level pages on approved sites.
// Never inspect the system clipboard or read editable fields.
import { maxLength } from './model'
const controls =
  'input,textarea,select,[contenteditable],[role="textbox"],[role="searchbox"],[role="combobox"]'
function editable(node: Node | null) {
  const el = node instanceof Element ? node : node?.parentElement
  return !!(el?.closest(controls) || (el instanceof HTMLElement && el.isContentEditable))
}
function overlapsControls(sel: Selection) {
  for (let i = 0; i < sel.rangeCount; i++) {
    const range = sel.getRangeAt(i)
    const root = range.commonAncestorContainer
    if (root instanceof Element || root instanceof Document || root instanceof DocumentFragment) {
      for (const field of root.querySelectorAll(controls)) if (range.intersectsNode(field)) return true
    }
  }
  return false
}
document.addEventListener('copy', async (event) => {
  if (
    !event.isTrusted ||
    event.defaultPrevented ||
    !document.hasFocus() ||
    editable(document.activeElement) ||
    event.composedPath().some((el) => el instanceof Node && editable(el))
  )
    return
  const sel = window.getSelection()
  if (
    !sel ||
    sel.isCollapsed ||
    editable(sel.anchorNode) ||
    editable(sel.focusNode) ||
    overlapsControls(sel)
  )
    return
  const text = sel.toString()
  if (!text.trim() || text.length > maxLength) return
  try {
    // A listener can remain on a page after opt-out. Reconfirm the grant
    // without attaching the selection, then recheck in the worker at save time.
    if (!chrome.runtime?.id || !(await chrome.runtime.sendMessage({ type: 'capture-allowed' }))) return
    if (!event.defaultPrevented) await chrome.runtime.sendMessage({ type: 'copied-selection', text })
  } catch {
    /* The extension may have been reloaded or disabled. */
  }
})
