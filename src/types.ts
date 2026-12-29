export type Status = 'now' | 'want' | 'read'

export interface BookData {
  title: string
  author: string
  genre: string
  year: string
  about: string
  cover: string
}

export interface Book extends BookData {
  id: string
  status: Status
  movedAt: number
  updatedAt: number
  demo?: string
}

export type CoverBook = Pick<BookData, 'title' | 'author' | 'cover'> & Pick<Book, 'demo'>

export interface FoundBook extends BookData {
  key: string
  thumb: string
  fantlab?: number
  votes?: number
}

export interface FilterItem {
  value: string
  count: number
  strong: string
  soft: string
}

export interface Band {
  id: Status
  books: Book[]
}

export interface SyncChange {
  id: string
  updatedAt: number
  data: string | null
}

export interface SyncAnswer {
  account: string
  cursor: number
  more: boolean
  rows: SyncChange[]
}

export type Panel = { type: 'book'; id: string } | { type: 'add'; query: string } | { type: 'reel' }
