export interface Tile<T> {
  key: number
  item: T
}

const AHEAD = 34
const TAIL = 6
let key = 0

function shuffle<T>(list: T[]) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j]!, a[i]!]
  }
  return a
}

function stream<T>(pool: T[], length: number) {
  const out: T[] = []
  while (out.length < length) {
    const next = shuffle(pool)
    if (next.length > 1 && next[0] === out.at(-1)) next.push(next.shift()!)
    out.push(...next)
  }
  return out.slice(0, length)
}

const tiles = <T>(items: T[]): Tile<T>[] => items.map((item) => ({ key: key++, item }))

export const idle = <T>(pool: T[]) => ({ strip: tiles(pool.length ? stream(pool, TAIL * 2 + 1) : []), at: TAIL })

export function choose<T>(pool: T[], previous?: T) {
  const rest = pool.length > 1 ? pool.filter((x) => x !== previous) : pool
  return rest[Math.floor(Math.random() * rest.length)]!
}

export function spinTo<T>(strip: Tile<T>[], at: number, pool: T[], winner: T) {
  const start = Math.max(0, at - TAIL)
  const kept = strip.slice(start, at + TAIL + 1)
  const others = pool.filter((x) => x !== winner)
  const run = stream(pool, AHEAD)
  const around = stream(others.length ? others : pool, TAIL + 1)
  if (run.at(-1) === winner) run[run.length - 1] = around[TAIL]!
  return {
    strip: [...kept, ...tiles([...run, winner, ...around.slice(0, TAIL)])],
    from: at - start,
    to: kept.length + AHEAD,
  }
}
