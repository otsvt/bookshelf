interface Result<T> {
  results: T[]
}

interface Statement {
  bind(...values: (string | number | null)[]): Statement
  first<T>(): Promise<T | null>
  run(): Promise<unknown>
}

export interface Database {
  prepare(sql: string): Statement
  batch<T>(statements: Statement[]): Promise<Result<T>[]>
}

export interface Env {
  GOOGLE_KEY?: string
  GOOGLE_CLIENT_ID?: string
  GOOGLE_CLIENT_SECRET?: string
  DB?: Database
}

const SCHEMA = [
  'CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, google TEXT NOT NULL UNIQUE, rev INTEGER NOT NULL DEFAULT 0)',
  'CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user TEXT NOT NULL, expires INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS books (user TEXT NOT NULL, id TEXT NOT NULL, rev INTEGER NOT NULL, updated_at INTEGER NOT NULL, data TEXT, PRIMARY KEY (user, id))',
  'CREATE INDEX IF NOT EXISTS books_rev ON books (user, rev)',
]

export const prepareTables = (db: Database) => db.batch(SCHEMA.map((sql) => db.prepare(sql)))

export const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  })

export function sameSite(request: Request) {
  const site = request.headers.get('sec-fetch-site')
  if (site) return site === 'same-origin'
  return request.headers.get('origin') === new URL(request.url).origin
}
