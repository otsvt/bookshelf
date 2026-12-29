import type { Book, SyncChange } from '../types.ts'
import { cleanBook, stamp } from './book.ts'
import { sameBook } from './text.ts'

export interface Merged {
  put: Book[]
  remove: string[]
  dirty: Map<string, number>
}

const DETAILS = ['author', 'genre', 'year', 'about', 'cover'] as const

function join(mine: Book, theirs: Book): Book {
  const [main, spare] = mine.updatedAt > theirs.updatedAt ? [mine, theirs] : [theirs, mine]
  const book = { ...main, id: theirs.id }
  for (const key of DETAILS) book[key] ||= spare[key]
  return book
}

function parse(row: SyncChange) {
  try {
    return row.data === null ? null : cleanBook({ ...JSON.parse(row.data), id: row.id, updatedAt: row.updatedAt })
  } catch {
    return null
  }
}

export function mergeRows(local: Book[], unsent: Map<string, number>, rows: SyncChange[]): Merged {
  const shelf = new Map(local.map((b) => [b.id, b]))
  const put = new Map<string, Book>()
  const remove = new Set<string>()
  const dirty = new Map<string, number>()

  for (const row of rows) {
    const mine = shelf.get(row.id)
    if (Math.max(mine?.updatedAt ?? 0, unsent.get(row.id) ?? 0, dirty.get(row.id) ?? 0) >= row.updatedAt) continue
    if (row.data === null) {
      if (mine) remove.add(row.id)
      shelf.delete(row.id)
      put.delete(row.id)
      continue
    }
    const theirs = parse(row)
    if (!theirs) continue
    const twin = mine ? undefined : [...shelf.values()].find((b) => !b.demo && unsent.has(b.id) && sameBook(b, theirs))
    let book = theirs
    if (twin) {
      book = join(twin, theirs)
      if (JSON.stringify(book) !== JSON.stringify(theirs)) {
        book.updatedAt = stamp(Math.max(twin.updatedAt, theirs.updatedAt))
        dirty.set(book.id, book.updatedAt)
      }
      remove.add(twin.id)
      put.delete(twin.id)
      shelf.delete(twin.id)
      dirty.set(twin.id, stamp(twin.updatedAt))
    }
    shelf.set(book.id, book)
    put.set(book.id, book)
    remove.delete(book.id)
  }
  return { put: [...put.values()], remove: [...remove], dirty }
}
