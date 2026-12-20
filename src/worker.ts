import { upsert, maxLength } from './model'
import { update } from './storage'
import { allowedSite, registrations, launchFromWebsite } from './sites'
const menu = 'save-selection'
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() =>
    chrome.contextMenus.create({
      id: menu,
      title: 'Save selection to Copyflow',
      contexts: ['selection'],
      documentUrlPatterns: ['https://*/*', 'http://*/*'],
    })
  )
})
chrome.commands.onCommand.addListener((command) => {
  if (command === 'open-library') void chrome.tabs.create({ url: chrome.runtime.getURL('index.html') })
})
async function badge(tabId: number | undefined, text: string) {
  if (tabId === undefined) return
  await chrome.action.setBadgeBackgroundColor({ tabId, color: text === '!' ? '#cc3523' : '#16765a' })
  await chrome.action.setBadgeText({ tabId, text })
  setTimeout(() => chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {}), 1700)
}
async function save(text: string, url: string, captured: boolean, tabId?: number) {
  try {
    await update((s) =>
      upsert(s, { title: '', text, source: new URL(url).hostname, template: false, captured })
    )
    await badge(tabId, '✓').catch(() => {})
    return true
  } catch {
    await badge(tabId, '!').catch(() => {})
    return false
  }
}
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === menu && info.selectionText && info.pageUrl && !tab?.incognito)
    void save(info.selectionText, info.pageUrl, false, tab?.id)
})
chrome.runtime.onMessage.addListener((msg, sender, answer) => {
  if (
    sender.id !== chrome.runtime.id ||
    !sender.tab ||
    sender.tab.incognito ||
    sender.frameId !== 0 ||
    !sender.url
  )
    return
  const url = sender.url
  if (msg?.type === 'website-open') {
    if (Object.keys(msg).length !== 2 || !Object.hasOwn(msg, 'action')) return
    launchFromWebsite(url, msg.action).then(answer, () => answer(false))
    return true
  }
  if (msg?.type === 'capture-allowed') {
    allowedSite(url).then(answer, () => answer(false))
    return true
  }
  if (
    msg?.type !== 'copied-selection' ||
    typeof msg.text !== 'string' ||
    !msg.text.trim() ||
    msg.text.length > maxLength
  )
    return
  // Check again because an already loaded document can outlive a permission.
  allowedSite(url)
    .then((allowed) => allowed && save(msg.text, url, true, sender.tab?.id))
    .then(answer, () => answer(false))
  return true
})
chrome.permissions.onRemoved.addListener(() => {
  void registrations().then(async (scripts) => {
    for (const script of scripts)
      if (script.matches && !(await chrome.permissions.contains({ origins: script.matches }))) {
        await chrome.scripting.unregisterContentScripts({ ids: [script.id] }).catch(() => {})
      }
  })
})
