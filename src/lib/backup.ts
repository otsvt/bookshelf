import type { Book } from '../types.ts'
import { cleanBook } from './book.ts'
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

export function parseBackup(text: string): Book[] {
  const list: unknown = JSON.parse(text)?.books
  if (!Array.isArray(list)) throw new Error('No book list')
  return list.map(cleanBook).filter((b) => b !== null)
}

export async function loadFromFile(file: File) {
  try {
    const n = mergeBooks(parseBackup(await file.text()))
    notify(n ? t('loaded', n) : t('loadedNone'))
  } catch {
    notify(t('badFile'))
  }
}
