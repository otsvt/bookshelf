import { genreFromCategories, genreFromFantlab } from './genres.js'
import { norm, plain, sameBook } from './text.js'

const FL = 'https://api.fantlab.ru'
const flCover = (id, size = 'big') => (id ? `https://fantlab.ru/images/editions/${size}/${id}` : '')
const olCover = (id, size = 'L') => (id ? `https://covers.openlibrary.org/b/id/${id}-${size}.jpg` : '')

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

async function get(url, signal) {
  const res = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(12000)].filter(Boolean)) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

// ФантЛаб не любит частых запросов: отвечает отказом, который браузер видит как обрыв связи.
// Поэтому запросы идут по одному с паузой, а неудачный повторяется один раз.
let queue = Promise.resolve()
function fl(path, signal) {
  const job = queue.then(async () => {
    signal?.throwIfAborted()
    try {
      return await get(FL + path, signal)
    } catch (e) {
      if (signal?.aborted) throw e
      await wait(1300)
      return get(FL + path, signal)
    }
  })
  queue = job.catch(() => {}).then(() => wait(signal?.aborted ? 0 : 350))
  return job
}

// Статьи, рецензии и отдельные стихи на полку не ставят.
const BOOK_KINDS = /роман|повест|сборник|цикл|документальн|монограф|антолог|пьес|поэм|сказк|эпопе|комикс|манга|энциклопед|учебн/i

async function fantlab(q, signal, push) {
  // На запрос из одного автора первые страницы занимают статьи о нём, а его книги идут дальше.
  const pages = { 1: 3, 2: 2 }[q.split(/\s+/).length] ?? 1
  const all = []
  for (let page = 1; page <= pages; page++) {
    try {
      const { matches = [] } = await fl(`/search-works?q=${encodeURIComponent(q)}&page=${page}`, signal)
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

const toBooks = (matches) =>
  matches
    .filter((m) => m.rusname && m.all_autor_rusname && BOOK_KINDS.test(m.name_show_im))
    .map((m) => {
      const pic = m.pic_edition_id || m.pic_edition_id_auto
      return {
        key: `fl${m.work_id}`,
        fantlab: m.work_id,
        title: m.rusname,
        author: m.all_autor_rusname,
        year: m.year || '',
        cover: flCover(pic),
        thumb: flCover(pic, 'small'),
        weight: m.markcount ?? 0,
      }
    })
    .sort((a, b) => b.weight - a.weight)

async function fantlabIsbn(isbn, signal) {
  const { matches = [] } = await fl(`/search-editions?q=${isbn}`, signal)
  return Promise.all(
    matches.slice(0, 3).map(async (m) => {
      const e = await fl(`/edition/${m.edition_id}`, signal)
      const pic = e.image ? m.edition_id : 0
      return {
        key: `fe${m.edition_id}`,
        title: plain(e.edition_name),
        author: (e.creators?.authors ?? []).map((a) => a.name).join(', '),
        year: e.year || '',
        about: plain(e.description),
        cover: flCover(pic),
        thumb: flCover(pic, 'small'),
        genre: '',
      }
    }),
  )
}

async function openLibrary(q, signal) {
  const fields = 'key,title,author_name,cover_i,subject,first_publish_year'
  const { docs = [] } = await get(`https://openlibrary.org/search.json?limit=8&fields=${fields}&q=${encodeURIComponent(q)}`, signal)
  return docs
    .filter((d) => d.author_name?.length)
    .map((d) => ({
      key: `ol${d.key}`,
      title: d.title,
      author: d.author_name.slice(0, 2).join(', '),
      year: d.first_publish_year || '',
      cover: olCover(d.cover_i),
      thumb: olCover(d.cover_i, 'M'),
      genre: genreFromCategories(d.subject ?? [], d.title),
    }))
}

async function google(q, signal) {
  const { items = [] } = await get(`/api/google?q=${encodeURIComponent(q)}`, signal)
  return items
    .filter((v) => v.title && v.authors.length)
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

/** Каталоги любят отвечать не на то. Оставляем книги, где нашлась хотя бы половина слов запроса. */
export function relevant(book, q) {
  const stem = (w) => w.slice(0, Math.max(3, w.length - 2))
  const words = norm(q).split(' ').filter((w) => w.length > 2)
  if (!words.length) return true
  const text = norm(`${book.title} ${book.author}`)
  return words.filter((w) => text.includes(stem(w))).length * 2 >= words.length
}

/** Одна и та же книга из разных каталогов: дополняем первую находку данными остальных. */
export function merge(lists) {
  const out = []
  for (const b of lists.flat()) {
    const twin = out.find((o) => sameBook(o, b))
    if (!twin) out.push({ ...b })
    else for (const k of ['cover', 'thumb', 'about', 'year', 'genre']) twin[k] ||= b[k]
  }
  return out
}

/** Каталоги отвечают с разной скоростью, поэтому находки отдаются по мере поступления. */
export async function searchCatalogs(q, signal, onUpdate) {
  const digits = q.replace(/[\s-]/g, '')
  const isbn = /^(\d{13}|\d{9}[\dXxХх])$/.test(digits) ? digits : ''
  const lists = [[], [], []]
  const push = (i) => (found) => {
    if (signal.aborted) return
    lists[i] = isbn ? found : found.filter((b) => relevant(b, q))
    onUpdate(merge(lists).slice(0, 24))
  }
  const sources = isbn
    ? [fantlabIsbn(isbn, signal), google(`isbn:${isbn}`, signal), openLibrary(`isbn:${isbn}`, signal)]
    : [fantlab(q, signal, push(0)), google(q, signal), openLibrary(q, signal)]

  const results = await Promise.allSettled(sources.map((source, i) => source.then(push(i))))
  const failed = results.filter((r) => r.status === 'rejected').length
  return { failed: failed > 1 }
}

/** Перед тем как поставить книгу на полку, добираем описание, жанр и обложку. */
export async function details(found) {
  const book = {
    title: found.title,
    author: found.author,
    year: found.year || '',
    about: found.about || '',
    genre: found.genre || '',
    cover: found.cover || '',
  }
  if (!found.fantlab) return book
  try {
    const work = await fl(`/work/${found.fantlab}/extended`)
    book.genre = genreFromFantlab(work)
    book.about ||= plain(work.work_description)
    book.cover ||= flCover(bestEdition(work))
  } catch {
    // Каталог не ответил: книга встанет с тем, что уже известно.
  }
  return book
}

function bestEdition(work) {
  const all = Object.values(work.editions_blocks ?? {}).flatMap((b) => b.list ?? [])
  return all
    .filter((e) => e.pic_num && e.lang_code === 'ru' && norm(e.name) === norm(work.work_name))
    .sort((a, b) => b.year - a.year)[0]?.edition_id
}
