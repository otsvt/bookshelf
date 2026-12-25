import { computed, reactive, ref } from 'vue'
import { deleteBooks, loadBooks, onOutsideChange, saveBooks } from './storage.js'
import { authorsOf, norm, sameBook, splitName } from './text.js'
import { GENRES } from './genres.js'

export const STATUSES = [
  { id: 'now', name: 'Читаю', icon: 'book' },
  { id: 'want', name: 'Хочу прочитать', icon: 'mark' },
  { id: 'read', name: 'Прочитал', icon: 'check' },
]
export const statusName = (id) => STATUSES.find((s) => s.id === id)?.name

export const books = ref([])
export const ready = ref(false)
export const filter = reactive({ genre: '', author: '', query: '' })
export const toast = ref(null)

let timer
export function notify(text, undo) {
  clearTimeout(timer)
  toast.value = { text, undo, key: Date.now() }
  timer = setTimeout(() => (toast.value = null), undo ? 7000 : 4000)
}

const guard = (promise) =>
  promise.catch((e) => {
    console.error(e)
    notify('Не получилось сохранить: браузер не даёт записать данные')
  })

const refresh = async () => (books.value = await loadBooks())

export async function start() {
  try {
    await refresh()
    onOutsideChange(refresh)
  } catch (e) {
    console.error(e)
    notify('Браузер не даёт хранить данные. Возможно, это приватное окно')
  }
  ready.value = true
}

export const findSame = (b) => books.value.find((x) => sameBook(x, b))

export function addBook(data, status) {
  const now = Date.now()
  const book = { id: crypto.randomUUID(), ...data, status, movedAt: now, updatedAt: now }
  books.value.push(book)
  guard(saveBooks([book]))
  // Просим браузер не удалять полку, когда на диске кончается место.
  navigator.storage?.persist?.()
  return book
}

export function updateBook(id, patch) {
  const book = books.value.find((b) => b.id === id)
  if (!book) return
  Object.assign(book, patch, { updatedAt: Date.now() })
  guard(saveBooks([book]))
}

export function moveBook(id, status, { undo = false } = {}) {
  const book = books.value.find((b) => b.id === id)
  if (!book || book.status === status) return
  const before = { status: book.status, movedAt: book.movedAt }
  updateBook(id, { status, movedAt: Date.now() })
  if (undo) notify(`«${book.title}» теперь в «${statusName(status)}»`, () => updateBook(id, before))
}

export function removeBook(id) {
  const book = books.value.find((b) => b.id === id)
  if (!book) return
  books.value = books.value.filter((b) => b.id !== id)
  guard(deleteBooks([id]))
  notify(`«${book.title}» больше не на полке`, () => {
    books.value.push(book)
    guard(saveBooks([book]))
  })
}

/** Добавляет новые книги, а у знакомых оставляет ту версию, что изменена позже. */
export function mergeBooks(incoming) {
  const fresh = incoming.filter((b) => {
    const mine = books.value.find((x) => x.id === b.id)
    return mine ? b.updatedAt > mine.updatedAt : !findSame(b)
  })
  const ids = new Set(fresh.map((b) => b.id))
  books.value = [...books.value.filter((b) => !ids.has(b.id)), ...fresh]
  guard(saveBooks(fresh))
  return fresh.length
}

export const hasDemo = computed(() => books.value.some((b) => b.demo))

export async function addDemo() {
  const { demoBooks } = await import('../demo/index.js')
  mergeBooks(demoBooks())
}

export function removeDemo() {
  const ids = books.value.filter((b) => b.demo).map((b) => b.id)
  books.value = books.value.filter((b) => !b.demo)
  guard(deleteBooks(ids))
}

const tally = (values) => {
  const m = new Map()
  for (const v of values) m.set(v, (m.get(v) ?? 0) + 1)
  return m
}

export const genres = computed(() => {
  const m = tally(books.value.map((b) => b.genre).filter(Boolean))
  const order = (g) => (GENRES.indexOf(g) + 1 || 99)
  return [...m].map(([value, count]) => ({ value, count, strong: value, soft: '' }))
    .sort((a, b) => order(a.value) - order(b.value))
})

export const authors = computed(() => {
  const m = tally(books.value.flatMap(authorsOf))
  return [...m]
    .map(([value, count]) => {
      const { last, first } = splitName(value)
      return { value, count, strong: last, soft: first }
    })
    .sort((a, b) => a.strong.localeCompare(b.strong, 'ru') || a.soft.localeCompare(b.soft, 'ru'))
})

export const isFiltered = computed(() => !!(filter.genre || filter.author || filter.query.trim()))

export function resetFilter() {
  Object.assign(filter, { genre: '', author: '', query: '' })
}

export const visible = computed(() => {
  const words = norm(filter.query).split(' ').filter(Boolean)
  return books.value.filter((b) => {
    if (filter.genre && b.genre !== filter.genre) return false
    if (filter.author && !authorsOf(b).includes(filter.author)) return false
    const text = norm(`${b.title} ${b.author}`)
    return words.every((w) => text.includes(w))
  })
})

export const bands = computed(() =>
  STATUSES.map((s) => ({
    ...s,
    books: visible.value.filter((b) => b.status === s.id).sort((a, b) => b.movedAt - a.movedAt),
  })),
)
