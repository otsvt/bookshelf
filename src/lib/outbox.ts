export interface Account {
  account: string
  cursor: number
  on: boolean
  syncedAt: number
}

const open = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('bookshelf-sync', 1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore('unsent')
      req.result.createObjectStore('account')
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })

let db: Promise<IDBDatabase> | undefined
async function run<T>(name: string, mode: IDBTransactionMode, work: (store: IDBObjectStore) => T): Promise<T> {
  db ??= open()
  const tx = (await db).transaction(name, mode)
  const result = work(tx.objectStore(name))
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve(result)
    tx.onerror = tx.onabort = () => reject(tx.error)
  })
}

export const markUnsent = (items: Iterable<readonly [string, number]>) =>
  run('unsent', 'readwrite', (s) => {
    for (const [id, at] of items) s.put(at, id)
  })

export async function loadUnsent() {
  const { keys, values } = await run('unsent', 'readonly', (s) => ({ keys: s.getAllKeys(), values: s.getAll() as IDBRequest<number[]> }))
  return new Map(keys.result.map((id, i) => [String(id), values.result[i]!]))
}

export const clearSent = (sent: Map<string, number>) =>
  run('unsent', 'readwrite', (s) => {
    for (const [id, at] of sent) {
      const req = s.get(id)
      req.onsuccess = () => {
        if (req.result <= at) s.delete(id)
      }
    }
  })

export const loadAccount = () =>
  run('account', 'readonly', (s) => s.get('me') as IDBRequest<Account | undefined>).then((req) => req.result)

export const saveAccount = (account: Account) => run('account', 'readwrite', (s) => void s.put(account, 'me'))
