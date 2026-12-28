import { nextTick, onBeforeUpdate, reactive } from 'vue'
import type { ComponentPublicInstance } from 'vue'
import type { Book, Status } from '../types.ts'
import type { Slot } from './order.ts'
import { books, placeBook } from './shelf.ts'
import { calm, EASE } from './motion.ts'

interface Drag {
  book: Book | null
  over: Status | ''
  slot: Slot | null
  index: number
  flying: boolean
  x: number
  y: number
  width: number
}

export const drag = reactive<Drag>({ book: null, over: '', slot: null, index: -1, flying: false, x: 0, y: 0, width: 0 })

const START = 6
const EDGE = 90
let ghost: HTMLElement | null = null
export const setGhost = (el: Element | ComponentPublicInstance | null) => {
  ghost = el as HTMLElement | null
}

const bandAt = (x: number, y: number) =>
  (document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-band]')?.dataset.band ?? '') as Status | ''
const rowOf = (band: Status | '') => (band ? document.querySelector<HTMLElement>(`[data-band="${band}"] [data-row]`) : null)

function slotAt(row: HTMLElement | null, x: number, id: string) {
  if (!row) return { slot: null, index: -1 }
  const all = [...row.querySelectorAll<HTMLElement>('[data-item]')]
  const mine = all.findIndex((el) => el.dataset.item === id)
  const items = all.filter((_, i) => i !== mine)
  const start = row.getBoundingClientRect().left - row.scrollLeft
  const found = items.findIndex((el) => x < start + el.offsetLeft + (el.querySelector<HTMLElement>('[data-book]')?.offsetWidth ?? 0) / 2)
  const index = found < 0 ? items.length : found
  const slot = { before: items[index]?.dataset.item ?? '', after: items[index - 1]?.dataset.item ?? '' }
  return { slot: index === mine ? null : slot, index }
}

export function startDrag(e: PointerEvent, book: Book) {
  if (e.button !== 0 || e.pointerType === 'touch' || drag.book) return
  const from = { x: e.clientX, y: e.clientY }
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
  const grip = { x: from.x - rect.left, y: from.y - rect.top }
  let active = false
  let frame = 0
  let last = from

  const place = () => {
    drag.x = last.x - grip.x
    drag.y = last.y - grip.y
    drag.over = bandAt(last.x, last.y)
    Object.assign(drag, slotAt(rowOf(drag.over), last.x, book.id))
  }
  const scroll = () => {
    const speed = last.y < EDGE ? last.y - EDGE : Math.max(0, last.y - innerHeight + EDGE)
    if (speed) scrollBy(0, speed / 6)
    const row = rowOf(drag.over)
    const before = row?.scrollLeft
    if (row) {
      const { left, right } = row.getBoundingClientRect()
      const side = last.x < left + EDGE ? Math.max(last.x - left, 0) - EDGE : Math.max(0, last.x - right + EDGE)
      if (side) row.scrollLeft += side / 6
    }
    if (speed || row?.scrollLeft !== before) place()
    frame = requestAnimationFrame(scroll)
  }
  const move = (ev: PointerEvent) => {
    last = { x: ev.clientX, y: ev.clientY }
    if (!active) {
      if (Math.hypot(last.x - from.x, last.y - from.y) < START) return
      active = true
      Object.assign(drag, { book, width: rect.width, flying: false })
      document.documentElement.style.cursor = 'grabbing'
      frame = requestAnimationFrame(scroll)
    }
    place()
  }
  const finish = async (drop: boolean, held = false) => {
    removeEventListener('pointermove', move)
    removeEventListener('pointerup', up)
    removeEventListener('pointercancel', cancel)
    removeEventListener('keydown', key)
    cancelAnimationFrame(frame)
    document.documentElement.style.cursor = ''
    if (!active) return
    const swallow = (ev: Event) => { ev.stopPropagation(); ev.preventDefault() }
    const release = () => {
      removeEventListener('click', swallow, { capture: true })
      removeEventListener('pointerdown', release, { capture: true })
    }
    const releaseSoon = () => setTimeout(release, 0)
    addEventListener('click', swallow, { capture: true, once: true })
    addEventListener('pointerdown', release, { capture: true, once: true })
    if (held) addEventListener('pointerup', releaseSoon, { once: true })
    else releaseSoon()

    if (drop && drag.over && drag.slot && books.value.some((b) => b.id === book.id)) placeBook(book.id, drag.over, drag.slot)
    Object.assign(drag, { over: '', slot: null, index: -1 })
    drag.flying = true
    await nextTick()
    await land(book.id)
    Object.assign(drag, { book: null, flying: false })
  }
  const up = () => finish(true)
  const cancel = () => finish(false)
  const key = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape' && active) finish(false, true)
  }

  addEventListener('pointermove', move)
  addEventListener('pointerup', up)
  addEventListener('pointercancel', cancel)
  addEventListener('keydown', key)
}

export function usePinned(selector: () => string) {
  const places = new Map<Element, [left: number, top: number]>()
  onBeforeUpdate(() => {
    places.clear()
    for (const el of document.querySelectorAll<HTMLElement>(selector())) {
      places.set(el, [el.offsetLeft, el.offsetTop])
    }
  })
  return (leaving: Element) => {
    const el = leaving as HTMLElement
    const [left, top] = places.get(el) ?? [el.offsetLeft, el.offsetTop]
    el.style.left = `${left}px`
    el.style.top = `${top}px`
  }
}

async function land(id: string) {
  const target = document.querySelector<HTMLElement>(`[data-item="${CSS.escape(id)}"]`)
  const row = target?.closest<HTMLElement>('[data-row]')
  const cover = target?.querySelector<HTMLElement>('[data-book]')
  if (!target || !row || !cover || !ghost || calm()) return
  const a = ghost.getBoundingClientRect()
  const box = row.getBoundingClientRect()
  const width = cover.offsetWidth
  if (!width) return
  const dx = box.left + target.offsetLeft - row.scrollLeft + width / 2 - (a.left + a.width / 2)
  const dy = box.top + target.offsetTop + cover.offsetHeight / 2 - (a.top + a.height / 2)
  const flight = ghost.animate([{ rotate: '5deg' }, { rotate: '0deg', translate: `${dx}px ${dy}px`, scale: width / drag.width }], {
    duration: 240, easing: EASE, fill: 'forwards',
  })
  await Promise.race([flight.finished.catch(() => {}), new Promise((r) => setTimeout(r, 500))])
}
