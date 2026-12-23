import { readFileSync as read, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import * as icons from 'lucide-react'
import { unzipSync, zipSync } from 'fflate'
import assert from 'node:assert/strict'
import { webOrigin, localDestination } from '../src/website.ts'

const src = (path) => read('website/src/' + path, 'utf8')
const version = JSON.parse(read('package.json', 'utf8')).version
const filename = 'LKNZMZD-Copyflow-' + version + '-Chrome.zip'
const zip = read('release/LKNZMZD-Copyflow-Chrome.zip')
const pkg = unzipSync(zip)
const digest = createHash('sha256').update(zip).digest('hex')
const manifest = JSON.parse(Buffer.from(pkg['manifest.json']).toString())
assert.equal(manifest.version, version)
assert(pkg['launcher.js'] && Buffer.from(pkg['launcher.js']).toString().includes(webOrigin))
assert(Buffer.from(pkg['privacy.html']).equals(read('public/privacy.html')))
if (process.argv.includes('--verify-snapshot'))
  assert(
    zip.equals(read('packages/' + filename)),
    'Published package differs from the built Chrome ZIP'
  )

const icon = (name) =>
  renderToStaticMarkup(createElement(icons[name], { 'aria-hidden': true, strokeWidth: 1.9 }))
const escape = (s) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const sample = (kind, symbol, title, text, pinned = false, template = false) =>
  '<div class="sampleRow" data-kind="' +
  (template ? 'template" hidden' : 'all"') +
  '>' +
  '<span class="symbol ' +
  kind +
  '">' +
  icon(symbol) +
  '</span><span class="snippet"><b>' +
  escape(title) +
  '</b><span>' +
  escape(text) +
  '</span></span>' +
  '<button class="pin" aria-label="Pin ' +
  escape(title) +
  '" aria-pressed="' +
  pinned +
  '">' +
  icon('Pin') +
  '</button>' +
  '<button class="copy" aria-label="Copy ' +
  escape(title) +
  '" data-copy="' +
  escape(text) +
  '">' +
  icon('Copy') +
  '</button></div>'
const samples = [
  sample(
    'text',
    'Type',
    'Meeting follow-up',
    'Thanks for your time today. Here are the next steps.',
    true
  ),
  sample('link', 'Link2', 'Design library', 'https://design.example.com/components'),
  sample('code', 'CodeXml', 'Start local server', 'npm run dev -- --port 3000', true),
  sample('color', 'Circle', 'Brand orange', '#FF6036'),
  sample(
    'text',
    'LayoutTemplate',
    'Welcome message',
    'Hello {{name}}, welcome to {{team}}!',
    false,
    true
  ),
  sample(
    'text',
    'LayoutTemplate',
    'Order update',
    'Your order {{number}} is ready for pickup.',
    false,
    true
  ),
].join('')
const wave =
  '<svg viewBox="0 0 1000 680" preserveAspectRatio="none" fill="none" aria-hidden="true"><defs><linearGradient id="t"><stop stop-color="#ffab70" stop-opacity="0"/><stop offset=".52" stop-color="#ff9d59" stop-opacity=".48"/><stop offset="1" stop-color="#ff7936" stop-opacity=".52"/></linearGradient></defs><g stroke="url(#t)" stroke-width="1">' +
  Array.from(
    { length: 36 },
    (_, i) =>
      '<path d="M-20 ' +
      (540 + i * 3) +
      ' C280 ' +
      (790 - i * 5) +
      ' 270 ' +
      (170 + i * 5) +
      ' 545 ' +
      (258 + i * 6) +
      ' S930 ' +
      (395 - i * 9) +
      ' 1050 ' +
      (71 + i * 5) +
      '"/>'
  ).join('') +
  '</g></svg>'
const vars = {
  repo: 'https://github.com/lknzmzd/LKNZMZD-COPYFLOW',
  version,
  filename,
  digest,
  download: '/downloads/' + filename,
  origin: webOrigin,
  host: new URL(webOrigin).hostname,
  wave,
  samples,
}
const render = (text, extra = {}) =>
  text.replace(/\[\[(\w+)\]\]/g, (_, name) => extra[name] ?? vars[name] ?? icon(name))
const files = {}
const add = (path, content) => {
  files[path] = Buffer.from(content)
}
const page = (path, title, description, body) => {
  const html = render(src('layout.html'), { main: render(body), title, description })
  assert(!html.includes('[['))
  for (const [, action] of html.matchAll(/data-copyflow-open="(\w+)"/g)) assert(localDestination(action))
  add(path, html)
}
page(
  'index.html',
  'Copyflow by LKNZMZD · Clipboard manager for Chrome',
  'Save, find and combine text in a local Chrome clipboard library. Try sample clips and download Copyflow.',
  src('home.html')
)
page(
  'guide/index.html',
  'User guide · Copyflow',
  'Install Copyflow, connect website buttons, save selections, use templates and export encrypted backups.',
  src('guide.html')
)
const policy = read('public/privacy.html', 'utf8')
  .split('<main>')[1]
  .split('</main>')[0]
  .replace(/<header>[\s\S]*?<h1>/, '<h1>')
  .replace('</header>', '')
page(
  'privacy/index.html',
  'Privacy and permissions · Copyflow',
  'How Copyflow stores clips and how optional website features work.',
  '<div class="wrap reading standalone"><article>' + policy + '</article></div>'
)
page(
  '404.html',
  'Page not found · Copyflow',
  'Return to Copyflow.',
  '<div class="wrap reading standalone"><h1>Page not found</h1><p>This address does not match a Copyflow page.</p><a class="button dark" href="/">Back to Copyflow</a></div>'
)
add('_headers', src('_headers'))
add('assets/site.css', src('site.css'))
add('assets/site.js', render(src('site.js')))
add('assets/logo.svg', read('src/logo.svg'))
add(
  'assets/inter.woff2',
  read('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')
)
add('assets/combine.png', read('docs/combine.png'))
add('assets/NOTICES.txt', pkg['NOTICES.txt'])
add('downloads/' + filename, zip)
add('robots.txt', 'User-agent: *\nAllow: /\nSitemap: ' + webOrigin + '/sitemap.xml\n')
add(
  'sitemap.xml',
  '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    ['/', '/guide/', '/privacy/']
      .map((path) => '<url><loc>' + webOrigin + path + '</loc></url>')
      .join('') +
    '</urlset>'
)
for (const [file, data] of Object.entries(files)) {
  if (!file.endsWith('.html')) continue
  for (const [, href] of data.toString().matchAll(/(?:src|href)="([^"]+)"/g)) {
    const url = new URL(href, webOrigin + '/' + file)
    if (url.origin !== webOrigin) {
      assert(url.origin === 'https://github.com')
      continue
    }
    const path = url.pathname.slice(1) + (url.pathname.endsWith('/') ? 'index.html' : '')
    assert(files[path], 'Broken link ' + href)
    if (url.hash)
      assert(files[path].toString().includes('id="' + url.hash.slice(1) + '"'), 'Missing anchor ' + href)
  }
}
rmSync('website/dist', { recursive: true, force: true })
for (const [path, bytes] of Object.entries(files)) {
  mkdirSync(dirname('website/dist/' + path), { recursive: true })
  writeFileSync('website/dist/' + path, bytes)
}
mkdirSync('release', { recursive: true })
const archive = 'release/LKNZMZD-Copyflow-' + version + '-Cloudflare.zip'
writeFileSync(archive, zipSync(files, { level: 9, mtime: new Date(2000, 0, 1) }))
const archived = unzipSync(read(archive))
assert.deepEqual(Object.keys(archived).sort(), Object.keys(files).sort())
for (const [path, bytes] of Object.entries(files)) {
  assert(Buffer.from(archived[path]).equals(bytes), 'Archive mismatch: ' + path)
  assert(read('website/dist/' + path).equals(bytes), 'Site output mismatch: ' + path)
}
assert.equal(createHash('sha256').update(archived['downloads/' + filename]).digest('hex'), digest)
if (process.argv.includes('--verify-snapshot'))
  assert(read(archive).equals(read(archive.replace('release/', 'packages/'))), 'Cloudflare ZIP is stale')
console.log(archive, Object.keys(files).length, 'files verified. Chrome SHA-256', digest)
