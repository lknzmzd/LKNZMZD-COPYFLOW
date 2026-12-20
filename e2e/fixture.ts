import { type BrowserContext, type Page, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { unzipSync } from 'fflate'
import type { Library } from '../src/model'

const base = 'https://copyflow.example/'
export const home = base + 'index.html'
export const dbName = 'copyflow-v1'
// Exercise exact ZIP bytes and the extension CSP. Browser APIs for native UI
// are doubles here. extension.spec.ts separately loads an unpacked build.
export async function mount(context: BrowserContext) {
  const files = unzipSync(readFileSync('release/LKNZMZD-Copyflow-Chrome.zip'))
  const manifest = JSON.parse(Buffer.from(files['manifest.json']).toString('utf8'))
  const unexpected: string[] = []
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url()),
      file = url.pathname.slice(1)
    if (url.origin + '/' !== base || !Object.hasOwn(files, file)) {
      unexpected.push(url.href)
      return route.abort()
    }
    const type: Record<string, string> = {
      html: 'text/html; charset=utf-8',
      js: 'application/javascript',
      css: 'text/css',
      png: 'image/png',
    }
    return route.fulfill({
      body: Buffer.from(files[file]),
      contentType: type[file.split('.').pop()!] || 'text/plain',
      headers: { 'Content-Security-Policy': manifest.content_security_policy.extension_pages },
    })
  })
  await context.addInitScript(() => {
    let registered: chrome.scripting.RegisteredContentScript[] = []
    const grants = new Set<string>()
    Object.assign(window.chrome ?? (window.chrome = {} as typeof chrome), {
      runtime: { getURL: (path: string) => new URL(path, location.href).href },
      tabs: {
        query: async () => [{ url: 'https://demo.example/private?x=5' }],
        create: ({ url }: { url: string }) => window.open(url),
      },
      permissions: {
        contains: async ({ origins }: { origins: string[] }) => grants.has(origins[0]),
        request: async ({ origins }: { origins: string[] }) => {
          grants.add(origins[0])
          return true
        },
        remove: async ({ origins }: { origins: string[] }) => grants.delete(origins[0]),
      },
      scripting: {
        getRegisteredContentScripts: async () => registered,
        registerContentScripts: async (s: chrome.scripting.RegisteredContentScript[]) => {
          registered.push(...s)
        },
        unregisterContentScripts: async ({ ids }: { ids: string[] }) => {
          registered = registered.filter((r) => !ids.includes(r.id))
        },
      },
    })
  })
  return unexpected
}
export async function seedLegacy(p: Page, state: Library) {
  await p.goto(base + 'privacy.html')
  await p.evaluate(
    ({ name, data }) =>
      new Promise<void>((ok, fail) => {
        const open = indexedDB.open(name, 1)
        open.onupgradeneeded = () => open.result.createObjectStore('library')
        open.onerror = () => fail(open.error)
        open.onsuccess = () => {
          const db = open.result,
            tx = db.transaction('library', 'readwrite')
          tx.objectStore('library').put(data, 'state')
          tx.oncomplete = () => {
            db.close()
            ok()
          }
          tx.onabort = () => fail(tx.error)
        }
      }),
    { name: dbName, data: state }
  )
  await p.goto(home)
  await expect(p.locator('article').first()).toBeVisible()
}
export async function inspect(p: Page, dropKey = false) {
  return p.evaluate(
    ({ name, drop }) =>
      new Promise<{ encrypted: boolean; extractable?: boolean; algorithm?: string }>((ok, fail) => {
        const open = indexedDB.open(name)
        open.onerror = () => fail(open.error)
        open.onsuccess = () => {
          const db = open.result,
            tx = db.transaction('library', drop ? 'readwrite' : 'readonly')
          const store = tx.objectStore('library')
          const s = store.get('state'),
            k = store.get('local-key')
          if (drop) store.delete('local-key')
          tx.oncomplete = () => {
            const record = s.result,
              key = k.result
            db.close()
            ok({
              encrypted:
                !!record &&
                record.schema === 2 &&
                !('clips' in record) &&
                record.ciphertext instanceof ArrayBuffer &&
                record.iv.length === 12,
              extractable: key?.extractable,
              algorithm: key?.algorithm.name,
            })
          }
          tx.onabort = () => fail(tx.error)
        }
      }),
    { name: dbName, drop: dropKey }
  )
}
