import type { Book, Status } from '../types.ts'
import { books, mergeBooks, notify } from './shelf.ts'
import { t } from './i18n.ts'

export function saveToFile() {
  const data = { app: 'bookshelf', version: 1, savedAt: new Date().toISOString(), books: books.value }
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `bookshelf-${new Date().toLocaleDateString('sv')}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const safeCover = (s: unknown) =>
  typeof s === 'string' && /^(https:\/\/|data:image\/(jpeg|png|webp);)/.test(s) ? s : ''

const str = (v: unknown, max: number) => (typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, max) : '')

/** The file may have been edited by hand, so only known fields are taken from it. */
export function parseBackup(text: string): Book[] {
  const list: unknown = JSON.parse(text)?.books
  if (!Array.isArray(list)) throw new Error('No book list')
  return (list as (Partial<Record<keyof Book, unknown>> | null)[])
    .filter((b) => b !== null && typeof b === 'object')
    .filter((b) => str(b.title, 1).trim() && ['now', 'want', 'read'].includes(str(b.status, 10)))
    .map((b) => ({
      id: str(b.id, 64) || crypto.randomUUID(),
      title: str(b.title, 300),
      author: str(b.author, 300),
      year: str(b.year, 10),
      about: str(b.about, 10000),
      genre: str(b.genre, 60),
      cover: safeCover(b.cover),
      status: b.status as Status,
      movedAt: Number(b.movedAt) || Date.now(),
      updatedAt: Number(b.updatedAt) || Date.now(),
      ...(b.demo ? { demo: str(b.demo, 30) } : {}),
    }))
}

export async function loadFromFile(file: File) {
  try {
    const n = mergeBooks(parseBackup(await file.text()))
    notify(n ? t('loaded', n) : t('loadedNone'))
  } catch {
    notify(t('badFile'))
  }
}
