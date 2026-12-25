export const EASE = 'cubic-bezier(.22,.8,.24,1)'
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function resizeFrom(el: HTMLElement, from: number) {
  const to = el.getBoundingClientRect().width
  if (calm() || Math.abs(from - to) < 1) return
  const still = { flex: 'none', overflow: 'clip' }
  el.animate([{ ...still, width: `${from}px` }, { ...still, width: `${to}px` }], { duration: 300, easing: EASE })
}
