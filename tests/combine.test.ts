import { expect, it } from 'vitest'
import { combine, moveClip, saveCombined } from '../src/combine'
import { emptyLibrary, upsert } from '../src/model'

const item = (text: string) => upsert(emptyLibrary(), { text, title: '', template: false }).clip
const sources = [item('  Bakı  '), item('🌍\nHere')]

it.each([
  ['line', '\n'],
  ['paragraph', '\n\n'],
  ['space', ' '],
  ['comma', ', '],
  ['tab', '\t'],
  ['custom', ' / '],
] as const)('joins clips with the %s separator while preserving source whitespace', (key, separator) => {
  expect(combine(sources, 'raw', key, ' / ')).toBe('  Bakı  ' + separator + '🌍\nHere')
})

it('applies formats per source and keeps custom separators literal', () => {
  const links = [item('https://one.example/?gclid=track'), item('https://two.example/?q=a&utm_id=track')]
  expect(combine(links, 'url', 'custom', '$&')).toBe('https://one.example/$&https://two.example/?q=a')
  expect(combine(sources, 'single', 'paragraph', '')).toBe('Bakı\n\n🌍 Here')
  expect(combine(sources, 'single', 'custom', '')).toBe('Bakı🌍 Here')
  expect(sources[0].text).toBe('  Bakı  ')
})

it('moves only the chosen clip and respects both ends of the list', () => {
  const [a, b] = sources
  const c = item('third')
  const ordered = [a, b, c]
  expect(moveClip(ordered, 0, -1)).toBe(ordered)
  expect(moveClip(ordered, 2, 1)).toBe(ordered)
  expect(moveClip(ordered, 1, -1)).toEqual([b, a, c])
  expect(moveClip(ordered, 1, 1)).toEqual([a, c, b])
  expect(ordered).toEqual([a, b, c])
})

it('bounds preview size including separator and post-format expansion', () => {
  const large = Array(10).fill(item('ß'.repeat(50000)))
  expect(combine(large, 'raw', 'custom', '')).toHaveLength(500000)
  expect(combine(large, 'raw', 'line', '')).toBeUndefined()
  expect(combine(large, 'upper', 'custom', '')).toBeUndefined()
})

it('blocks eviction while allowing a pinned result or a duplicate at capacity', () => {
  const s = { ...emptyLibrary(), limit: 2, clips: structuredClone(sources) }
  const draft = { text: 'Together', title: 'Result', template: false }
  expect(() => saveCombined(s, sources, (db) => upsert(db, draft, Date.now() + 1000))).toThrow(
    'History is full'
  )
  expect(s.clips).toEqual(sources)
  const { clip } = saveCombined(s, sources, (db) => upsert(db, { ...draft, pinned: true }))
  expect(s.clips).toHaveLength(3)
  expect(clip.pinned).toBe(true)
  expect(saveCombined(s, sources, (db) => upsert(db, draft)).duplicate).toBe(true)
  expect(s.clips).toHaveLength(3)
})

it('checks all sources before writing when a different window edits one', () => {
  const s = { ...emptyLibrary(), clips: structuredClone(sources) }
  s.clips[1].text = 'Updated'
  expect(() =>
    saveCombined(s, sources, (db) => upsert(db, { text: 'Together', title: '', template: false }))
  ).toThrow('changed')
  expect(s.clips).toHaveLength(2)
  expect(s.clips[1].text).toBe('Updated')
})
