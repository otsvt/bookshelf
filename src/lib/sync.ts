import { reactive } from 'vue'
import type { SyncAnswer, SyncChange } from '../types.ts'
import { t } from './i18n.ts'
import { mergeRows } from './merge.ts'
import { clearSent, loadAccount, loadUnsent, markUnsent, saveAccount } from './outbox.ts'
import { notify, refresh } from './shelf.ts'
import { applyRemote, loadBooks, onOwnChange } from './storage.ts'

const PORTION = 900_000
const sizeOf = (text: string) => new TextEncoder().encode(text).length

export const sync = reactive({ on: false, busy: false, failed: false, at: 0 })

class SignedOut extends Error {}

async function exchange(since: number, changes: SyncChange[]) {
  const res = await fetch('/api/sync', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ since, changes }),
    signal: AbortSignal.timeout(30_000),
  })
  if (res.status === 401) throw new SignedOut()
  if (!res.ok) throw new Error(`Sync answered ${res.status}`)
  return (await res.json()) as SyncAnswer
}

async function nextPortion() {
  const unsent = await loadUnsent()
  const shelf = new Map((await loadBooks()).map((b) => [b.id, b]))
  const changes: SyncChange[] = []
  let size = 0
  for (const [id, at] of unsent) {
    const book = shelf.get(id)
    let data = book ? JSON.stringify(book) : null
    if (book && data && sizeOf(data) > PORTION) data = JSON.stringify({ ...book, cover: '' })
    size += data ? sizeOf(data) : 0
    if (changes.length && (size > PORTION || changes.length === 100)) return { changes, rest: true }
    changes.push({ id, updatedAt: book?.updatedAt ?? at, data })
  }
  return { changes, rest: false }
}

async function take(rows: SyncChange[]) {
  if (!rows.length) return
  const local = await loadBooks()
  const { put, remove, dirty } = mergeRows(local, await loadUnsent(), rows)
  await markUnsent(dirty)
  if (put.length || remove.length) await applyRemote(put, remove, new Map(local.map((b) => [b.id, b.updatedAt])))
}

async function adopt(known: boolean) {
  const own = (await loadBooks()).filter((b) => !b.demo)
  const unsent = await loadUnsent()
  if (known) {
    const kept = own.filter((b) => !unsent.has(b.id)).map((b) => b.id)
    await applyRemote([], kept, new Map(own.map((b) => [b.id, b.updatedAt])))
  } else {
    await markUnsent(own.map((b) => [b.id, b.updatedAt]))
  }
  const ids = new Set(own.map((b) => b.id))
  await clearSent(new Map([...unsent].filter(([id]) => !ids.has(id))))
}

async function run(linking: boolean) {
  let me = await loadAccount()
  if (!me?.on && !linking) return
  let pulled = false
  for (;;) {
    const portion = pulled ? await nextPortion() : { changes: [], rest: false }
    const answer: SyncAnswer = await exchange(me?.cursor ?? 0, portion.changes)
    if (me?.account !== answer.account) {
      await adopt(!!me)
      me = { account: answer.account, cursor: 0, on: true, syncedAt: 0 }
      await saveAccount(me)
      await refresh()
      sync.on = true
      pulled = false
      continue
    }
    await take(answer.rows)
    await clearSent(new Map(portion.changes.map((c) => [c.id, c.updatedAt])))
    me = { ...me, on: true, cursor: answer.cursor, syncedAt: Date.now() }
    await saveAccount(me)
    if (answer.rows.length) await refresh()
    if (answer.more) continue
    if (pulled && !portion.rest) break
    pulled = true
  }
  Object.assign(sync, { on: true, failed: false, at: me.syncedAt })
}

let again = false
export async function syncNow(linking = false) {
  if (sync.busy) {
    again = true
    return
  }
  sync.busy = true
  try {
    await navigator.locks.request('bookshelf-sync', () => run(linking))
    if (linking) notify(t('syncStarted'))
  } catch (e) {
    if (e instanceof SignedOut) {
      const me = await loadAccount()
      if (me?.on) await saveAccount({ ...me, on: false })
      if (sync.on || linking) notify(t('syncExpired'))
      sync.on = false
    } else {
      console.error(e)
      sync.failed = true
      if (linking) notify(t('syncFailed'))
    }
  }
  sync.busy = false
  if (again) {
    again = false
    syncNow()
  }
}

export async function stopSync() {
  try {
    const res = await fetch('/api/auth/out', { method: 'POST' })
    if (!res.ok) throw new Error(`Logout answered ${res.status}`)
    await navigator.locks.request('bookshelf-sync', async () => {
      const me = await loadAccount()
      if (me) await saveAccount({ ...me, on: false })
    })
    Object.assign(sync, { on: false, failed: false })
  } catch (e) {
    console.error(e)
    notify(t('syncFailed'))
  }
}

export async function startSync() {
  const outcome = /^#sync=(\w+)$/.exec(location.hash)?.[1]
  if (outcome) history.replaceState(null, '', location.pathname + location.search)
  if (outcome === 'failed') notify(t('syncFailed'))
  if (outcome === 'unavailable') notify(t('syncUnavailable'))

  let timer: ReturnType<typeof setTimeout> | undefined
  onOwnChange(() => {
    if (!sync.on) return
    clearTimeout(timer)
    timer = setTimeout(syncNow, 1200)
  })
  const wake = () => {
    if (sync.on && document.visibilityState === 'visible') syncNow()
  }
  addEventListener('focus', wake)
  addEventListener('online', wake)
  document.addEventListener('visibilitychange', wake)
  setInterval(wake, 60_000)

  const me = await loadAccount().catch(() => undefined)
  if (me?.on) Object.assign(sync, { on: true, at: me.syncedAt })
  if (me?.on || outcome === 'on') await syncNow(outcome === 'on')
}
