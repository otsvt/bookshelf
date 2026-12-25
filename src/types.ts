export type Status = 'now' | 'want' | 'read'

/** What a person can edit on a book. */
export interface BookData {
  title: string
  /** Several authors are separated by commas. */
  author: string
  /** Always in Russian, see GENRES. */
  genre: string
  year: string
  about: string
  /** https link or a data: image. Empty means a drawn cover. */
  cover: string
}

export interface Book extends BookData {
  id: string
  status: Status
  movedAt: number
  updatedAt: number
  /** Id of the illustrated cover, only for sample books. */
  demo?: string
}

/** Enough to draw a cover. */
export type CoverBook = Pick<BookData, 'title' | 'author' | 'cover'> & Pick<Book, 'demo'>

/** A search result from one of the catalogs. */
export interface FoundBook extends BookData {
  key: string
  /** Small cover for the result list. */
  thumb: string
  /** FantLab work id, used to load the details. */
  fantlab?: number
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

export type Panel = { type: 'book'; id: string } | { type: 'add'; query: string }
