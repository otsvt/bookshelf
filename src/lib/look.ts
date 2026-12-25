import { shallowRef } from 'vue'
import type { CoverBook } from '../types.ts'
import { hash } from './text.ts'

// Background, artwork and text for books without a cover: muted tones from the mockup.
const TONES: [bg: string, art: string, ink: string][] = [
  ['#C46480', '#22121C', '#F8F0EA'], ['#393F70', '#C6AF5A', '#F6F2E8'], ['#357F78', '#122B2A', '#F3F0E6'],
  ['#BBA048', '#1C1C1C', '#1C1C1C'], ['#4B6CC2', '#1F2747', '#F6F2E8'], ['#C47849', '#3E2B58', '#2A1C3D'],
  ['#25333F', '#CB8468', '#F3EEE2'], ['#E9E1D8', '#833442', '#22181A'], ['#A84F46', '#4A1C1F', '#F8EDE2'],
  ['#2D4C3B', '#C47849', '#EEF0E6'], ['#84939A', '#1B2128', '#1B2128'], ['#DFBBC3', '#8A5346', '#472622'],
]

type Demo = typeof import('../demo/index.ts')

const demo = shallowRef<Demo | null>(null)
let loading: Promise<Demo> | undefined
function demoLook(id: string) {
  loading ??= import('../demo/index.ts').then((m) => (demo.value = m))
  return demo.value?.demoCover(id)
}

export function look(book: Omit<CoverBook, 'cover'>) {
  const h = hash(book.title + book.author)
  const [bg, art, ink] = TONES[h % TONES.length]!
  const drawn = book.demo ? demoLook(book.demo) : null
  return { bg, art, ink, shape: (h >>> 5) % 5, svg: drawn?.svg, color: drawn?.color ?? bg }
}

/** Sizes the title by its longest word so it never runs over the edge. */
export function fitTitle(title: string, { max, width, step = 0.45 }: { max: number; width: number; step?: number }) {
  const longest = Math.max(1, ...title.split(/[\s-]+/).map((w) => w.length))
  const bulk = title.length > 60 ? 0.6 : title.length > 36 ? 0.76 : 1
  return Math.min(max * bulk, width / (longest * step))
}
