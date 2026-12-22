import { indentJson, stripTracking } from './transform'
export const kinds = ['text', 'link', 'code', 'email', 'color'] as const
export type Kind = (typeof kinds)[number]
export const formats = {
  raw: 'Original text',
  uniqueLines: 'Remove duplicate lines',
  sortLines: 'Sort lines A–Z',
  clean: 'Clean whitespace',
  single: 'Single line',
  lower: 'lowercase',
  upper: 'UPPERCASE',
  title: 'Title Case',
  json: 'Pretty JSON',
  url: 'Remove tracking parameters',
}
export type Format = keyof typeof formats
export type Clip = {
  id: string
  title: string
  text: string
  template: boolean
  pinned: boolean
  created: number
  recent: number
  copies: number
  source: string
}
export type Library = { clips: Clip[]; format: Format; limit: number }
export const emptyLibrary = (): Library => ({ clips: [], format: 'raw', limit: 200 })
export const maxLength = 50000
export function classify(value: string): Kind {
  const s = value.trim()
  if (/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(s)) return 'color'
  if (/^https?:\/\/[^\s]+$/i.test(s)) {
    try {
      if (new URL(s).hostname) return 'link'
    } catch {
      /* malformed URL */
    }
  }
  if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s)) return 'email'
  if (
    /^(?:const |let |var |import |export |async |function |class |def |public |#include |npm |git |<\w+[^>]*>|\x60{3}|SELECT\s.+\sFROM\s|\{["\s]|\[[\s{"\d])|=>|[;{}]\s*\n/m.test(
      s
    )
  )
    return 'code'
  return 'text'
}
export function displayTitle(c: Clip) {
  return c.title || c.text.trim().split('\n', 1)[0].slice(0, 120)
}
export function synopsis(c: Clip) {
  const s = c.text.trim()
  if (c.title) return s
  const rest = s.includes('\n') ? s.slice(s.indexOf('\n') + 1).trim() : ''
  return rest || (c.source === 'Manual entry' ? label[classify(c.text)] + ' clip' : c.source)
}
export const label: Record<Kind, string> = {
  text: 'Text',
  link: 'Link',
  code: 'Code',
  email: 'Email',
  color: 'Color',
}
export function format(value: string, mode: Format): string {
  switch (mode) {
    case 'raw':
      return value
    case 'uniqueLines':
      return [...new Set(value.replace(/\r\n?/g, '\n').split('\n'))].join('\n')
    case 'sortLines':
      return value.replace(/\r\n?/g, '\n').split('\n').sort().join('\n')
    case 'single':
      return value.trim().replace(/\s+/g, ' ')
    case 'clean':
      return value
        .replace(/\r\n?/g, '\n')
        .trim()
        .replace(/[^\S\n]+/g, ' ')
        .replace(/ *\n */g, '\n')
        .replace(/\n{3,}/g, '\n\n')
    case 'lower':
      return value.toLowerCase()
    case 'upper':
      return value.toUpperCase()
    case 'title':
      return value.toLowerCase().replace(/(^|[\s\-])\p{L}/gu, (m) => m.toUpperCase())
    case 'json':
      return indentJson(value)
    case 'url':
      return classify(value) === 'link' ? stripTracking(value) : value
  }
}
// The first name character must be non-space. Otherwise whitespace in a
// malformed field can be matched by all three parts of this expression.
const slot = /\{\{\s*([\p{L}\d_-][\p{L}\d_ -]{0,47}?)\s*\}\}/gu
export const fields = (s: string) =>
  Array.from(new Set(Array.from(s.matchAll(slot), (m) => m[1].trim()).filter(Boolean)))
