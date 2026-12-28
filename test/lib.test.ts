import assert from 'node:assert/strict'
import test from 'node:test'
import { genreFromCategories, genreFromFantlab } from '../src/lib/genres.ts'
import type { FoundBook } from '../src/types.ts'
import { authorsOf, norm, plural, sameBook, splitName } from '../src/lib/text.ts'
import { merge, rank, relevant, searchCatalogs } from '../src/lib/search.ts'
import { byOrder, reorder } from '../src/lib/order.ts'
import { choose, idle, spinTo } from '../src/lib/reel.ts'
import { GENRES, groupOf } from '../src/lib/genres.ts'
import { GENRES_EN, genreName, messages } from '../src/lib/i18n.ts'
import { googleSearch } from '../worker/google.ts'

const found = (title: string, author: string, cover: string): FoundBook =>
  ({ key: title, title, author, cover, thumb: cover, year: '', about: '', genre: '' })

test('surnames with particles', () => {
  assert.deepEqual(splitName('Урсула Ле Гуин'), { last: 'Ле Гуин', first: 'Урсула' })
  assert.deepEqual(splitName('Хосе Ортега-и-Гассет'), { last: 'Ортега-и-Гассет', first: 'Хосе' })
  assert.deepEqual(splitName('Гомер'), { last: 'Гомер', first: '' })
})
test('book comparison ignores ё, case and punctuation', () => {
  assert.equal(norm('Обделённые!'), 'обделенные')
  assert.ok(sameBook({ title: 'Луна — суровая хозяйка', author: 'А' }, { title: 'луна суровая хозяйка', author: 'а' }))
  assert.deepEqual(authorsOf({ author: 'А Б, В Г' }), ['А Б', 'В Г'])
})
test('Russian plurals', () => assert.deepEqual([1, 3, 11, 25].map((n) => plural(n, 'а', 'б', 'в')), ['а', 'б', 'в', 'в']))
test('the reel stops on the chosen book', () => {
  for (const pool of [['a', 'b'], ['a', 'b', 'c', 'd', 'e']]) {
    let { strip, at } = idle(pool)
    let last = ''
    for (let i = 0; i < 200; i++) {
      const seen = strip[at]
      const book = choose(pool, last)
      assert.notEqual(book, last)
      const next = spinTo(strip, at, pool, book)
      assert.equal(next.strip[next.from], seen)
      assert.equal(next.strip[next.to]?.item, book)
      assert.notEqual(next.strip[next.to - 1]?.item, book)
      assert.equal(next.strip.length, next.to + 7)
      ;({ strip } = next)
      at = next.to
      last = book
    }
  }
  const counts = new Map<string, number>()
  for (let i = 0; i < 4000; i++) { const b = choose(['a', 'b', 'c', 'd']); counts.set(b, (counts.get(b) ?? 0) + 1) }
  for (const n of counts.values()) assert.ok(n > 850 && n < 1150)
})

