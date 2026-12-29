import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { getPlatformProxy } from 'wrangler'
import type { Book, SyncAnswer, SyncChange } from '../src/types.ts'
import { mergeRows } from '../src/lib/merge.ts'
import type { Env } from '../worker/db.ts'
import worker from '../worker/index.ts'

const SITE = 'https://shelf.test'
const realFetch = globalThis.fetch
let env: Env
let dispose: () => Promise<void>
let google = 'reader-1'

before(async () => {
  const proxy = await getPlatformProxy<Env & Record<string, unknown>>({ persist: false })
  dispose = proxy.dispose
  env = { DB: proxy.env.DB, GOOGLE_CLIENT_ID: 'client', GOOGLE_CLIENT_SECRET: 'secret' }
  globalThis.fetch = async () => {
    const claims = Buffer.from(JSON.stringify({ iss: 'https://accounts.google.com', aud: 'client', sub: google })).toString('base64url')
    return Response.json({ id_token: `x.${claims}.x` })
  }
})
after(async () => {
  globalThis.fetch = realFetch
  await dispose()
})

const pairOf = (header: string) => header.split(';')[0]!

async function login(account: string) {
  google = account
  const start = await worker.fetch(new Request(`${SITE}/api/auth/google`), env)
  const to = new URL(start.headers.get('location')!)
  assert.equal(to.searchParams.get('scope'), 'openid')
  assert.equal(to.searchParams.get('redirect_uri'), `${SITE}/api/auth/callback`)
  const attempt = pairOf(start.headers.getSetCookie()[0]!)
  const back = `${SITE}/api/auth/callback?code=1&state=${to.searchParams.get('state')}`
  const done = await worker.fetch(new Request(back, { headers: { cookie: attempt } }), env)
  assert.equal(done.headers.get('location'), '/#sync=on')
  return pairOf(done.headers.getSetCookie().find((c) => c.startsWith('__Host-'))!)
}

const post = (path: string, cookie: string, body: unknown, site = 'same-origin') =>
  worker.fetch(new Request(SITE + path, { method: 'POST', headers: { cookie, 'sec-fetch-site': site }, body: JSON.stringify(body) }), env)
const exchange = async (cookie: string, since: number, changes: SyncChange[] = []) =>
  (await (await post('/api/sync', cookie, { since, changes })).json()) as SyncAnswer

const book = (id: string, title: string, updatedAt: number, more: Partial<Book> = {}): Book =>
  ({ id, title, author: 'A', genre: '', year: '', about: '', cover: '', status: 'want', movedAt: 1, updatedAt, ...more })
const row = (b: Book): SyncChange => ({ id: b.id, updatedAt: b.updatedAt, data: JSON.stringify(b) })

test('two devices of one account share books, other accounts do not see them', async () => {
  const [one, two, stranger] = [await login('reader-1'), await login('reader-1'), await login('reader-2')]
  await exchange(one, 0, [row(book('a', 'First', 10)), row(book('b', 'Second', 10))])
  const seen = await exchange(two, 0)
  assert.deepEqual(seen.rows.map((r) => r.id), ['a', 'b'])
  assert.equal((await exchange(stranger, 0)).rows.length, 0)

  const stale = await exchange(one, 0, [{ id: 'a', updatedAt: 5, data: null }])
  assert.ok(stale.rows.find((r) => r.id === 'a')?.data)
  await exchange(one, 0, [{ id: 'a', updatedAt: 20, data: null }])
  assert.deepEqual((await exchange(two, seen.cursor)).rows, [{ id: 'a', updatedAt: 20, data: null }])
})

test('a large shelf arrives in full, page by page', async () => {
  const cookie = await login('reader-3')
  await exchange(cookie, 0, Array.from({ length: 75 }, (_, i) => row(book(`n${i}`, `Book ${i}`, 10))))
  const ids = new Set<string>()
  let cursor = 0
  for (let more = true; more;) {
    const page = await exchange(cookie, cursor)
    page.rows.forEach((r) => ids.add(r.id))
    ;({ cursor, more } = page)
  }
  assert.equal(ids.size, 75)
})

test('login and sync refuse forged requests', async () => {
  const cookie = await login('reader-1')
  assert.equal((await post('/api/sync', '', { since: 0, changes: [] })).status, 401)
  assert.equal((await post('/api/sync', cookie, { since: 0, changes: [] }, 'cross-site')).status, 403)
  assert.equal((await post('/api/sync', cookie, { since: 0, changes: [{ id: 1 }] })).status, 400)
  const forged = await worker.fetch(new Request(`${SITE}/api/auth/callback?code=1&state=x`), env)
  assert.equal(forged.headers.get('location'), '/#sync=failed')
  await post('/api/auth/out', cookie, {})
  assert.equal((await post('/api/sync', cookie, { since: 0, changes: [] })).status, 401)
  const off = await worker.fetch(new Request(`${SITE}/api/auth/google`), {})
  assert.equal(off.headers.get('location'), '/#sync=unavailable')
})

test('the same book from two devices becomes one and keeps its details', () => {
  const mine = book('mine', 'Dune', 50, { status: 'read' })
  const theirs = book('theirs', 'Dune', 40, { about: 'Sand' })
  const { put, remove, dirty } = mergeRows([mine], new Map([['mine', 50]]), [row(theirs)])
  assert.equal(put.length, 1)
  assert.deepEqual([put[0]!.id, put[0]!.status, put[0]!.about], ['theirs', 'read', 'Sand'])
  assert.deepEqual(remove, ['mine'])
  assert.deepEqual([...dirty.keys()].sort(), ['mine', 'theirs'])
})

test('a newer change wins, a newer local one is not overwritten', () => {
  const mine = book('a', 'Mine', 50)
  assert.deepEqual(mergeRows([mine], new Map(), [row(book('a', 'Old', 40))]).put, [])
  assert.equal(mergeRows([mine], new Map(), [row(book('a', 'New', 60))]).put[0]?.title, 'New')
  assert.deepEqual(mergeRows([mine], new Map(), [{ id: 'a', updatedAt: 60, data: null }]).remove, ['a'])
  assert.deepEqual(mergeRows([], new Map([['a', 70]]), [row(book('a', 'Removed here', 60))]).put, [])
})
