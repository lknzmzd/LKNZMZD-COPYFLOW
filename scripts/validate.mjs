import { readFileSync as read } from 'node:fs'
import { unzipSync } from 'fflate'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import sharp from 'sharp'

const zip = read('release/LKNZMZD-Copyflow-Chrome.zip')
const files = unzipSync(zip)
const string = (path) => Buffer.from(files[path]).toString('utf8')
const manifest = JSON.parse(string('manifest.json'))
assert.equal(manifest.manifest_version, 3)
assert.equal(manifest.version, JSON.parse(read('package.json', 'utf8')).version)
assert(manifest.description.length <= 132)
assert(manifest.name.length <= 75)
assert(!manifest.host_permissions && !manifest.content_scripts)
assert.deepEqual(manifest.permissions, ['contextMenus', 'activeTab', 'scripting'])
assert.deepEqual(manifest.optional_host_permissions, ['https://*/*', 'http://*/*'])
assert.equal(manifest.incognito, 'not_allowed')
assert.match(manifest.content_security_policy.extension_pages, /connect-src 'none'/)
for (const name of Object.keys(files)) {
  assert(
    /^(?:assets\/index-[\w-]+\.(?:js|css)|manifest\.json|NOTICES\.txt|icon(?:16|32|48|128)\.png|(?:index|privacy)\.html|(?:worker|capture|launcher)\.js)$/.test(
      name
    ),
    name
  )
  assert(Buffer.from(files[name]).equals(read('dist/' + name)))
  if (name.endsWith('.js')) {
    assert(
      !/\beval\s*\(|\bnew Function\(|Project kickoff notes|design@example\.com/.test(string(name)),
      name
    )
  }
}
for (const name of [
  manifest.action.default_popup,
  manifest.background.service_worker,
  manifest.options_page,
  'privacy.html',
  'capture.js',
  'launcher.js',
]) {
  assert(files[name.split('?')[0]], name)
}
for (const [, link] of string('index.html').matchAll(/(?:href|src)="([^"]+)"/g))
  assert(files[link.replace(/^\.\//, '')], link)
for (const [size, file] of Object.entries(manifest.icons)) {
  const info = await sharp(files[file]).metadata()
  assert.equal(info.width, Number(size))
  assert.equal(info.height, Number(size))
  assert(info.hasAlpha)
}
const pixels = await sharp(files['icon128.png']).ensureAlpha().raw().toBuffer()
for (let y = 0; y < 128; y++)
  for (let x = 0; x < 128; x++) {
    if (x < 16 || y < 16 || x > 111 || y > 111) assert.equal(pixels[(128 * y + x) * 4 + 3], 0)
  }
if (process.argv.includes('--listing')) {
  for (const [name, w, h] of [
    ['promo-440x280', 440, 280],
    ['marquee-1400x560', 1400, 560],
    ...['01-library', '02-pinned', '03-search-format', '04-template', '05-combine'].map((n) => [
      'screenshots/' + n,
      1280,
      800,
    ]),
  ]) {
    const info = await sharp('release/listing/' + name + '.png').metadata()
    assert.equal(info.format, 'png')
    assert.equal(info.width, w)
    assert.equal(info.height, h)
    assert.equal(info.hasAlpha, false)
  }
  assert(read('release/listing/privacy.html').equals(Buffer.from(files['privacy.html'])))
  assert(read('release/listing/icon-128.png').equals(Buffer.from(files['icon128.png'])))
  console.log('Listing artwork and policy match the release.')
}
console.log(
  'Validated ' +
    Object.keys(files).length +
    ' packaged files for ' +
    manifest.name +
    ' ' +
    manifest.version
)
console.log('SHA-256 ' + createHash('sha256').update(zip).digest('hex'))
