import { emptyLibrary, type Library } from './model'

export const extension = import.meta.env?.MODE === 'store' || location.protocol === 'chrome-extension:'
const name = extension ? 'copyflow-v1' : 'copyflow-sample-v1'
let connection: Promise<IDBDatabase> | undefined
function open() {
  return (connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(name, 1)
    req.onupgradeneeded = () => req.result.createObjectStore('library')
    req.onerror = () => reject(req.error)
    req.onsuccess = () => {
      const db = req.result
      db.onversionchange = () => {
        db.close()
        connection = undefined
      }
      resolve(db)
    }
  }))
}
let channel: BroadcastChannel | undefined
try {
  channel = new BroadcastChannel(name)
} catch {
  /* Isolated preview */
}
export function subscribe(callback: () => void) {
  channel?.addEventListener('message', callback)
  return () => channel?.removeEventListener('message', callback)
}
let temporary: Library | undefined
export const isTemporary = () => !!temporary
type Sealed = { schema: 2; iv: Uint8Array<ArrayBuffer>; ciphertext: ArrayBuffer }
type Stored = { record?: Library | Sealed; key?: CryptoKey }
function get(db: IDBDatabase) {
  return new Promise<Stored>((resolve, reject) => {
    const tx = db.transaction('library', 'readonly')
    const store = tx.objectStore('library')
    const record = store.get('state'),
      key = store.get('local-key')
    tx.onabort = () => reject(tx.error)
    tx.oncomplete = () => resolve({ record: record.result, key: key.result })
  })
}
async function seal(db: IDBDatabase, state: Library, existing?: CryptoKey) {
  const key =
    existing ??
    (await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(JSON.stringify(state))
  )
  return new Promise<void>((resolve, reject) => {
    // Commit key and encrypted bytes together, including on the first v0.1 upgrade.
    const tx = db.transaction('library', 'readwrite', { durability: 'strict' })
    tx.onabort = () => reject(tx.error ?? new Error('Local save failed.'))
    tx.oncomplete = () => resolve()
    const store = tx.objectStore('library')
    try {
      if (!existing) store.put(key, 'local-key')
      store.put({ schema: 2, iv, ciphertext } satisfies Sealed, 'state')
    } catch (error) {
      tx.abort()
      reject(error)
    }
  })
}
async function unseal({ record, key }: Stored): Promise<Library> {
  if (!record) throw new Error('Empty library record')
  let data: Library
  if ('schema' in record) {
    if (record.schema !== 2 || !key) throw new Error('Library key unavailable')
    const raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: record.iv }, key, record.ciphertext)
    data = JSON.parse(new TextDecoder().decode(raw))
  } else data = record
  if (!Array.isArray(data.clips) || typeof data.limit !== 'number' || typeof data.format !== 'string')
    throw new Error('Invalid library')
  return data
}
// Web Locks serialize read, async Web Crypto and commit across popup, worker and
// workspace. IndexedDB transactions cannot be held open while awaiting crypto.
async function transact<T>(change?: (s: Library) => T, seed?: () => Library) {
  if (temporary) {
    const s = structuredClone(temporary)
    const result = change?.(s)
    temporary = s
    return { state: s, result: result as T }
  }
  return navigator.locks.request(name + '-commit', async () => {
    const db = await open()
    const stored = await get(db)
    const state = stored.record === undefined ? (seed?.() ?? emptyLibrary()) : await unseal(stored)
    const result = change?.(state) as T
    const migrate = stored.record !== undefined && !('schema' in stored.record)
    if (change || migrate || (!stored.record && seed)) await seal(db, state, stored.key)
    if (change) channel?.postMessage('changed')
    return { state, result }
  })
}
export async function read(seed?: () => Library) {
  if (!extension && seed && !temporary) {
    // Session fallback is limited to previews where browser storage is blocked.
    try {
      if (!navigator.locks || !crypto.subtle) throw new Error()
      await open()
    } catch {
      temporary = seed()
    }
  }
  return (await transact(undefined, seed)).state
}
export function update<T>(change: (s: Library) => T) {
  return transact(change)
}
