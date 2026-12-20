import { siteFor } from './model'
export async function activeSite() {
  const [tab] = await chrome.tabs.query({ currentWindow: true, active: true })
  return tab?.url ? siteFor(tab.url).slice(0, -2) : ''
}
export const registrations = () => chrome.scripting.getRegisteredContentScripts()
export async function addSite(value: string) {
  const origin = siteFor(value.trim())
  if (!origin) throw new Error('Enter one HTTP or HTTPS website.')
  const allowed = await chrome.permissions.request({ origins: [origin] })
  if (!allowed) throw new Error('Access declined. Capture is off for this site.')
  const scripts = await registrations()
  if (!scripts.some((s) => s.matches?.includes(origin))) {
    await chrome.scripting.registerContentScripts([
      {
        id: 'copyflow-' + crypto.randomUUID(),
        matches: [origin],
        js: ['capture.js'],
        runAt: 'document_idle',
        allFrames: false,
      },
    ])
  }
}
export async function removeSite(script: chrome.scripting.RegisteredContentScript) {
  await chrome.scripting.unregisterContentScripts({ ids: [script.id] })
  if (script.matches) await chrome.permissions.remove({ origins: script.matches })
}
export async function allowedSite(url: string) {
  const pattern = siteFor(url)
  if (!pattern) return false
  const allowed = await chrome.permissions.contains({ origins: [pattern] })
  return allowed && (await registrations()).some((s) => s.matches?.includes(pattern))
}
