import assert from 'node:assert/strict'
import test from 'node:test'
import { genreFromCategories, genreFromFantlab } from '../src/lib/genres.ts'
import type { FoundBook } from '../src/types.ts'
import { authorsOf, norm, plural, sameBook, splitName } from '../src/lib/text.ts'
import { merge, rank, relevant, searchCatalogs } from '../src/lib/search.ts'
import { GENRES } from '../src/lib/genres.ts'
import { GENRES_EN, messages } from '../src/lib/i18n.ts'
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
