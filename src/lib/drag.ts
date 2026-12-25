import { nextTick, onBeforeUpdate, reactive } from 'vue'
import type { ComponentPublicInstance } from 'vue'
import type { Book, Status } from '../types.ts'
import { books, moveBook } from './shelf.ts'

interface Drag {
  book: Book | null
  /** The band under the cursor. */
  over: Status | ''
  flying: boolean
  x: number
  y: number
  width: number
}

export const drag = reactive<Drag>({ book: null, over: '', flying: false, x: 0, y: 0, width: 0 })

const START = 6 // pixels moved before a press counts as a drag
const EDGE = 90 // the page scrolls by itself this close to the screen edge
let ghost: HTMLElement | null = null
export const setGhost = (el: Element | ComponentPublicInstance | null) => {
  ghost = el as HTMLElement | null
}

const bandAt = (x: number, y: number) =>
  (document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-band]')?.dataset.band ?? '') as Status | ''
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function startDrag(e: PointerEvent, book: Book) {
  // Touch scrolls the shelf; on phones the status is changed in the book panel.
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
  }
  const scroll = () => {
    const speed = last.y < EDGE ? last.y - EDGE : Math.max(0, last.y - innerHeight + EDGE)
    if (speed) {
      scrollBy(0, speed / 6)
      place()
    }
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
  const finish = async (drop: boolean) => {
    removeEventListener('pointermove', move)
    removeEventListener('pointerup', up)
    removeEventListener('pointercancel', cancel)
    removeEventListener('keydown', key)
    cancelAnimationFrame(frame)
    document.documentElement.style.cursor = ''
    if (!active) return
    // Releasing the mouse must not open the book panel.
    const swallow = (ev: Event) => { ev.stopPropagation(); ev.preventDefault() }
    addEventListener('click', swallow, { capture: true, once: true })
    setTimeout(() => removeEventListener('click', swallow, { capture: true }), 0)

    if (drop && drag.over && books.value.some((b) => b.id === book.id)) moveBook(book.id, drag.over)
    drag.over = ''
    drag.flying = true
    await nextTick()
    await land(book.id)
    Object.assign(drag, { book: null, flying: false })
  }
  const up = () => finish(true)
  const cancel = () => finish(false)
  const key = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape' && active) cancel()
  }

  addEventListener('pointermove', move)
  addEventListener('pointerup', up)
  addEventListener('pointercancel', cancel)
  addEventListener('keydown', key)
}

/**
 * Leaving elements fade out where they stood while their neighbours take the space.
 * Positions are saved before the re-render: once the first one leaves, the rest shift.
 */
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

/** The book flies to its new place instead of vanishing in mid-air. */
async function land(id: string) {
  const target = document.querySelector(`[data-book="${CSS.escape(id)}"]`)
  if (!target || !ghost || calm()) return
  const a = ghost.getBoundingClientRect()
  const b = target.getBoundingClientRect()
  if (!b.width) return
  const dx = b.left + b.width / 2 - (a.left + a.width / 2)
  const dy = b.top + b.height / 2 - (a.top + a.height / 2)
  const flight = ghost.animate([{ rotate: '5deg' }, { rotate: '0deg', translate: `${dx}px ${dy}px`, scale: b.width / drag.width }], {
    duration: 240, easing: 'cubic-bezier(.22,.8,.24,1)', fill: 'forwards',
  })
  // Animations can freeze in a background tab, so wait half a second at most.
  await Promise.race([flight.finished.catch(() => {}), new Promise((r) => setTimeout(r, 500))])
}
