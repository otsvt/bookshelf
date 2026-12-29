import type { Book, Status } from '../types.ts'

export const safeCover = (s: unknown) =>
  typeof s === 'string' && /^(https:\/\/|data:image\/(jpeg|png|webp);)/.test(s) ? s : ''

const str = (v: unknown, max: number) => (typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, max) : '')

export function cleanBook(value: unknown): Book | null {
  if (value === null || typeof value !== 'object') return null
  const b = value as Partial<Record<keyof Book, unknown>>
  if (!str(b.title, 300).trim() || !['now', 'want', 'read'].includes(str(b.status, 10))) return null
  return {
    id: str(b.id, 64) || crypto.randomUUID(),
    title: str(b.title, 300),
    author: str(b.author, 300),
    year: str(b.year, 10),
    about: str(b.about, 10000),
    genre: str(b.genre, 60),
    cover: safeCover(b.cover),
    status: b.status as Status,
    movedAt: Number(b.movedAt) || Date.now(),
    updatedAt: Math.trunc(Number(b.updatedAt)) || Date.now(),
    ...(b.demo ? { demo: str(b.demo, 30) } : {}),
  }
}

export const stamp = (last = 0) => Math.max(Date.now(), last + 1)
