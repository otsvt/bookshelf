import type { BookData } from '../types.ts'

const PARTICLES = new Set(['ле', 'ла', 'де', 'ди', 'да', 'дю', 'ван', 'фон', 'дер', 'ден', 'дель', 'le', 'la', 'de', 'di', 'du', 'van', 'von', 'der'])

export function splitName(name: string) {
  const words = name.trim().split(/\s+/)
  let i = words.length - 1
  while (i > 1 && PARTICLES.has(words[i - 1].toLowerCase())) i--
  return { last: words.slice(i).join(' '), first: words.slice(0, i).join(' ') }
}

export const authorsOf = (book: Pick<BookData, 'author'>) =>
  book.author.split(',').map((s) => s.trim()).filter(Boolean)

export const norm = (s: string) =>
  s.toLowerCase().replaceAll('ё', 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

type Named = Pick<BookData, 'title' | 'author'>

export const sameBook = (a: Named, b: Named) => norm(a.title) === norm(b.title) && norm(a.author) === norm(b.author)

export function plain(s?: string | null) {
  if (!s) return ''
  const doc = new DOMParser().parseFromString(s.replace(/<br\s*\/?>|<\/p>/gi, '\n'), 'text/html')
  return doc.body.textContent
    .replace(/\[\/?[a-z*]+(=[^\]]*)?\]/gi, '')
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim()
}

export function plural(n: number, one: string, few: string, many: string) {
  const a = n % 10, b = n % 100
  if (a === 1 && b !== 11) return one
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few
  return many
}

export function hash(s: string) {
  let h = 7
  for (const c of s) h = (h * 31 + c.codePointAt(0)!) >>> 0
  return h
}

export const langOf = (book: Named) => (/[а-яё]/i.test(`${book.title}${book.author}`) ? 'ru' : undefined)
