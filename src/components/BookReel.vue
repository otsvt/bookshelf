<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import type { Book } from '../types.ts'
import AppIcon from './AppIcon.vue'
import BookCover from './BookCover.vue'
import { groupOf } from '../lib/genres.ts'
import { t } from '../lib/i18n.ts'
import { calm, EASE } from '../lib/motion.ts'
import { choose, idle, spinTo } from '../lib/reel.ts'
import { authorItems, books, genreItems, moveBook } from '../lib/shelf.ts'
import { authorsOf } from '../lib/text.ts'

const MODES = [
  { id: 'all', label: 'allBooks' },
  { id: 'genre', label: 'genres' },
  { id: 'author', label: 'authors' },
] as const

const emit = defineEmits<{ close: [] }>()
const mode = ref<(typeof MODES)[number]['id']>('all')
const picked = ref<string[]>([])
const wanted = computed(() => books.value.filter((b) => b.status === 'want'))
const options = computed(() => {
  if (mode.value === 'all') return []
  return mode.value === 'genre' ? genreItems(wanted.value) : authorItems(wanted.value)
})
const pool = computed(() => {
  if (!picked.value.length) return wanted.value
  return wanted.value.filter((b) => (mode.value === 'genre' ? [groupOf(b.genre)] : authorsOf(b)).some((v) => picked.value.includes(v)))
})

const first = idle(pool.value)
const strip = shallowRef(first.strip)
const at = ref(first.at)
const spinning = ref(false)
const winner = shallowRef<Book | null>(null)
const reel = ref<HTMLElement | null>(null)
let running: Animation | undefined

const place = (n: number) => `translateX(calc(var(--step) * ${-n} - var(--tile) / 2))`

function setMode(id: typeof mode.value) {
  mode.value = id
  picked.value = []
}
function toggle(value: string) {
  picked.value = picked.value.includes(value) ? picked.value.filter((v) => v !== value) : [...picked.value, value]
}
watch(() => pool.value.map((b) => b.id).join(), () => {
  running?.cancel()
  spinning.value = false
  winner.value = null
  const next = idle(pool.value)
  strip.value = next.strip
  at.value = next.at
})

async function glide(from: number, to: number, duration: number, easing: string) {
  const before = running
  running = reel.value?.animate({ transform: [place(from), place(to)] }, { duration, easing, fill: 'forwards' })
  before?.cancel()
  await running?.finished
}
async function spin() {
  if (spinning.value || pool.value.length < 2) return
  const book = choose(pool.value, winner.value ?? undefined)
  const next = spinTo(strip.value, at.value, pool.value, book)
  spinning.value = true
  winner.value = null
  strip.value = next.strip
  at.value = next.to
  if (!calm()) {
    const stop = next.to + (Math.random() - 0.5) * 0.7
    try {
      const run = glide(next.from, stop, 5200, 'cubic-bezier(.12,.72,.08,1)')
      await nextTick()
      await run
      await glide(stop, next.to, 380, EASE)
    } catch {
      return
    }
    running?.cancel()
  }
  spinning.value = false
  winner.value = book
}
function read() {
  if (!winner.value) return
  moveBook(winner.value.id, 'now', { undo: true })
  emit('close')
}
onBeforeUnmount(() => running?.cancel())
</script>

<template>
  <div class="reel flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto py-10 max-sm:py-6">
    <h2 class="panel-title pl-12 max-sm:pl-5 max-xs:text-4xl!">{{ t('reelTitle') }}</h2>

    <div class="relative mt-6 shrink-0 overflow-hidden py-8 mask-x-from-85% max-sm:mt-3" aria-hidden="true">
      <div ref="reel" class="relative left-1/2 flex w-max gap-4" :style="{ transform: place(at) }">
        <div
          v-for="(tile, i) in strip" :key="tile.key" class="w-(--tile) shrink-0 transition duration-300"
          :class="winner && (i === at ? 'scale-108' : 'opacity-35')"
        >
          <BookCover :book="tile.item" />
        </div>
      </div>
      <AppIcon name="pointer" class="absolute top-0 left-1/2 -translate-x-1/2 fill-current!" />
      <AppIcon name="pointer" class="absolute bottom-0 left-1/2 -translate-x-1/2 rotate-180 fill-current!" />
    </div>

    <div class="mt-4 grid shrink-0 justify-items-center gap-4 px-12 text-center max-sm:mt-2 max-sm:px-5">
      <div class="grid h-19 content-center" role="status">
        <template v-if="winner">
          <p class="line-clamp-1 font-display text-4xl font-black max-sm:text-2xl">{{ winner.title }}</p>
          <p class="mt-1 line-clamp-1">{{ winner.author }}</p>
        </template>
        <p v-else class="opacity-70">{{ pool.length < 2 ? t('reelSmall') : t('reelPool', pool.length) }}</p>
      </div>
      <div class="flex flex-wrap justify-center gap-2">
        <button v-if="winner" class="chip chip-solid" @click="read"><AppIcon name="book" />{{ t('startReading') }}</button>
        <button
          class="chip px-4.5 py-3" :class="{ 'chip-solid': !winner, 'opacity-50': spinning }"
          :disabled="pool.length < 2" :aria-disabled="spinning" @click="spin"
        >
          <AppIcon name="dice" />{{ t(winner ? 'spinAgain' : 'spin') }}
        </button>
      </div>
    </div>

    <div class="mt-8 px-12 transition-opacity max-sm:mt-5 max-sm:px-5" :class="{ 'opacity-50': spinning }" :inert="spinning">
      <h3 class="font-semibold">{{ t('reelSource') }}</h3>
      <div class="mt-3 -ml-1 flex flex-wrap gap-1" role="group" :aria-label="t('reelSource')">
        <button
          v-for="m in MODES" :key="m.id" class="chip" :class="{ 'chip-dark': mode === m.id }"
          :aria-pressed="mode === m.id" @click="setMode(m.id)"
        >
          {{ t(m.label) }}
        </button>
      </div>
      <div v-if="options.length" class="mt-4 flex flex-wrap gap-2 text-base">
        <button
          v-for="o in options" :key="o.value" class="chip border border-ink/20"
          :class="{ 'chip-dark border-transparent': picked.includes(o.value) }"
          :aria-pressed="picked.includes(o.value)" @click="toggle(o.value)"
        >
          {{ mode === 'genre' ? o.strong : o.value }}<span class="opacity-60">{{ o.count }}</span>
        </button>
      </div>
    </div>
  </div>
</template>
