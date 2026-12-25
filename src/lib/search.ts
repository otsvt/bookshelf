import type { GoogleAnswer } from '../../worker/google.ts'
import type { BookData, FoundBook } from '../types.ts'
import { genreFromCategories, genreFromFantlab, type FantlabGenres } from './genres.ts'
import { authorsOf, norm, plain } from './text.ts'

interface FantlabMatch {
  work_id: number
  rusname?: string
  all_autor_rusname?: string
  name_show_im: string
  year?: number
  markcount?: number
  pic_edition_id?: number
  pic_edition_id_auto?: number
}
interface FantlabEdition {
  edition_name?: string
  creators?: { authors?: { name: string }[] }
  description?: string
  image?: string
  year?: number
}
interface FantlabWork extends FantlabGenres {
  editions_blocks?: Record<
    string,
    { list?: { edition_id: number; name: string; year: number; lang_code: string; pic_num?: number }[] }
  > | null
}
interface OpenLibraryBook {
  key: string
  title: string
  author_name?: string[]
  cover_i?: number
  subject?: string[]
  first_publish_year?: number
}

const FL = 'https://api.fantlab.ru'
const flCover = (id?: number, size = 'big') => (id ? `https://fantlab.ru/images/editions/${size}/${id}` : '')
const olCover = (id?: number, size = 'L') => (id ? `https://covers.openlibrary.org/b/id/${id}-${size}.jpg` : '')

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function get<T>(url: string, signal?: AbortSignal): Promise<T> {
  const timeout = AbortSignal.timeout(12000)
  const res = await fetch(url, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

let queue: Promise<unknown> = Promise.resolve()
function fl<T>(path: string, signal?: AbortSignal): Promise<T> {
  const job = queue.then(async () => {
    signal?.throwIfAborted()
    try {
      return await get<T>(FL + path, signal)
    } catch (e) {
      if (signal?.aborted) throw e
      await wait(1300)
      return get<T>(FL + path, signal)
    }
  })
  queue = job.catch(() => {}).then(() => wait(signal?.aborted ? 0 : 350))
  return job
}

const BOOK_KINDS = /роман|повест|сборник|цикл|документальн|монограф|антолог|пьес|поэм|сказк|эпопе|комикс|манга|энциклопед|учебн/i

interface Page {
  books: FoundBook[]
  more: boolean
}
type NextPage = () => Promise<Page>

function fantlabPages(q: string, signal: AbortSignal): NextPage {
  let page = 1
  return async () => {
    const { matches = [] } = await fl<{ matches?: FantlabMatch[] }>(`/search-works?q=${encodeURIComponent(q)}&page=${page}`, signal)
    page++
    return { books: toBooks(matches), more: matches.length === 25 }
  }
}

const toBooks = (matches: FantlabMatch[]): FoundBook[] =>
  matches
    .filter((m) => m.rusname && m.all_autor_rusname && BOOK_KINDS.test(m.name_show_im))
    .map((m) => {
      const pic = m.pic_edition_id || m.pic_edition_id_auto
      return {
        key: `fl${m.work_id}`,
        fantlab: m.work_id,
        title: m.rusname ?? '',
        author: m.all_autor_rusname ?? '',
        year: String(m.year || ''),
        about: '',
        genre: '',
        votes: m.markcount ?? 0,
        cover: flCover(pic),
        thumb: flCover(pic, 'small'),
      }
    })

async function fantlabIsbn(isbn: string, signal: AbortSignal): Promise<FoundBook[]> {
  const { matches = [] } = await fl<{ matches?: { edition_id: number }[] }>(`/search-editions?q=${isbn}`, signal)
  return Promise.all(
    matches.slice(0, 3).map(async (m) => {
      const e = await fl<FantlabEdition>(`/edition/${m.edition_id}`, signal)
      const pic = e.image ? m.edition_id : 0
      return {
        key: `fe${m.edition_id}`,
        title: plain(e.edition_name),
        author: (e.creators?.authors ?? []).map((a) => a.name).join(', '),
        year: String(e.year || ''),
        about: plain(e.description),
        cover: flCover(pic),
        thumb: flCover(pic, 'small'),
        genre: '',
      }
    }),
  )
}

async function openLibrary(q: string, signal: AbortSignal, page = 1): Promise<Page> {
  const fields = 'key,title,author_name,cover_i,subject,first_publish_year'
  const { docs = [] } = await get<{ docs?: OpenLibraryBook[] }>(`https://openlibrary.org/search.json?limit=20&page=${page}&fields=${fields}&q=${encodeURIComponent(q)}`, signal)
  const books = docs
    .filter((d) => d.author_name?.length)
    .map((d) => ({
      key: `ol${d.key}`,
      title: d.title,
      author: (d.author_name ?? []).slice(0, 2).join(', '),
      year: String(d.first_publish_year || ''),
      about: '',
      cover: olCover(d.cover_i),
      thumb: olCover(d.cover_i, 'M'),
      genre: genreFromCategories(d.subject ?? [], d.title),
    }))
  return { books, more: docs.length === 20 }
}

function openLibraryPages(q: string, signal: AbortSignal): NextPage {
  let page = 1
  return async () => {
    const found = await openLibrary(q, signal, page)
    page++
    return found
  }
}

async function google(q: string, signal: AbortSignal, page = 0): Promise<FoundBook[]> {
  const { items = [] } = await get<GoogleAnswer>(`/api/google?q=${encodeURIComponent(q)}&page=${page}`, signal)
  return items
    .filter((v) => v.title)
    .map((v) => {
      const cover = v.cover.replace(/^http:/, 'https:').replace('&edge=curl', '')
      return {
        key: `gb${v.id}`,
        title: v.title,
        author: v.authors.slice(0, 2).join(', '),
        year: v.year,
        about: plain(v.about),
        cover,
        thumb: cover,
        genre: genreFromCategories(v.categories, v.title),
      }
    })
}

const GOOGLE_PAGES = 10

function googlePages(q: string, signal: AbortSignal): NextPage {
  let page = 0
  let byAuthor = false
  let closeMatches = false
  return async () => {
    const books = await google(byAuthor ? `inauthor:"${q.replaceAll('"', '')}"` : q, signal, page)
    page++
    if (byAuthor) {
      if (books.length || page > 1) return { books, more: books.length > 0 && page < GOOGLE_PAGES }
      byAuthor = false
      return { books, more: closeMatches }
    }
    closeMatches = books.filter((b) => relevant(b, q)).length * 2 >= books.length && books.length > 0
    if (page === 1 && books.filter((b) => matchShare({ title: '', author: b.author }, q) === 1).length > 2) {
      byAuthor = true
      page = 0
      return { books, more: true }
    }
    return { books, more: closeMatches && page < GOOGLE_PAGES }
  }
}

const stem = (w: string) => w.slice(0, Math.max(3, w.length - 2))
const wordsOf = (s: string) => norm(s).split(' ').filter((w) => w.length > 2)

type Named = Pick<BookData, 'title' | 'author'>

function matchShare(book: Named, q: string) {
  const words = wordsOf(q)
  if (!words.length) return 1
  const text = norm(`${book.title} ${book.author}`)
  return words.filter((w) => text.includes(stem(w))).length / words.length
}

export function relevant(book: Named, q: string) {
  if (matchShare(book, q) >= 0.66) return true
  const title = wordsOf(book.title)
  return title.length > 0 && title.every((w) => norm(q).includes(stem(w)))
}

export function rank<T extends Named & Pick<FoundBook, 'cover' | 'votes'>>(books: T[], q: string) {
  const score = (b: T) => matchShare(b, q) * 100 + (b.cover ? 2 : 0) + (b.author ? 1 : 0)
  return books.map((b) => [score(b), b] as const).sort((a, b) => b[0] - a[0] || (b[1].votes ?? 0) - (a[1].votes ?? 0)).map(([, b]) => b)
}

const surnames = (book: Named) => authorsOf(book).map((a) => norm(a).split(' ').at(-1))

function sameWork(a: Named, b: Named) {
  if (norm(a.title) !== norm(b.title)) return false
  return norm(a.author) === norm(b.author) || surnames(a).some((s) => surnames(b).includes(s))
}

export function merge(lists: FoundBook[][]) {
  const out: FoundBook[] = []
  for (const b of lists.flat()) {
    const twin = out.find((o) => sameWork(o, b))
    if (!twin) out.push({ ...b })
    else for (const k of ['cover', 'thumb', 'about', 'year', 'genre'] as const) twin[k] ||= b[k]
  }
  return out
}

interface Source {
  next: NextPage
  first: number
  then: number
  done: boolean
  failed: boolean
}

export function searchCatalogs(q: string, signal: AbortSignal) {
  const digits = q.replace(/[\s-]/g, '')
  const isbn = /^(\d{13}|\d{9}[\dXxХх])$/.test(digits) ? digits : ''
  const source = (next: NextPage, first = 1, then = 1): Source => ({ next, first, then, done: false, failed: false })
  const once = (load: () => Promise<FoundBook[]>) => source(async () => ({ books: await load(), more: false }))
  const sources = isbn
    ? [
        once(() => fantlabIsbn(isbn, signal)),
        once(() => google(`isbn:${isbn}`, signal)),
        once(async () => (await openLibrary(`isbn:${isbn}`, signal)).books),
      ]
    : [
        source(fantlabPages(q, signal), ({ 1: 3, 2: 2 } as Record<number, number>)[q.split(/\s+/).length] ?? 1, 2),
        source(googlePages(q, signal)),
        source(openLibraryPages(q, signal)),
      ]
  let shown: FoundBook[] = []

  async function round(step: 'first' | 'then', onUpdate?: (found: FoundBook[]) => void) {
    const lists: FoundBook[][] = sources.map(() => [])
    const found = () => rank(merge(lists), isbn ? '' : q)
    await Promise.all(
      sources.map(async (s, i) => {
        for (let n = 0; n < s[step] && !s.done; n++) {
          try {
            const { books, more } = await s.next()
            if (signal.aborted) return
            s.failed = false
            s.done = !more
            lists[i]!.push(...(isbn ? books : books.filter((b) => relevant(b, q))))
            onUpdate?.(found())
          } catch {
            s.failed = true
            return
          }
        }
      }),
    )
    return found()
  }

  return {
    async start(onUpdate: (found: FoundBook[]) => void) {
      shown = await round('first', onUpdate)
      return { failed: sources.filter((s) => s.failed).length > 1 }
    },
    async more() {
      const before = shown.length
      for (let n = 0; n < 3 && shown.length === before; n++) {
        const left = sources.filter((s) => !s.done)
        if (!left.length) break
        shown = merge([shown, await round('then')])
        if (signal.aborted || left.every((s) => s.failed)) break
      }
      const left = sources.filter((s) => !s.done)
      const added = shown.length > before
      return { found: shown, failed: !added && left.some((s) => s.failed), end: !left.length || !added }
    },
  }
}

export async function details(found: FoundBook): Promise<BookData> {
  const { title, author, year, about, genre, cover } = found
  const book = { title, author, year, about, genre, cover }
  if (!found.fantlab) return book
  try {
    const work = await fl<FantlabWork>(`/work/${found.fantlab}/extended`)
    book.genre = genreFromFantlab(work)
    book.about ||= plain(work.work_description)
    book.cover ||= flCover(bestEdition(work))
  } catch {
  }
  return book
}

function bestEdition(work: FantlabWork) {
  const all = Object.values(work.editions_blocks ?? {}).flatMap((b) => b.list ?? [])
  return all
    .filter((e) => e.pic_num && e.lang_code === 'ru' && norm(e.name) === norm(work.work_name ?? ''))
    .sort((a, b) => b.year - a.year)[0]?.edition_id
}
