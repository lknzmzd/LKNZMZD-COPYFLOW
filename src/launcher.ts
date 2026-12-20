import { isWebsite, localDestination } from './website'

// Installed only after the user enables Website buttons. Accept real clicks
// on known buttons, never commands from window.postMessage or URL parameters.
if (window.top === window && isWebsite(location.href)) {
  document.addEventListener(
    'click',
    async (event) => {
      if (
        !event.isTrusted ||
        !document.hasFocus() ||
        !navigator.userActivation.isActive ||
        !(event.target instanceof Element) ||
        !isWebsite(location.href)
      )
        return
      const button = event.target.closest<HTMLButtonElement>('button[data-copyflow-open]')
      const action = button?.dataset.copyflowOpen
      if (!button || button.disabled || !localDestination(action)) return
      event.preventDefault()
      try {
        if (chrome.runtime?.id && (await chrome.runtime.sendMessage({ type: 'website-open', action })))
          return
      } catch {
        /* The extension was disabled, reloaded or disconnected. */
      }
      document.dispatchEvent(new Event('copyflow-unavailable'))
    },
    true
  )
}
