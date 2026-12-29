import type { SyncAnswer, SyncChange } from '../src/types.ts'
import { currentUser } from './auth.ts'
import { json, sameSite, type Env } from './db.ts'

const PAGE = 30
const MAX_REQUEST = 1_500_000
const MAX_SHELF = 50_000_000

interface Row {
  id: string
  rev: number
  updated_at: number
  data: string | null
}

const isChange = (c: SyncChange) =>
  typeof c?.id === 'string' && c.id.length > 0 && c.id.length <= 64 &&
  Number.isSafeInteger(c.updatedAt) && c.updatedAt > 0 &&
  (c.data === null || typeof c.data === 'string')

export async function sync(request: Request, env: Env) {
  if (request.method !== 'POST' || !sameSite(request)) return json({ error: 'forbidden' }, 403)
  const db = env.DB
  if (!db) return json({ error: 'unavailable' }, 503)
  const user = await currentUser(request, db)
  if (!user) return json({ error: 'signed out' }, 401)

  const text = await request.text()
  if (text.length > MAX_REQUEST) return json({ error: 'too large' }, 413)
  let since: number
  let changes: SyncChange[]
  try {
    ;({ since, changes } = JSON.parse(text))
    if (!Number.isSafeInteger(since) || !Array.isArray(changes) || !changes.every(isChange)) throw new Error()
  } catch {
    return json({ error: 'bad request' }, 400)
  }

  if (changes.length) {
    const used = await db.prepare('SELECT COALESCE(SUM(LENGTH(data)), 0) AS size FROM books WHERE user = ?1')
      .bind(user).first<{ size: number }>()
    if ((used?.size ?? 0) + text.length > MAX_SHELF) return json({ error: 'full' }, 413)
  }

  const read = db.prepare('SELECT id, rev, updated_at, data FROM books WHERE user = ?1 AND rev > ?2 ORDER BY rev LIMIT ?3')
    .bind(user, since, PAGE)
  const write = [
    db.prepare(
      `INSERT INTO books (user, id, rev, updated_at, data)
       SELECT users.id, c.value ->> 'id', users.rev + c.key + 1, c.value ->> 'updatedAt', c.value ->> 'data'
       FROM json_each(?2) AS c JOIN users ON users.id = ?1 WHERE true
       ON CONFLICT (user, id) DO UPDATE SET rev = excluded.rev, updated_at = excluded.updated_at, data = excluded.data
       WHERE excluded.updated_at > books.updated_at`,
    ).bind(user, JSON.stringify(changes)),
    db.prepare('UPDATE users SET rev = rev + ?2 WHERE id = ?1').bind(user, changes.length),
  ]
  const answers = await db.batch<Row>(changes.length ? [...write, read] : [read])
  const rows = answers.at(-1)!.results
  const sent = new Map(changes.map((c) => [c.id, c.updatedAt]))
  const answer: SyncAnswer = {
    account: user,
    cursor: rows.at(-1)?.rev ?? since,
    more: rows.length === PAGE,
    rows: rows.filter((r) => sent.get(r.id) !== r.updated_at).map((r) => ({ id: r.id, updatedAt: r.updated_at, data: r.data })),
  }
  return json(answer)
}
