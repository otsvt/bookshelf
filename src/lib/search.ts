import type { GoogleAnswer } from '../../worker/google.ts'
import type { BookData, FoundBook } from '../types.ts'
import { genreFromCategories, genreFromFantlab, type FantlabGenres } from './genres.ts'
import { norm, plain, sameBook } from './text.ts'

// The parts of the catalog answers used here.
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

// FantLab dislikes frequent requests: it refuses them in a way the browser sees as a network failure.
// So requests go one at a time with a pause, and a failed one is retried once.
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

// Articles, reviews and single poems do not belong on a shelf.
const BOOK_KINDS = /роман|повест|сборник|цикл|документальн|монограф|антолог|пьес|поэм|сказк|эпопе|комикс|манга|энциклопед|учебн/i

async function fantlab(q: string, signal: AbortSignal, push: (found: FoundBook[]) => void) {
  // For an author-only query the first pages are filled with articles about the author; the books come later.
  const pages = ({ 1: 3, 2: 2 } as Record<number, number>)[q.split(/\s+/).length] ?? 1
  const all: FantlabMatch[] = []
  for (let page = 1; page <= pages; page++) {
    try {
      const { matches = [] } = await fl<{ matches?: FantlabMatch[] }>(`/search-works?q=${encodeURIComponent(q)}&page=${page}`, signal)
      all.push(...matches)
      if (matches.length < 25) break
      if (page < pages) push(toBooks(all))
    } catch (e) {
      if (!all.length) throw e
      break
    }
  }
  return toBooks(all)
}

const toBooks = (matches: FantlabMatch[]): FoundBook[] =>
  matches
    .filter((m) => m.rusname && m.all_autor_rusname && BOOK_KINDS.test(m.name_show_im))
    .sort((a, b) => (b.markcount ?? 0) - (a.markcount ?? 0))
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

async function openLibrary(q: string, signal: AbortSignal): Promise<FoundBook[]> {
  const fields = 'key,title,author_name,cover_i,subject,first_publish_year'
  const { docs = [] } = await get<{ docs?: OpenLibraryBook[] }>(`https://openlibrary.org/search.json?limit=8&fields=${fields}&q=${encodeURIComponent(q)}`, signal)
  return docs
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
}

async function google(q: string, signal: AbortSignal): Promise<FoundBook[]> {
  const { items = [] } = await get<GoogleAnswer>(`/api/google?q=${encodeURIComponent(q)}`, signal)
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

const stem = (w: string) => w.slice(0, Math.max(3, w.length - 2))
const wordsOf = (s: string) => norm(s).split(' ').filter((w) => w.length > 2)

type Named = Pick<BookData, 'title' | 'author'>

/** Share of the query words found in the title and author, from 0 to 1. */
function matchShare(book: Named, q: string) {
  const words = wordsOf(q)
  if (!words.length) return 1
  const text = norm(`${book.title} ${book.author}`)
  return words.filter((w) => text.includes(stem(w))).length / words.length
}

/**
 * Catalogs often return unrelated books. Keep those matching two thirds of the query words.
 * A title fully named in the query is kept too: the author may be spelled in another alphabet there.
 */
export function relevant(book: Named, q: string) {
  if (matchShare(book, q) >= 0.66) return true
  const title = wordsOf(book.title)
  return title.length > 0 && title.every((w) => norm(q).includes(stem(w)))
}

/** Better matches first, then books with a cover, then books with an author. Otherwise catalog order stays. */
export function rank<T extends Named & Pick<BookData, 'cover'>>(books: T[], q: string) {
  const score = (b: T) => matchShare(b, q) * 100 + (b.cover ? 2 : 0) + (b.author ? 1 : 0)
  return books.map((b) => [score(b), b] as const).sort((a, b) => b[0] - a[0]).map(([, b]) => b)
}

/** The same book from several catalogs: fill the first match in with data from the others. */
export function merge(lists: FoundBook[][]) {
  const out: FoundBook[] = []
  for (const b of lists.flat()) {
    const twin = out.find((o) => sameBook(o, b))
    if (!twin) out.push({ ...b })
    else for (const k of ['cover', 'thumb', 'about', 'year', 'genre'] as const) twin[k] ||= b[k]
  }
  return out
}

/** Catalogs answer at different speeds, so results are passed on as they arrive. */
export async function searchCatalogs(q: string, signal: AbortSignal, onUpdate: (found: FoundBook[]) => void) {
  const digits = q.replace(/[\s-]/g, '')
  const isbn = /^(\d{13}|\d{9}[\dXxХх])$/.test(digits) ? digits : ''
  const lists: FoundBook[][] = [[], [], []]
  const push = (i: number) => (found: FoundBook[]) => {
    if (signal.aborted) return
    lists[i] = isbn ? found : found.filter((b) => relevant(b, q))
    onUpdate(rank(merge(lists), isbn ? '' : q).slice(0, 24))
  }
  const sources = isbn
    ? [fantlabIsbn(isbn, signal), google(`isbn:${isbn}`, signal), openLibrary(`isbn:${isbn}`, signal)]
    : [fantlab(q, signal, push(0)), google(q, signal), openLibrary(q, signal)]

  const results = await Promise.allSettled(sources.map((source, i) => source.then(push(i))))
  const failed = results.filter((r) => r.status === 'rejected').length
  return { failed: failed > 1 }
}

/** Before a book goes on the shelf, fetch its description, genre and cover. */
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
    // The catalog did not answer: the book is added with what is already known.
  }
  return book
}

function bestEdition(work: FantlabWork) {
  const all = Object.values(work.editions_blocks ?? {}).flatMap((b) => b.list ?? [])
  return all
    .filter((e) => e.pic_num && e.lang_code === 'ru' && norm(e.name) === norm(work.work_name ?? ''))
    .sort((a, b) => b.year - a.year)[0]?.edition_id
}
