import sharp from 'sharp'
import { readFileSync, mkdirSync, copyFileSync } from 'node:fs'

const target = 'release/listing'
mkdirSync(target, { recursive: true })
copyFileSync('dist/icon128.png', target + '/icon-128.png')
copyFileSync('dist/privacy.html', target + '/privacy.html')

// Reuse the exact extension logo and line motif in both store formats.
const mark = readFileSync('src/logo.svg', 'utf8')
  .replace(/^.*?<svg[^>]*>/s, '')
  .replace('</svg>', '')
for (const [w, h, file] of [
  [440, 280, 'promo-440x280'],
  [1400, 560, 'marquee-1400x560'],
]) {
  const wide = w === 1400
  const edge = wide ? 700 : 440
  const mid = edge / 2
  const spark = (x, y, n) =>
    '<path d="M0 -12 Q0 -1 11 0 Q0 0 0 12 Q0 1 -11 0 Q0 -1 0 -12" fill="#ffdeb4" transform="translate(' +
    x +
    ' ' +
    y +
    ') scale(' +
    n +
    ')"/>'
  const waves = Array.from({ length: 34 }, (_, i) => {
    const start = mid - 365,
      step = i / 33
    return (
      '<path d="M -80 ' +
      (92 + i * 3) +
      ' L ' +
      start +
      ' ' +
      (92 + i * 3) +
      ' C ' +
      (mid - 205) +
      ' ' +
      (34 + i * 2.35) +
      ' ' +
      (mid - 180) +
      ' ' +
      (73 + i * 6.2) +
      ' ' +
      (mid - 78) +
      ' ' +
      (168 + i * 1.65) +
      ' S ' +
      (mid + 152) +
      ' ' +
      (-12 + i * 4.85) +
      ' ' +
      (mid + 234) +
      ' ' +
      (85 + i * 3.2) +
      ' S ' +
      (mid + 300) +
      ' ' +
      (218 - i * 1.2) +
      ' ' +
      (mid + 411) +
      ' ' +
      (97 + i * 3) +
      '" stroke="url(#ink)" stroke-width="' +
      (0.82 + 0.36 * step) +
      '" opacity="' +
      (0.45 + 0.47 * Math.sin(step * Math.PI)) +
      '"/>'
    )
  }).join('')
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    w +
    '" height="' +
    h +
    '" viewBox="0 0 ' +
    edge +
    ' 280">' +
    '<defs><linearGradient id="ink"><stop stop-color="#ff6934"/><stop offset=".42" stop-color="#ffd38d"/><stop offset=".65" stop-color="#ff9664"/><stop offset="1" stop-color="#ff4f32"/></linearGradient>' +
    '<linearGradient id="bg" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#241743"/><stop offset=".63" stop-color="#211831"/><stop offset="1" stop-color="#4d1e39"/></linearGradient>' +
    '<radialGradient id="light"><stop stop-color="#ff7738" stop-opacity=".44"/><stop offset="1" stop-color="#ff532c" stop-opacity="0"/></radialGradient></defs>' +
    '<rect fill="url(#bg)" width="100%" height="100%"/><ellipse fill="url(#light)" cx="' +
    mid +
    '" cy="160" rx="206" ry="192"/>' +
    '<g fill="none">' +
    waves +
    '</g>' +
    '<g transform="translate(' +
    (mid - 78) +
    ' 59) scale(3.25)">' +
    mark +
    '</g>' +
    spark(mid - 85, 76, 0.72) +
    spark(mid + 82, 191, 1.04) +
    spark(mid + 100, 176, 0.44) +
    spark(mid - 105, 65, 0.32) +
    '</svg>'
  await sharp(Buffer.from(svg), { density: 288 })
    .resize(w, h)
    .removeAlpha()
    .png()
    .toFile(target + '/' + file + '.png')
}