test('genres are reduced to a short list', () => {
  const votes = (label: string) => ({ classificatory: { genre_group: [{ genre_group_id: 1, genre: [{ label, percent: 1 }] }] } })
  assert.equal(genreFromFantlab(votes('Фантастика')), 'Фантастика')
  assert.equal(genreFromFantlab(votes('Реализм')), 'Проза')
  assert.equal(genreFromFantlab({ work_type: 'Сборник', classificatory: null }), 'Проза')
  assert.equal(genreFromFantlab({ work_type: 'Документальное произведение', work_name: 'Восстание масс' }), 'Нон-фикшн')
  assert.equal(genreFromCategories(['Business & Economics']), 'Экономика')
  assert.equal(genreFromCategories(['Political Science']), 'Политика')
  assert.equal(genreFromCategories(['либерализм', 'либертарианство']), 'Политика')
  assert.equal(genreFromCategories(['Fiction']), 'Проза')
  assert.equal(genreFromCategories([], 'Экономика за один урок'), 'Экономика')
  assert.equal(genreFromCategories([], 'Чемодан'), '')
})
test('unrelated results are dropped and duplicates merged', () => {
  assert.ok(!relevant({ title: 'Нацистские врачи', author: 'Х' }, 'Анатомия государства'))
  assert.ok(relevant({ title: 'Чемодан', author: 'Сергей Довлатов' }, 'довлатова чемодан'))
  assert.ok(!relevant({ title: 'Уроки сельской экономики', author: 'К' }, 'Анатомия государства'))
  assert.ok(!relevant({ title: 'Русское государственное право', author: 'К' }, 'Анатомия государства'))
  assert.ok(relevant({ title: 'Заповедник', author: 'Sergei Dovlatov' }, 'Довлатов Заповедник'))
  const [b, ...rest] = merge([[found('Зона', 'Д', '')], [found('зона', 'д', 'x')]])
  assert.equal(rest.length, 0)
  assert.equal(b?.cover, 'x')
})
test('better matches come first, then covers, then known authors', () => {
  const books = [
    { title: 'Дорога к свободе', author: 'Б', cover: 'x' },
    { title: 'Дорога к рабству', author: '', cover: '' },
    { title: 'Дорога к рабству', author: 'Хайек', cover: '' },
    { title: 'Дорога к рабству', author: 'Хайек', cover: 'x' },
  ]
  assert.deepEqual(rank(books, 'дорога к рабству'), [books[3], books[2], books[1], books[0]])
})
test('Google is silently off without a key, other sites are refused', async () => {
  const ask = (h: Record<string, string>) => googleSearch(new Request('http://x/api/google?q=a', { headers: h }), '')
  assert.deepEqual(await (await ask({})).json(), { items: [], disabled: true })
  assert.equal((await ask({ 'sec-fetch-site': 'cross-site' })).status, 403)
})
test('both languages are fully translated', () => {
  assert.deepEqual(Object.keys(messages.en).sort(), Object.keys(messages.ru).sort())
  assert.deepEqual(Object.keys(GENRES_EN).sort(), [...GENRES].sort())
  assert.equal(groupOf('Фэнтези'), 'Фантастика')
  assert.equal(genreName('Фэнтези'), genreName('Фантастика'))
})
test('more books are appended without moving or repeating the shown ones', async (t) => {
  const asked: string[] = []
  t.mock.method(globalThis, 'fetch', async (input: string) => {
    const url = new URL(input, 'http://x')
    asked.push(url.search)
    if (url.pathname !== '/api/google') return Response.json({})
    const byAuthor = url.searchParams.get('q')?.startsWith('inauthor:')
    const page = Number(url.searchParams.get('page'))
    const titles = byAuthor ? [['Книга 1', 'Книга 4'], ['Книга 5'], []][page] : ['Книга 1', 'Книга 2', 'Книга 3']
    const items = titles?.map((title) => ({ id: title + byAuthor, title, authors: [byAuthor ? 'Виктор О. Пелевин' : 'Виктор Пелевин'], year: '', about: '', categories: [], cover: '' }))
    return Response.json({ items })
  })
  const search = searchCatalogs('пелевин', new AbortController().signal)
  await search.start(() => {})
  const titles = async () => {
    const { found, end } = await search.more()
    return [found.map((b) => b.title.slice(-1)).join(''), end]
  }
  assert.deepEqual(await titles(), ['1234', false])
  assert.deepEqual(await titles(), ['12345', false])
  assert.deepEqual(await titles(), ['12345', true])
  const sent = asked.length
  await search.more()
  assert.equal(asked.length, sent)
})
test('a dropped book lands next to its new neighbour, hidden books stay put', () => {
  const band = [{ id: 'a', movedAt: 40 }, { id: 'b', movedAt: 30 }, { id: 'c', movedAt: 30 }, { id: 'd', movedAt: 10 }]
  const after = (id: string, slot: { before: string; after: string }, list = band) => {
    const places = reorder(list, id, slot, 100)
    const all = list.some((b) => b.id === id) ? list : [...list, { id, movedAt: 0 }]
    return all.map((b) => ({ ...b, movedAt: places.get(b.id) ?? b.movedAt })).sort(byOrder).map((b) => b.id).join('')
  }
  assert.equal(after('d', { before: 'a', after: '' }), 'dabc')
  assert.equal(after('a', { before: '', after: 'd' }), 'bcda')
  assert.equal(after('d', { before: 'c', after: 'a' }), 'abdc')
  assert.equal(after('x', { before: 'b', after: 'a' }), 'axbcd')
  assert.equal(after('x', { before: '', after: '' }), 'xabcd')
  let list = band
  for (let i = 0; i < 200; i++) {
    const id = i % 2 ? 'c' : 'd'
    const places = reorder(list, id, { before: 'b', after: 'a' }, 100)
    list = list.map((b) => ({ ...b, movedAt: places.get(b.id) ?? b.movedAt }))
    const ids = [...list].sort(byOrder).map((b) => b.id)
    assert.equal(ids.indexOf(id) + 1, ids.indexOf('b'))
  }
})
