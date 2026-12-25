import { books, mergeBooks, notify } from './shelf.js'
import { plural } from './text.js'

export function saveToFile() {
  const data = { app: 'bookshelf', version: 1, savedAt: new Date().toISOString(), books: books.value }
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `knizhnaya-polka-${new Date().toLocaleDateString('sv')}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const safeCover = (s) =>
  typeof s === 'string' && /^(https:\/\/|data:image\/(jpeg|png|webp);)/.test(s) ? s : ''

const str = (v, max) => (typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, max) : '')

/** Файл мог быть исправлен руками, поэтому берём из него только известные поля. */
export function parseBackup(text) {
  const list = JSON.parse(text)?.books
  if (!Array.isArray(list)) throw new Error('Нет списка книг')
  return list
    .filter((b) => b && str(b.title, 1).trim() && ['now', 'want', 'read'].includes(b.status))
    .map((b) => ({
      id: str(b.id, 64) || crypto.randomUUID(),
      title: str(b.title, 300),
      author: str(b.author, 300),
      year: str(b.year, 10),
      about: str(b.about, 10000),
      genre: str(b.genre, 60),
      cover: safeCover(b.cover),
      status: b.status,
      movedAt: Number(b.movedAt) || Date.now(),
      updatedAt: Number(b.updatedAt) || Date.now(),
      ...(b.demo ? { demo: str(b.demo, 30) } : {}),
    }))
}

export async function loadFromFile(file) {
  try {
    const n = mergeBooks(parseBackup(await file.text()))
    notify(n ? `Из файла: ${n} ${plural(n, 'книга', 'книги', 'книг')}` : 'Все книги из файла уже на полке')
  } catch {
    notify('Это не файл полки: книг в нём не нашлось')
  }
}
