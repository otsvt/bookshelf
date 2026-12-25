const PARTICLES = new Set(['ле', 'ла', 'де', 'ди', 'да', 'дю', 'ван', 'фон', 'дер', 'ден', 'дель', 'le', 'la', 'de', 'di', 'du', 'van', 'von', 'der'])

/** «Урсула Ле Гуин» → { last: 'Ле Гуин', first: 'Урсула' } */
export function splitName(name) {
  const words = name.trim().split(/\s+/)
  let i = words.length - 1
  while (i > 1 && PARTICLES.has(words[i - 1].toLowerCase())) i--
  return { last: words.slice(i).join(' '), first: words.slice(0, i).join(' ') }
}

export const authorsOf = (book) =>
  (book.author ?? '').split(',').map((s) => s.trim()).filter(Boolean)

export const norm = (s) =>
  (s ?? '').toLowerCase().replaceAll('ё', 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

export const sameBook = (a, b) => norm(a.title) === norm(b.title) && norm(a.author) === norm(b.author)

/** Описания из каталогов приходят с HTML и BB-кодами: оставляем только текст. */
export function plain(s) {
  if (!s) return ''
  const doc = new DOMParser().parseFromString(s.replace(/<br\s*\/?>|<\/p>/gi, '\n'), 'text/html')
  return doc.body.textContent
    .replace(/\[\/?[a-z*]+(=[^\]]*)?\]/gi, '')
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim()
}

export function plural(n, one, few, many) {
  const a = n % 10, b = n % 100
  if (a === 1 && b !== 11) return one
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few
  return many
}

export function hash(s) {
  let h = 7
  for (const c of s) h = (h * 31 + c.codePointAt(0)) >>> 0
  return h
}

/**
 * Без пометки языка шрифт заголовков рисует кириллицу болгарскими формами букв.
 * Помечаем сами книги, а не страницу: интерфейс может быть на английском.
 */
export const langOf = (book) => (/[а-яё]/i.test(`${book.title}${book.author}`) ? 'ru' : null)
