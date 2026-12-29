import { computed, reactive, ref } from 'vue'
import type { Band, Book, BookData, FilterItem, Status } from '../types.ts'
import { deleteBooks, loadBooks, onOutsideChange, saveBooks } from './storage.ts'
import { stamp } from './book.ts'
import { byOrder, reorder, type Slot } from './order.ts'
import { authorsOf, norm, sameBook, splitName } from './text.ts'
import { GENRES, groupOf } from './genres.ts'
import type { IconName } from './icons.ts'
import { genreName, t } from './i18n.ts'

export const STATUSES: { id: Status; icon: IconName }[] = [
  { id: 'now', icon: 'book' },
  { id: 'want', icon: 'mark' },
  { id: 'read', icon: 'check' },
]

export const books = ref<Book[]>([])
export const ready = ref(false)
export const filter = reactive({ genre: '', author: '', query: '' })
export const toast = ref<{ text: string; undo?: () => void; key: number } | null>(null)

let timer: ReturnType<typeof setTimeout> | undefined
export function notify(text: string, undo?: () => void) {
  clearTimeout(timer)
  toast.value = { text, undo, key: Date.now() }
  timer = setTimeout(() => (toast.value = null), undo ? 7000 : 4000)
}

const guard = (promise: Promise<unknown>) =>
  promise.catch((e) => {
    console.error(e)
    notify(t('saveFailed'))
  })

export const refresh = async () => {
  books.value = await loadBooks()
}

export async function start() {
  try {
    await refresh()
    onOutsideChange(refresh)
  } catch (e) {
    console.error(e)
    notify(t('noStorage'))
  }
  ready.value = true
}

export const findSame = (b: Pick<BookData, 'title' | 'author'>) => books.value.find((x) => sameBook(x, b))

export function addBook(data: BookData, status: Status) {
  const now = Date.now()
  const book: Book = { id: crypto.randomUUID(), ...data, status, movedAt: now, updatedAt: now }
  books.value.push(book)
  guard(saveBooks([book]))
  navigator.storage?.persist?.()
  return book
}

export function updateBook(id: string, patch: Partial<Book>) {
  const book = books.value.find((b) => b.id === id)
  if (!book) return
  Object.assign(book, patch, { updatedAt: stamp(book.updatedAt) })
  guard(saveBooks([book]))
}

export function moveBook(id: string, status: Status, { undo = false } = {}) {
  const book = books.value.find((b) => b.id === id)
  if (!book || book.status === status) return
  const before = { status: book.status, movedAt: book.movedAt }
  updateBook(id, { status, movedAt: Date.now() })
  if (undo) notify(t('moved', book.title, t(status)), () => updateBook(id, before))
}

export function placeBook(id: string, status: Status, slot: Slot) {
  const places = reorder(books.value.filter((b) => b.status === status), id, slot)
  const changed = books.value.filter((b) => places.has(b.id))
  for (const b of changed) Object.assign(b, { movedAt: places.get(b.id), updatedAt: stamp(b.updatedAt), ...(b.id === id ? { status } : {}) })
  guard(saveBooks(changed))
}

export function removeBook(id: string) {
  const book = books.value.find((b) => b.id === id)
  if (!book) return
  books.value = books.value.filter((b) => b.id !== id)
  guard(deleteBooks([book]))
  notify(t('removed', book.title), () => {
    const back = { ...book, updatedAt: stamp(stamp(book.updatedAt)) }
    books.value.push(back)
    guard(saveBooks([back]))
  })
}

export function mergeBooks(incoming: Book[]) {
  const fresh = incoming.filter((b) => {
    const mine = books.value.find((x) => x.id === b.id)
    return mine ? b.updatedAt > mine.updatedAt : !findSame(b)
  }).map((b) => (b.demo ? b : { ...b, updatedAt: stamp(b.updatedAt) }))
  const ids = new Set(fresh.map((b) => b.id))
  books.value = [...books.value.filter((b) => !ids.has(b.id)), ...fresh]
  guard(saveBooks(fresh))
  return fresh.length
}

export const hasDemo = computed(() => books.value.some((b) => b.demo))

export async function addDemo() {
  const { demoBooks } = await import('../demo/index.ts')
  mergeBooks(demoBooks())
}

export function removeDemo() {
  const samples = books.value.filter((b) => b.demo)
  books.value = books.value.filter((b) => !b.demo)
  guard(deleteBooks(samples))
}

const tally = (values: string[]) => {
  const m = new Map<string, number>()
  for (const v of values) m.set(v, (m.get(v) ?? 0) + 1)
  return m
}

export function genreItems(list: Book[]): FilterItem[] {
  const m = tally(list.map((b) => groupOf(b.genre)).filter(Boolean))
  const order = (g: string) => (GENRES.indexOf(g) + 1 || 99)
  return [...m].map(([value, count]) => ({ value, count, strong: genreName(value), soft: '' }))
    .sort((a, b) => order(a.value) - order(b.value))
}

export function authorItems(list: Book[]): FilterItem[] {
  const m = tally(list.flatMap(authorsOf))
  return [...m]
    .map(([value, count]) => {
      const { last, first } = splitName(value)
      return { value, count, strong: last, soft: first }
    })
    .sort((a, b) => a.strong.localeCompare(b.strong, 'ru') || a.soft.localeCompare(b.soft, 'ru'))
}

export const genres = computed(() => genreItems(books.value))
export const authors = computed(() => authorItems(books.value))

export const isFiltered = computed(() => !!(filter.genre || filter.author || filter.query.trim()))

export const canSpin = computed(() =>
  !isFiltered.value && !books.value.some((b) => b.status === 'now') && books.value.filter((b) => b.status === 'want').length > 1)

export function resetFilter() {
  Object.assign(filter, { genre: '', author: '', query: '' })
}

export const visible = computed(() => {
  const words = norm(filter.query).split(' ').filter(Boolean)
  return books.value.filter((b) => {
    if (filter.genre && groupOf(b.genre) !== filter.genre) return false
    if (filter.author && !authorsOf(b).includes(filter.author)) return false
    const text = norm(`${b.title} ${b.author}`)
    return words.every((w) => text.includes(w))
  })
})

export const bands = computed<Band[]>(() =>
  STATUSES.map((s) => ({
    id: s.id,
    books: visible.value.filter((b) => b.status === s.id).sort(byOrder),
  })),
)
