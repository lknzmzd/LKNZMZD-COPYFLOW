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
      unregisterContentScripts: vi.fn(async () => registry.pop()),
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
