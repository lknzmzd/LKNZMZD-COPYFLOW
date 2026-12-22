import { describe, it, expect } from 'vitest'
import {
  classify,
  queryClips,
  siteFor,
  format,
  fill,
  fields,
  emptyLibrary,
  upsert,
  maxLength,
} from '../src/model'

describe('Text type detection', () => {
  it.each([
    ['hello there', 'text'],
    ['https://example.com/abc', 'link'],
    ['https:///', 'text'],
    ['foo+bar@work.example', 'email'],
    ['#ffaa22', 'color'],
    ['#ABCD', 'color'],
    ['#wrong', 'text'],
    ['const f = (a) => a', 'code'],
    ['{"ok":true}', 'code'],
  ])('%s → %s', (s, kind) => expect(classify(s)).toBe(kind))
})
describe('Copy transformations', () => {
  it('keeps content verbatim by default', () => {
    const s = ' Hi  x\t \r\n\r\n\r\n  how are  you?  '
    expect(format(s, 'raw')).toBe(s)
    expect(format(s, 'clean')).toBe('Hi x\n\nhow are you?')
    expect(format(s, 'single')).toBe('Hi x how are you?')
  })
  it('preserves invalid JSON and prettifies valid JSON', () => {
    expect(format('a', 'json')).toBe('a')
    expect(format('{"a":2}', 'json')).toBe('{\n  "a": 2\n}')
  })
  it('removes only common tracking keys', () => {
    expect(format('https://example.org/a?id=12&utm_medium=email&fbclid=1#test', 'url')).toBe(
      'https://example.org/a?id=12#test'
    )
    expect(format('hello', 'url')).toBe('hello')
  })
  it('removes exact duplicate lines and sorts without changing line content', () => {
    expect(format('b\r\na\r\nb\r\n a', 'uniqueLines')).toBe('b\na\n a')
    expect(format('b\na\nb', 'sortLines')).toBe('a\nb\nb')
    expect(format('', 'uniqueLines')).toBe('')
    expect(format('A\na\nA', 'uniqueLines')).toBe('A\na')
  })
  it('supports case transformations', () => {
    expect(format('Ön söz', 'upper')).toBe('ÖN SÖZ')
    expect(format('hello-WORLD', 'title')).toBe('Hello-World')
    expect(format('Az', 'lower')).toBe('az')
  })
  it('deduplicates variables and handles unicode, special strings and object keys', () => {
    const s = 'Hi {{ name }}, {{name}}. {{Şəhər}} {{constructor}}'
    expect(fields(s)).toEqual(['name', 'Şəhər', 'constructor'])
    expect(fill(s, { name: '$&', Şəhər: 'Bakı' })).toBe('Hi $&, $&. Bakı {{constructor}}')
  })
})
describe('Library', () => {
  it('finds equivalent Unicode spellings without modifying the clip', () => {
    const s = emptyLibrary()
    const text = 'Cafe\u0301, Bakı'
    upsert(s, { text, title: '', template: false })
    expect(queryClips(s.clips, 'all', 'CAFÉ', 'Newest first')[0].text).toBe(text)
  })
  it('skips malformed placeholders and bounds oversized template previews', () => {
    expect(fields('{{' + ' '.repeat(49000) + 'x')).toEqual([])
    expect(fields('{{   }} {{ First name }} {{ Şəhər }}')).toEqual(['First name', 'Şəhər'])
    expect(fill('{{x}}'.repeat(1000), { x: 'a'.repeat(501) })).toBeUndefined()
    expect(fill('{{x}}'.repeat(1000), { x: 'a'.repeat(500) })).toHaveLength(500000)
  })
  const base = { text: 'item', title: 'Title', template: false }
  it('folds CRLF duplicates without removing pins or renaming the original', () => {
    const s = emptyLibrary()
    const { clip } = upsert(s, { ...base, pinned: true, text: 'item\r\n2' }, 1)
    const result = upsert(s, { ...base, text: 'item\n2', title: 'replacement', captured: true }, 3)
    expect(result.duplicate).toBe(true)
    expect(result.clip).toMatchObject({
      id: clip.id,
      pinned: true,
      title: 'Title',
      recent: 3,
      copies: 1,
    })
    expect(s.clips).toHaveLength(1)
    upsert(s, { ...base, text: 'item\n2', template: true })
    upsert(s, { ...base, text: 'item\n 2' })
    expect(s.clips).toHaveLength(3)
  })
  it('blocks duplicate edits while keeping both clips', () => {
    const s = emptyLibrary()
    upsert(s, base)
    const { clip } = upsert(s, { ...base, text: 'another' })
    expect(() => upsert(s, { ...base, id: clip.id })).toThrow('Identical')
    expect(s.clips).toHaveLength(2)
  })
  it('limits only unpinned history', () => {
    const s = emptyLibrary()
    s.limit = 1
    upsert(s, { ...base, pinned: true }, 1)
    upsert(s, { ...base, template: true }, 2)
    upsert(s, { ...base, text: 'old' }, 3)
    upsert(s, { ...base, text: 'new' }, 4)
    expect(s.clips.map((c) => c.text)).toEqual(['new', 'item', 'item'])
  })
  it('searches title, body and hostname, and supports views and sort orders', () => {
    const s = emptyLibrary()
    upsert(s, { ...base, source: 'docs.example', captured: true, pinned: true }, 1)
    upsert(s, { ...base, text: 'me@example.org' }, 2)
    upsert(s, { ...base, template: true }, 3)
    expect(queryClips(s.clips, 'all', 'TITLE docs ITEM', 'Newest first')).toHaveLength(1)
    expect(queryClips(s.clips, 'pinned', '', 'Newest first')).toHaveLength(1)
    expect(queryClips(s.clips, 'email', '', 'Newest first')[0].text).toBe('me@example.org')
    expect(queryClips(s.clips, 'all', '', 'Most copied')[0].text).toBe('item')
    expect(queryClips(s.clips, 'all', '', 'Newest first')[0].text).toBe('me@example.org')
    expect(queryClips(s.clips, 'templates', '', 'Newest first')).toHaveLength(1)
  })
  it('rejects empty or oversized text', () => {
    for (const text of ['   ', 'x'.repeat(maxLength + 1)])
      expect(() => upsert(emptyLibrary(), { ...base, text })).toThrow()
  })
})
describe('Site permissions', () => {
  it('targets a single site and strips path, port and query', () => {
    expect(siteFor('https://a.example:8080/path?q=s')).toBe('https://a.example/*')
    expect(siteFor('example.org')).toBe('https://example.org/*')
  })
  it.each([
    'https://*.example.com',
    '*',
    'file:///x',
    'chrome://settings',
    'https://user:pass@host/',
    'https://chromewebstore.google.com',
  ])('rejects %s', (s) => expect(siteFor(s)).toBe(''))
})
