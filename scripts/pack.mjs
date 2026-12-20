import { build } from 'esbuild'
import { build as bundle } from 'vite'
import { readFileSync as read, writeFileSync as write, mkdirSync, readdirSync } from 'node:fs'
import { zipSync } from 'fflate'
import sharp from 'sharp'

mkdirSync('release', { recursive: true })
for (const name of ['worker', 'capture', 'launcher']) {
  await build({
    entryPoints: ['src/' + name + '.ts'],
    platform: 'browser',
    bundle: true,
    format: name === 'worker' ? 'esm' : 'iife',
    outfile: 'dist/' + name + '.js',
    target: 'chrome120',
    minify: false,
  })
}
for (const size of [16, 32, 48, 128]) {
  const icon = sharp('src/logo.svg', { density: 480 })
  if (size === 128) {
    // Normalize the opaque artwork before adding transparent store padding.
    const art = await icon.trim({ threshold: 1 }).png().toBuffer()
    const fit = await sharp(art)
      .resize(96, 96, { fit: 'contain', background: '#00000000' })
      .png()
      .toBuffer()
    await sharp(fit)
      .extend({ top: 16, bottom: 16, left: 16, right: 16, background: '#00000000' })
      .png()
      .toFile('dist/icon128.png')
  } else
    await icon
      .resize(size, size)
      .png()
      .toFile('dist/icon' + size + '.png')
}
const notices = ['react', 'react-dom', 'scheduler', 'lucide-react', '@fontsource-variable/inter']
  .map((name) => name + '\n' + read('node_modules/' + name + '/LICENSE', 'utf8'))
  .join('\n\n')
write('dist/NOTICES.txt', notices)
const name = 'LKNZMZD-Copyflow'
// Build the demo in a separate directory. Example clips never enter the store ZIP.
await bundle({ mode: 'demo', build: { outDir: 'node_modules/.copyflow-preview', emptyOutDir: true } })
const demo = 'node_modules/.copyflow-preview/'
const preview = read(demo + 'index.html', 'utf8')
  .replace(
    '<link rel="icon" href="./icon32.png" />',
    () =>
      '<link rel="icon" href="data:image/png;base64,' +
      read('dist/icon32.png').toString('base64') +
      '" />'
  )
  .replace(
    /<script [^>]+src="\.\/([^"]+)"><\/script>/,
    (_, path) =>
      '<script type="module">' +
      read(demo + path, 'utf8').replace(/<\/script/gi, '<\\/script') +
      '</script>'
  )
  .replace(
    /<link rel="stylesheet" [^>]+href="\.\/([^"]+)">/,
    (_, path) => '<style>' + read(demo + path, 'utf8') + '</style>'
  )
  .replace('</html>', () => '<!-- ' + notices.replaceAll('--', '- -') + ' -->\n</html>')
if (preview.includes('src="./') || preview.includes('href="./')) throw Error('External preview assets')
write('release/' + name + '-Preview.html', preview)
const output = {}
for (const file of readdirSync('dist', { recursive: true, withFileTypes: true })) {
  if (!file.isFile()) continue
  const path = (file.parentPath + '/' + file.name).replaceAll('\\', '/')
  output[path.substring(5)] = read(path)
}
if (!output['manifest.json'] || !output['worker.js'] || !output['capture.js'])
  throw Error('Missing extension file')
write(
  'release/' + name + '-Chrome.zip',
  zipSync(Object.fromEntries(Object.entries(output).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))), {
    level: 9,
    mtime: new Date(2000, 0, 1),
  })
)
console.log('Packaged the unpackable Chrome build and offline preview in release/.')
