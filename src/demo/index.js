import { BOOKS, drawCover } from './covers.js'

const ABOUT = {
  block: 'Сутенёр, спекулянт, ростовщик, шантажист. Блок берёт тех, кого принято презирать, и по очереди защищает каждого. С ним хочется спорить на каждой странице.',
  kolyma: 'Короткие рассказы о лагерях Колымы, где автор провёл много лет. Холодно, точно и без морали. Читать лучше по два-три за раз.',
}
const NOW = ['block', 'luna', 'kolyma']
const WANT = ['prist', 'hayek', 'hazlitt', 'leguin', 'ortega', 'rothbard', 'caplan']
const order = [...NOW, ...WANT, ...BOOKS.map((b) => b.id)]

export const demoBooks = () =>
  BOOKS.map((b) => ({
    id: `demo-${b.id}`,
    demo: b.id,
    title: b.t,
    author: b.a,
    genre: b.g,
    year: '',
    about: ABOUT[b.id] ?? '',
    cover: '',
    status: NOW.includes(b.id) ? 'now' : b.st,
    movedAt: 1000 - order.indexOf(b.id),
    updatedAt: 1,
  }))

/** Tones a bright cover colour down to suit the light theme. */
function mute(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min
  let l = (max + min) / 2, s = 0, h = 0
  if (d) {
    s = d / (l > 0.5 ? 2 - max - min : max + min)
    h = 60 * (max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4)
  }
  if (l > 0.35 && l < 0.8) l = l * 0.82 + 0.04
  return `hsl(${h.toFixed(0)} ${(s * 50).toFixed(0)}% ${(Math.min(l, 0.94) * 100).toFixed(0)}%)`
}

const cache = {}
export function demoCover(id) {
  const book = BOOKS.find((b) => b.id === id)
  if (!book) return null
  return (cache[id] ??= {
    svg: drawCover(book, 'aria-hidden="true"')
      .replace(/#[0-9A-Fa-f]{6}\b/g, mute)
      .replace(/#fff\b/g, 'hsl(45 25% 94%)'),
    color: mute(book.bg),
  })
}
