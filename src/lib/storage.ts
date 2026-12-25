import type { Book } from '../types.ts'

// The only place that knows where books are stored. For now it is the browser's IndexedDB.
// To move to a shared shelf, replace these functions with requests to a server.
const open = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('bookshelf', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('books', { keyPath: 'id' })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })

let db: Promise<IDBDatabase> | undefined
async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T> | void) {
  db ??= open()
  const tx = (await db).transaction('books', mode)
  const req = work(tx.objectStore('books'))
  return new Promise<T | undefined>((resolve, reject) => {
    tx.oncomplete = () => resolve(req ? req.result : undefined)
    tx.onerror = tx.onabort = () => reject(tx.error)
  })
}

const channel = new BroadcastChannel('bookshelf')
const announce = () => channel.postMessage('changed')

export const loadBooks = () => run<Book[]>('readonly', (s) => s.getAll()).then((books) => books ?? [])

export const saveBooks = (books: Book[]) =>
  run('readwrite', (s) => {
    for (const b of books) s.put(JSON.parse(JSON.stringify(b)))
  }).then(announce)

export const deleteBooks = (ids: string[]) =>
  run('readwrite', (s) => {
    for (const id of ids) s.delete(id)
  }).then(announce)

// The shelf is open in two tabs: the other one learns about changes.
export const onOutsideChange = (fn: () => void) => channel.addEventListener('message', fn)
