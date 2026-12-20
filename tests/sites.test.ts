import { afterEach, expect, it, vi } from 'vitest'
import { activeSite, addSite, allowedSite, removeSite } from '../src/sites'
afterEach(() => vi.unstubAllGlobals())
function fixture(grant = true) {
  const registry: chrome.scripting.RegisteredContentScript[] = []
  const api = {
    tabs: { query: async () => [{ url: 'https://demo.example/private?query=hello' }] },
    permissions: {
      request: vi.fn(async () => grant),
      contains: vi.fn(async () => grant),
      remove: vi.fn(),
    },
    scripting: {
      getRegisteredContentScripts: async () => registry,
      registerContentScripts: vi.fn(async (scripts: chrome.scripting.RegisteredContentScript[]) =>
        registry.push(...scripts)
      ),
      unregisterContentScripts: vi.fn(async ({ ids }: { ids: string[] }) => {
        for (const id of ids) {
          const i = registry.findIndex((s) => s.id === id)
          if (i >= 0) registry.splice(i, 1)
        }
      }),
    },
  }
  vi.stubGlobal('chrome', api)
  return { api, registry }
}
it('scopes the request, avoids duplicate registration and can fully opt out', async () => {
  const { api, registry } = fixture()
  expect(await activeSite()).toBe('https://demo.example')
  await addSite('demo.example/a?page=2')
  await addSite('demo.example')
  expect(api.permissions.request).toHaveBeenCalledWith({ origins: ['https://demo.example/*'] })
  expect(registry).toHaveLength(1)
  expect(registry[0]).toMatchObject({
    allFrames: false,
    matches: ['https://demo.example/*'],
    js: ['capture.js'],
  })
  expect(await allowedSite('https://demo.example/welcome')).toBe(true)
  expect(await allowedSite('http://demo.example')).toBe(false)
  expect(await allowedSite('https://sub.demo.example')).toBe(false)
  await removeSite(registry[0])
  expect(await allowedSite('https://demo.example')).toBe(false)
  expect(api.permissions.remove).toHaveBeenCalledWith({ origins: ['https://demo.example/*'] })
})
it('does not inject if permission is declined', async () => {
  const { registry } = fixture(false)
  await expect(addSite('demo.example')).rejects.toThrow('Access declined')
  expect(registry).toHaveLength(0)
})
it('does not ask for a wildcard', async () => {
  const { api } = fixture()
  await expect(addSite('https://*.example')).rejects.toThrow()
  expect(api.permissions.request).not.toHaveBeenCalled()
})
import { launchFromWebsite, setWebsite, websiteEnabled, captureSites } from '../src/sites'
import { webOrigin, webPattern, isWebsite, localDestination } from '../src/website'

it('separates website navigation from approved copy capture in both directions', async () => {
  const { api, registry } = fixture()
  await setWebsite(true)
  expect(api.permissions.request).toHaveBeenCalledWith({ origins: [webPattern] })
  expect(await websiteEnabled()).toBe(true)
  expect(await allowedSite(webOrigin)).toBe(false)
  expect(await captureSites()).toEqual([])
  await addSite(webOrigin)
  expect(registry).toHaveLength(2)
  expect(await allowedSite(webOrigin)).toBe(true)
  await removeSite((await captureSites())[0])
  expect(api.permissions.remove).not.toHaveBeenCalled()
  expect(await websiteEnabled()).toBe(true)
  await setWebsite(false)
  expect(await websiteEnabled()).toBe(false)
  expect(api.permissions.remove).toHaveBeenCalledWith({ origins: [webPattern] })
})
it('refuses denied website permission', async () => {
  const { registry } = fixture(false)
  await expect(setWebsite(true)).rejects.toThrow('Access declined')
  expect(registry).toHaveLength(0)
})
it('only opens fixed local routes when website access is still enabled', async () => {
  const { api } = fixture()
  const create = vi.fn()
  Object.assign(api.tabs, { create })
  Object.assign(chrome, { runtime: { getURL: (path: string) => 'chrome-extension://fixture/' + path } })
  expect(await launchFromWebsite(webOrigin, 'new')).toBe(false)
  await setWebsite(true)
  for (const [action, path] of [
    ['library', 'index.html'],
    ['templates', 'index.html?templates'],
    ['new', 'index.html?new'],
    ['settings', 'index.html?settings'],
  ]) {
    expect(await launchFromWebsite(webOrigin + '/guide/', action)).toBe(true)
    expect(create).toHaveBeenLastCalledWith({ url: 'chrome-extension://fixture/' + path })
  }
  for (const invalid of [
    'constructor',
    '__proto__',
    'https://other.invalid/',
    null,
    {},
    'library?clip=test',
    'delete',
    'export',
  ]) {
    expect(localDestination(invalid)).toBeUndefined()
    expect(await launchFromWebsite(webOrigin, invalid)).toBe(false)
  }
  api.permissions.contains.mockResolvedValue(false)
  expect(await launchFromWebsite(webOrigin, 'library')).toBe(false)
  expect(create).toHaveBeenCalledTimes(4)
})
it.each([
  'http://copyflow.lknzmzd.com',
  'https://copyflow.lknzmzd.com.evil.example',
  'https://copyflow.lknzmzd.com:8443',
  'https://copyflow.lknzmzd.com/admin/',
  'https://preview.pages.dev',
  'bad url',
])('rejects website actions from %s', (url) => {
  expect(isWebsite(url)).toBe(false)
})
