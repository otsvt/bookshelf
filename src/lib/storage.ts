import type { Book } from '../types.ts'
import { stamp } from './book.ts'
import { markUnsent } from './outbox.ts'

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

let changed = () => {}
export const onOwnChange = (fn: () => void) => (changed = fn)

const own = async (work: Promise<unknown>, marks: [string, number][]) => {
  await Promise.all([work, marks.length && markUnsent(marks)])
  announce()
  if (marks.length) changed()
}

export const loadBooks = () => run<Book[]>('readonly', (s) => s.getAll()).then((books) => books ?? [])

export const saveBooks = (books: Book[]) =>
  own(
    run('readwrite', (s) => {
      for (const b of books) s.put(JSON.parse(JSON.stringify(b)))
    }),
    books.filter((b) => !b.demo).map((b) => [b.id, b.updatedAt]),
  )

export const deleteBooks = (books: Book[]) =>
  own(
    run('readwrite', (s) => {
      for (const b of books) s.delete(b.id)
    }),
    books.filter((b) => !b.demo).map((b) => [b.id, stamp(b.updatedAt)]),
  )

export async function applyRemote(put: Book[], remove: string[], seen: Map<string, number>) {
  await run('readwrite', (s) => {
    const ifUntouched = (id: string, act: () => void) => {
      const req = s.get(id)
      req.onsuccess = () => {
        if ((req.result as Book | undefined)?.updatedAt === seen.get(id)) act()
      }
    }
    for (const b of put) ifUntouched(b.id, () => s.put(b))
    for (const id of remove) ifUntouched(id, () => s.delete(id))
  })
  announce()
}

export const onOutsideChange = (fn: () => void) => channel.addEventListener('message', fn)
