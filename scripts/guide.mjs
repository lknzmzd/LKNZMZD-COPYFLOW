import { readFileSync as read, writeFileSync as write, copyFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const manifest = JSON.parse(read('dist/manifest.json', 'utf8'))
const sha = createHash('sha256').update(read('release/LKNZMZD-Copyflow-Chrome.zip')).digest('hex')
const fields = JSON.parse(read('store/fields.json', 'utf8'))
const description = read('store/description.txt', 'utf8').trim()
const clean = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const block = ([title, value]) =>
  '<section><div class="heading"><h3>' +
  clean(title) +
  '</h3><button>Copy</button></div><pre>' +
  clean(value) +
  '</pre></section>'
const img = ([path, label]) =>
  '<figure><a href="' +
  path +
  '.png"><img alt="' +
  label +
  '" src="' +
  path +
  '.png"></a><figcaption>' +
  label +
  '</figcaption></figure>'
const screens = [
  ['screenshots/01-library', '01 · Local clip library'],
  ['screenshots/02-pinned', '02 · Pinned clips in grid view'],
  ['screenshots/03-search-format', '03 · Search and format JSON'],
  ['screenshots/04-template', '04 · Fill a reusable template'],
  ['screenshots/05-combine', '05 · Combine several clips into one message'],
]
const promos = [
  ['promo-440x280', 'Small tile · 440 × 280'],
  ['marquee-1400x560', 'Marquee · 1400 × 560'],
]
const vars = {
  version: manifest.version,
  sha,
  listing: [
    ['Name', manifest.name],
    ['Short description', manifest.description],
    ['Detailed description', description],
  ]
    .map(block)
    .join(''),
  fields: fields.slice(0, -1).map(block).join(''),
  review: block(fields.at(-1)),
  screens: screens.map(img).join(''),
  promos: promos.map(img).join(''),
}
const out = 'release/listing/'
write(
  out + 'START-HERE.html',
  read('store/guide.html', 'utf8').replace(/\{\{(\w+)\}\}/g, (_, name) => vars[name])
)
write(
  out + 'dashboard-text.txt',
  [[manifest.name, manifest.description], ['Detailed description', description], ...fields]
    .map(([key, value]) => key + '\n\n' + value)
    .join('\n\n--------------------\n\n')
)
for (const file of ['CHANGELOG.md', 'VERIFY.md', 'TEST-REPORT.md']) copyFileSync(file, out + file)
