import { readFileSync } from 'node:fs'
import { unzipSync } from 'fflate'
import type { BrowserContext } from '@playwright/test'
import { webOrigin } from '../src/website'
export const version = JSON.parse(readFileSync('package.json', 'utf8')).version
export const filename = 'LKNZMZD-Copyflow-' + version + '-Chrome.zip'

// Intercept the exact production URL. No DNS, deployed website or external
// service is required. Serve the bytes that ship in the Cloudflare ZIP.
export async function website(context: BrowserContext) {
  const zip = unzipSync(readFileSync('release/LKNZMZD-Copyflow-' + version + '-Cloudflare.zip'))
  const rules = Buffer.from(zip['_headers']).toString('utf8').trim().split('\n\n')
  const types: Record<string, string> = {
    html: 'text/html; charset=utf-8',
    js: 'application/javascript',
    css: 'text/css',
    svg: 'image/svg+xml',
    woff2: 'font/woff2',
    png: 'image/png',
    zip: 'application/zip',
  }
  const outside: string[] = []
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (!['http:', 'https:'].includes(url.protocol)) return route.continue()
    if (url.origin !== webOrigin) {
      outside.push(url.href)
      return route.abort()
    }
    const path = url.pathname.slice(1) + (url.pathname.endsWith('/') ? 'index.html' : '')
    const headers: Record<string, string> = {}
    for (const entry of rules) {
      const [prefix, ...lines] = entry.split('\n')
      if (url.pathname.startsWith(prefix.slice(0, -1)))
        for (const line of lines) {
          const index = line.indexOf(':')
          headers[line.slice(0, index).trim()] = line.slice(index + 1).trim()
        }
    }
    const ok = Object.hasOwn(zip, path)
    return route.fulfill({
      status: ok ? 200 : 404,
      headers,
      contentType: ok ? types[path.split('.').pop()!] : 'text/html',
      body: Buffer.from(zip[ok ? path : '404.html']),
    })
  })
  return outside
}
