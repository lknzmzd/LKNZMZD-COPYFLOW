import { expect, it } from 'vitest'
import { makeBackup, openBackup, planRestore, restore } from '../src/backup'
import { currentClip, emptyLibrary, setHistory, upsert } from '../src/model'

const passphrase = 'test only • Bakı test'
const entry = { title: 'Sample title', text: 'line 1\r\nline 2', template: false }
const clip = upsert(emptyLibrary(), entry, 1000).clip

it('encrypts all private fields, randomizes backups and round trips Unicode', async () => {
  const item = { ...clip, source: 'test.example', text: 'Şəhər 📎', copies: 4, pinned: true }
  const a = await makeBackup([item], passphrase)
  const b = await makeBackup([item], passphrase)
  expect(await a.text()).not.toContain(item.text)
  expect(await a.text()).not.toContain(item.source)
  expect(await a.text()).not.toContain(passphrase)
  expect(new Uint8Array(await a.arrayBuffer())).not.toEqual(new Uint8Array(await b.arrayBuffer()))
  const incoming = await openBackup(a, passphrase)
  expect(incoming[0]).not.toHaveProperty('id')
  const s = emptyLibrary()
  expect(restore(s, incoming, planRestore(s, incoming))).toBe(1)
  expect(s.clips[0].id).not.toBe(item.id)
  expect(s.clips).toEqual([{ ...item, id: s.clips[0].id }])
})
it('rejects wrong passphrases, tampering, unsupported formats and oversized files', async () => {
  const file = await makeBackup([clip], passphrase)
  await expect(openBackup(file, 'different test phrase')).rejects.toThrow('Incorrect')
  const data = new Uint8Array(await file.arrayBuffer())
  data[data.length - 1] ^= 1
  await expect(openBackup(new Blob([data]), passphrase)).rejects.toThrow('damaged')
  await expect(openBackup(new Blob(['{}']), passphrase)).rejects.toThrow('valid')
  await expect(openBackup({ size: 64 * 1024 * 1024 + 1 } as Blob, passphrase)).rejects.toThrow('64 MiB')
})
it('rejects invalid records before creating an unusable backup', async () => {
  await expect(makeBackup([clip], 'too short')).rejects.toThrow('12 characters')
  await expect(makeBackup([], passphrase)).rejects.toThrow('No items')
  await expect(makeBackup(Array(5001).fill(clip), passphrase)).rejects.toThrow('5,000')
  for (const field of [
    { text: ' ' },
    { title: '', template: true },
    { copies: -1 },
    { recent: Infinity },
    { pinned: null },
  ]) {
    await expect(makeBackup([{ ...clip, ...field } as typeof clip], passphrase)).rejects.toThrow(
      'Invalid item'
    )
  }
})
it('merges newest first, respects capacity and leaves duplicate metadata and preferences alone', () => {
  const s = emptyLibrary()
  s.limit = 2
  s.format = 'url'
  const original = upsert(s, entry, 1000).clip
  const incoming = [
    { ...clip, text: 'line 1\nline 2', title: 'other title', pinned: true },
    { ...clip, text: 'old' },
    { ...clip, text: 'new', recent: 3000 },
    { ...clip, text: 'new' },
    { ...clip, template: true },
    { ...clip, text: 'pin', pinned: true },
  ]
  const plan = planRestore(s, incoming)
  expect(plan.add.map((c) => c.text)).toEqual(['new', entry.text, 'pin'])
  expect(plan).toMatchObject({ duplicates: 2, overflow: 1 })
  expect(restore(s, incoming, plan)).toBe(3)
  expect(s.clips.at(-1)).toEqual(original)
  expect(s.clips.at(-1)).toMatchObject({ pinned: false, title: entry.title })
  expect(s.format).toBe('url')
  expect(planRestore(s, incoming).add).toHaveLength(0)
})
it('rechecks the reviewed restore under the write lock', () => {
  const s = emptyLibrary()
  s.limit = 1
  const plan = planRestore(s, [clip])
  upsert(s, { ...entry, text: 'concurrent save' })
  expect(() => restore(s, [clip], plan)).toThrow('changed')
  expect(s.clips).toHaveLength(1)
  expect(s.clips[0].text).toBe('concurrent save')
})
it('retains the latest copy count while rejecting edits to a newly pinned item', () => {
  const s = emptyLibrary()
  const current = upsert(s, entry).clip
  const seen = { ...current }
  current.copies++
  expect(currentClip(s, seen).copies).toBe(1)
  current.pinned = true
  expect(() => currentClip(s, seen)).toThrow('changed')
})
it('rechecks the actual history removal list when a capture changes the order', () => {
  const s = emptyLibrary()
  upsert(s, entry, 1)
  upsert(s, { ...entry, text: 'newer' }, 2)
  const snapshot = structuredClone(s)
  upsert(s, entry, 3)
  expect(() => setHistory(s, snapshot, 1)).toThrow('changed')
  expect(s.clips).toHaveLength(2)
  setHistory(s, structuredClone(s), 1)
  expect(s.clips[0].text).toBe(entry.text)
})
