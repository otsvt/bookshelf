import type { Book } from '../types.ts'

export interface Slot {
  before: string
  after: string
}

type Ordered = Pick<Book, 'id' | 'movedAt'>

export const byOrder = (a: Ordered, b: Ordered) => b.movedAt - a.movedAt

export function reorder(band: Ordered[], id: string, slot: Slot, now = Date.now()): Map<string, number> {
  const rest = band.filter((b) => b.id !== id).sort(byOrder)
  const at = (x: string) => rest.findIndex((b) => b.id === x)
  const index = at(slot.before) >= 0 ? at(slot.before) : at(slot.after) + 1
  const above = rest[index - 1]?.movedAt
  const below = rest[index]?.movedAt
  if (above === undefined) return new Map([[id, Math.max(now, (below ?? 0) + 1)]])
  const place = below === undefined ? above - 1 : (above + below) / 2
  if (place < above && (below === undefined || place > below)) return new Map([[id, place]])
  const ids = rest.map((b) => b.id)
  ids.splice(index, 0, id)
  return new Map(ids.map((x, i) => [x, now - i]))
}
