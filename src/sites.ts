import { siteFor } from './model'
import { isWebsite, localDestination, webPattern, webScript } from './website'

export async function activeSite() {
  const [tab] = await chrome.tabs.query({ currentWindow: true, active: true })
  return tab?.url ? siteFor(tab.url).slice(0, -2) : ''
}
export const registrations = () => chrome.scripting.getRegisteredContentScripts()
export const captureSites = async () =>
  (await registrations()).filter((s) => s.js?.includes('capture.js'))
const grant = (origin: string) => chrome.permissions.contains({ origins: [origin] })

async function releaseUnused(origin: string) {
  if (!(await registrations()).some((s) => s.matches?.includes(origin)))
    await chrome.permissions.remove({ origins: [origin] })
}
async function register(origin: string, website: boolean) {
  const allowed = await chrome.permissions.request({ origins: [origin] })
  if (!allowed)
    throw new Error(
      website
        ? 'Access declined. Website buttons are off.'
        : 'Access declined. Capture is off for this site.'
    )
  const file = website ? 'launcher.js' : 'capture.js'
  try {
    if ((await registrations()).some((s) => s.matches?.includes(origin) && s.js?.includes(file))) return
    await chrome.scripting.registerContentScripts([
      {
        id: website ? webScript : 'copyflow-' + crypto.randomUUID(),
        matches: [origin],
        js: [file],
        runAt: 'document_idle',
        allFrames: false,
      },
    ])
  } catch (error) {
    await releaseUnused(origin).catch(() => {})
    throw error
  }
}
export async function addSite(value: string) {
  const origin = siteFor(value.trim())
  if (!origin) throw new Error('Enter one HTTP or HTTPS website.')
  await register(origin, false)
}
export async function removeSite(script: chrome.scripting.RegisteredContentScript) {
  await chrome.scripting.unregisterContentScripts({ ids: [script.id] })
  for (const origin of script.matches ?? []) await releaseUnused(origin)
}
export async function allowedSite(url: string) {
  const pattern = siteFor(url)
  if (!pattern) return false
  return (await grant(pattern)) && (await captureSites()).some((s) => s.matches?.includes(pattern))
}
export async function websiteEnabled() {
  return (
    (await registrations()).some(
      (s) => s.id === webScript && s.js?.includes('launcher.js') && s.matches?.includes(webPattern)
    ) && (await grant(webPattern))
  )
}
export async function setWebsite(enabled: boolean) {
  if (enabled) return register(webPattern, true)
  const script = (await registrations()).find((s) => s.id === webScript)
  if (script) await removeSite(script)
}
// Worker checks again because scripts on existing tabs can outlive an opt-out.
export async function launchFromWebsite(url: string, action: unknown) {
  const path = localDestination(action)
  if (!path || !isWebsite(url) || !(await websiteEnabled())) return false
  await chrome.tabs.create({ url: chrome.runtime.getURL(path) })
  return true
}