export function fill(s: string, values: Record<string, string>) {
  let size = s.length
  let overflow = false
  const result = s.replace(slot, (whole, name: string) => {
    const key = name.trim()
    if (!Object.hasOwn(values, key)) return whole
    size += values[key].length - whole.length
    if (size > 500000) overflow = true
    return overflow ? '' : values[key]
  })
  return overflow ? undefined : result
}
export type View = 'all' | 'pinned' | 'templates' | Kind
export type Order = 'Newest first' | 'Oldest first' | 'Most copied' | 'Title A–Z'
export function queryClips(clips: Clip[], view: View, query: string, order: Order) {
  const tokens = query.normalize().toLowerCase().trim().split(/\s+/)
  return clips
    .filter((c) => {
      if (
        view === 'pinned'
          ? !c.pinned
          : view === 'templates'
            ? !c.template
            : c.template || (view !== 'all' && classify(c.text) !== view)
      )
        return false
      if (!tokens[0]) return true
      const haystack = (c.title + '\n' + c.text + '\n' + c.source).normalize().toLowerCase()
      return tokens.every((token) => haystack.includes(token))
    })
    .sort((a, b) =>
      order === 'Oldest first'
        ? a.recent - b.recent
        : order === 'Most copied'
          ? b.copies - a.copies || b.recent - a.recent
          : order === 'Title A–Z'
            ? displayTitle(a).localeCompare(displayTitle(b))
            : b.recent - a.recent
    )
}
type Draft = {
  title: string
  text: string
  template: boolean
  pinned?: boolean
  source?: string
  id?: string
  captured?: boolean
}
export function prune(s: Library) {
  let n = 0
  s.clips = [...s.clips]
    .sort((a, b) => b.recent - a.recent)
    .filter((c) => c.pinned || c.template || ++n <= s.limit)
}
// Compare the whole snippet, retaining indentation, case and trailing spaces.
export function normalized(value: string) {
  return value.replace(/\r\n?/g, '\n')
}
// A dialog may outlive another window's edit. Compare the fields the user
// actually saw while holding the storage lock. Copy counters can still advance.
function sameContent(current: Clip, seen: Clip) {
  return (
    current.id === seen.id &&
    current.title === seen.title &&
    current.text === seen.text &&
    current.template === seen.template &&
    current.pinned === seen.pinned
  )
}
export function currentClip(s: Library, seen: Clip) {
  const clip = s.clips.find((c) => c.id === seen.id)
  if (!clip) throw new Error('This item has been deleted.')
  if (!sameContent(clip, seen))
    throw new Error('This item changed in another window. Review the latest version first.')
  return clip
}
export function setHistory(s: Library, reviewed: Library, limit: number) {
  const victims = (library: Library) =>
    library.clips
      .filter((c) => !c.pinned && !c.template)
      .sort((a, b) => b.recent - a.recent)
      .slice(limit)
  const before = victims(reviewed)
  const now = victims(s)
  if (
    before.length !== now.length ||
    now.some((c, i) => !sameContent(c, before[i]) || c.recent !== before[i].recent)
  ) {
    throw new Error('History changed in another window. Cancel and review it again.')
  }
  if (limit === 0) s.clips = s.clips.filter((c) => c.pinned || c.template)
  else {
    s.limit = limit
    prune(s)
  }
}
export function upsert(s: Library, d: Draft, now = Date.now()) {
  if (d.template && !d.title.trim()) throw new Error('Add a template title.')
  if (!d.text.trim()) throw new Error('Add some text first.')
  if (d.text.length > maxLength) throw new Error('Clips can have up to 50,000 characters.')
  const prior = s.clips.find((c) => c.id === d.id)
  if (d.id && !prior) throw new Error('This item has been deleted.')
  const value = normalized(d.text)
  const match = s.clips.find(
    (c) => c.template === d.template && normalized(c.text) === value && c.id !== d.id
  )
  if (match) {
    if (prior) throw new Error('Identical text already exists. Your original is unchanged.')
    match.recent = now
    if (d.captured) match.copies++
    if (d.pinned) match.pinned = true
    if (!match.title) match.title = d.title.trim()
    return { clip: match, duplicate: true }
  }
  const clip: Clip = {
    id: d.id || crypto.randomUUID(),
    title: d.title.trim(),
    text: d.text,
    template: d.template,
    pinned: d.pinned ?? prior?.pinned ?? false,
    source: prior?.source || d.source || 'Manual entry',
    created: prior?.created ?? now,
    recent: now,
    copies: prior?.copies ?? (d.captured ? 1 : 0),
  }
  s.clips = [clip, ...s.clips.filter((c) => c.id !== clip.id)]
  prune(s)
  return { clip, duplicate: false }
}
export function siteFor(url: string) {
  try {
    const u = new URL(url.includes('://') ? url : 'https://' + url)
    if (
      !/^https?:$/.test(u.protocol) ||
      !u.hostname ||
      u.hostname.includes('*') ||
      u.username ||
      u.password ||
      u.hostname === 'chromewebstore.google.com'
    )
      return ''
    return u.protocol + '//' + u.hostname + '/*'
  } catch {
    return ''
  }
}
