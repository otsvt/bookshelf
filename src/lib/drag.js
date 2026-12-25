import { nextTick, onBeforeUpdate, reactive } from 'vue'
import { books, moveBook } from './shelf.js'

export const drag = reactive({ book: null, over: '', flying: false, x: 0, y: 0, width: 0 })

const START = 6 // сдвиг в пикселях, после которого нажатие считается перетаскиванием
const EDGE = 90 // у края экрана страница прокручивается сама
let ghost = null
export const setGhost = (el) => (ghost = el)

const bandAt = (x, y) => document.elementFromPoint(x, y)?.closest('[data-band]')?.dataset.band ?? ''
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function startDrag(e, book) {
  // Пальцем листают полку, а статус на телефоне меняют в карточке книги.
  if (e.button !== 0 || e.pointerType === 'touch' || drag.book) return
  const from = { x: e.clientX, y: e.clientY }
  const rect = e.currentTarget.getBoundingClientRect()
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
  const move = (ev) => {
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
  const finish = async (drop) => {
    removeEventListener('pointermove', move)
    removeEventListener('pointerup', up)
    removeEventListener('pointercancel', cancel)
    removeEventListener('keydown', key)
    cancelAnimationFrame(frame)
    document.documentElement.style.cursor = ''
    if (!active) return
    // Отпускание мыши не должно открыть карточку книги.
    const swallow = (ev) => { ev.stopPropagation(); ev.preventDefault() }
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
  const key = (ev) => ev.key === 'Escape' && active && cancel()

  addEventListener('pointermove', move)
  addEventListener('pointerup', up)
  addEventListener('pointercancel', cancel)
  addEventListener('keydown', key)
}

/**
 * Уходящие элементы растворяются там, где стояли, пока соседи занимают их место.
 * Места запоминаются до перерисовки: после первого же ухода остальные сдвигаются.
 */
export function usePinned(selector) {
  const places = new Map()
  onBeforeUpdate(() => {
    places.clear()
    for (const el of document.querySelectorAll(selector())) {
      places.set(el, [el.offsetLeft, el.offsetTop])
    }
  })
  return (el) => {
    const [left, top] = places.get(el) ?? [el.offsetLeft, el.offsetTop]
    el.style.left = `${left}px`
    el.style.top = `${top}px`
  }
}

/** Книга долетает до своего нового места, а не исчезает в воздухе. */
async function land(id) {
  const target = document.querySelector(`[data-book="${CSS.escape(id)}"]`)
  if (!target || !ghost || calm()) return
  const a = ghost.getBoundingClientRect()
  const b = target.getBoundingClientRect()
  if (!b.width) return
  const dx = b.left + b.width / 2 - (a.left + a.width / 2)
  const dy = b.top + b.height / 2 - (a.top + a.height / 2)
  const flight = ghost.animate([{ transform: 'rotate(5deg)' }, { transform: `translate(${dx}px, ${dy}px) scale(${b.width / drag.width})` }], {
    duration: 240, easing: 'cubic-bezier(.22,.8,.24,1)', fill: 'forwards',
  })
  // В свёрнутой вкладке анимация может замереть, поэтому ждём её не дольше полусекунды.
  await Promise.race([flight.finished.catch(() => {}), new Promise((r) => setTimeout(r, 500))])
}
