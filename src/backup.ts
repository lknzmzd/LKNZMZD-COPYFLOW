import { maxLength, normalized, type Clip, type Library } from './model'

// Version 1 is a fixed binary header, a 16-byte salt, a 12-byte IV and the
// authenticated ciphertext (including its 16-byte tag). Never export profile keys.
const utf8 = new TextEncoder()
const magic = utf8.encode('COPYFLOW-1\n')
const maxBytes = 64 * 1024 * 1024
const maxItems = 5000
const sizeError = 'A backup can contain up to 5,000 items and 64 MiB.'
export const minPassphrase = 12
type Entry = Omit<Clip, 'id'>

async function derive(passphrase: string, salt: Uint8Array<ArrayBuffer>) {
  if (passphrase.trim().length < minPassphrase)
    throw new Error('Use a passphrase of at least 12 characters.')
  const base = await crypto.subtle.importKey('raw', utf8.encode(passphrase), 'PBKDF2', false, [
    'deriveKey',
  ])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  )
}

function entries(value: unknown): Entry[] {
  if (!Array.isArray(value) || !value.length) throw new Error('No items in this backup.')
  if (value.length > maxItems) throw new Error(sizeError)
  return value.map((c) => {
    if (
      !c ||
      typeof c.text !== 'string' ||
      !c.text.trim() ||
      c.text.length > maxLength ||
      typeof c.title !== 'string' ||
      c.title.length > 120 ||
      (c.template && !c.title.trim()) ||
      typeof c.source !== 'string' ||
      c.source.length > 2048 ||
      typeof c.template !== 'boolean' ||
      typeof c.pinned !== 'boolean' ||
      !Number.isSafeInteger(c.copies) ||
      c.copies < 0 ||
      ![c.created, c.recent].every((t) => Number.isSafeInteger(t) && t >= 0 && t <= 8640000000000000)
    ) {
      throw new Error('Invalid item in backup. Nothing was imported.')
    }
    const { text, title, source, template, pinned, created, recent, copies } = c
    return { text, title, source, template, pinned, created, recent, copies }
  })
}

export async function makeBackup(clips: Clip[], passphrase: string) {
  const data = utf8.encode(JSON.stringify(entries(clips)))
  if (data.length + magic.length + 44 > maxBytes) throw new Error(sizeError)
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await derive(passphrase, salt)
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: magic },
    key,
    data
  )
  return new Blob([magic, salt, iv, encrypted], { type: 'application/octet-stream' })
}

export async function openBackup(file: Blob, passphrase: string) {
  if (file.size > maxBytes) throw new Error(sizeError)
  const bytes = new Uint8Array(await file.arrayBuffer())
  const start = magic.length
  if (bytes.length <= start + 44 || !magic.every((byte, i) => byte === bytes[i]))
    throw new Error('Choose a valid Copyflow backup file.')
  const key = await derive(passphrase, bytes.subarray(start, start + 16))
  const iv = bytes.subarray(start + 16, start + 28)
  let data
  try {
    data = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, additionalData: magic },
      key,
      bytes.subarray(start + 28)
    )
  } catch {
    throw new Error('Incorrect passphrase or damaged backup. Nothing was imported.')
  }
  return entries(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(data)))
}

const identity = (entry: Entry) => (entry.template ? 'T' : 'C') + normalized(entry.text)
export function planRestore(s: Library, incoming: Entry[]) {
  const known = new Set(s.clips.map(identity))
  let room = s.limit - s.clips.filter((c) => !c.pinned && !c.template).length
  let duplicates = 0,
    overflow = 0
  const add: Entry[] = []
  for (const item of [...incoming].sort((a, b) => b.recent - a.recent)) {
    const key = identity(item)
    if (known.has(key)) {
      duplicates++
      continue
    }
    known.add(key)
    if (!item.template && !item.pinned) {
      if (room <= 0) {
        overflow++
        continue
      }
      room--
    }
    add.push(item)
  }
  return { add, duplicates, overflow }
}

// Recompute under the write lock so a concurrent save cannot evict a local
// clip or change which entries are added after the user previews the merge.
export function restore(s: Library, incoming: Entry[], reviewed: ReturnType<typeof planRestore>) {
  const next = planRestore(s, incoming)
  if (next.add.length !== reviewed.add.length || next.add.some((item, i) => item !== reviewed.add[i]))
    throw new Error('Library changed in another window. Review the counts and try again.')
  s.clips = [...next.add.map((item) => ({ ...item, id: crypto.randomUUID() })), ...s.clips]
  return next.add.length
}
