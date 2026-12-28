<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { Band } from '../types.ts'
import AppIcon from './AppIcon.vue'
import BookCover from './BookCover.vue'
import FittedText from './FittedText.vue'
import { drag, startDrag, usePinned } from '../lib/drag.ts'
import { fitTitle } from '../lib/look.ts'
import { t } from '../lib/i18n.ts'
import { moveBook } from '../lib/shelf.ts'
import { langOf } from '../lib/text.ts'

const BACKGROUNDS = { now: 'bg-band-now', want: 'bg-band-want', read: 'bg-band-read' }
const ARROW =
  'absolute inset-y-0 my-auto grid size-12 place-items-center rounded-full bg-white shadow-arrow transition-colors hover:bg-mist max-md:hidden'

const props = defineProps<{ band: Band; invite?: boolean }>()
defineEmits<{ open: [id: string]; spin: [] }>()
const pinLeaving = usePinned(() => `[data-band="${props.band.id}"] [data-item]`)

const row = ref<HTMLElement | null>(null)
const back = ref(false)
const forth = ref(false)
const isTarget = computed(() => drag.over === props.band.id && drag.book?.status !== props.band.id)
const held = computed(() => props.band.books.findIndex((b) => b.id === drag.book?.id))
const reading = computed(() => props.band.id === 'now')
const single = computed(() => reading.value && props.band.books.length === 1)

function stepsAside(i: number) {
  const to = drag.index
  if (drag.over !== props.band.id || to < 0) return 0
  const from = held.value
  if (from < 0) return i >= to ? 1 : 0
  if (i === from) return to - from
  if (i < from) return i >= to ? 1 : 0
  return i <= to ? -1 : 0
}

function measure() {
  const el = row.value
  if (!el) return
  back.value = el.scrollLeft > 8
  forth.value = el.scrollLeft + el.clientWidth < el.scrollWidth - 8
}
const page = (dir: 1 | -1) => {
  const el = row.value
  el?.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: 'smooth' })
}
const observer = new ResizeObserver(measure)
onMounted(() => { observer.observe(row.value!); measure() })
onBeforeUnmount(() => observer.disconnect())

watch(() => props.band.books.map((b) => b.id).join(), async (now, before) => {
  await nextTick()
  if (!before.split(',').includes(now.split(',')[0]!)) row.value?.scrollTo({ left: 0, behavior: 'smooth' })
  measure()
  setTimeout(measure, 350)
})
</script>

<template>
  <section
    class="band relative grid shrink-0 grid-cols-aside pl-side transition-colors duration-200 max-md:block max-md:grow-0"
    :class="[
      isTarget ? 'bg-band-target' : BACKGROUNDS[band.id],
      { 'band-now': reading },
      band.books.length ? 'grow' : 'band-vacant',
    ]"
    :data-band="band.id"
  >
    <h2
      class="w-label pt-7 pr-6 font-display text-8xl font-black tracking-display max-xl:text-6xl max-md:w-auto max-md:pt-4.5 max-md:text-5xl"
    >
      {{ t(band.id) }}<span
        v-if="!reading && band.books.length" class="ml-2 align-top text-4xl font-bold tabular-nums opacity-55 max-xl:text-2xl max-md:ml-1.5"
      ><span class="sr-only">, </span>{{ band.books.length }}</span>
    </h2>

    <div class="relative min-w-0">
      <div
        ref="row" data-row
        class="relative -ml-5.5 flex min-h-(--row-h) items-start gap-5.5 overflow-x-auto py-(--pad) pr-7 pl-5.5 no-scrollbar"
        @scroll.passive="measure"
      >
        <TransitionGroup name="book" @before-leave="pinLeaving" @after-leave="measure">
          <article
            v-for="(b, i) in band.books" :key="b.id" class="step-aside flex flex-none gap-5.5"
            :class="{ 'transition-transform duration-200': drag.book && !drag.flying }"
            :style="{ '--steps': stepsAside(i) }" :data-item="b.id"
          >
            <button
              class="h-(--cover-h) w-(--cover-w) cursor-grab rounded-xs transition-all duration-200"
              :class="drag.book?.id === b.id ? 'opacity-25' : 'hover:-translate-y-1'"
              :data-book="b.id" :aria-label="`${b.title}, ${b.author}`" :title="reading ? undefined : b.title"
              @pointerdown="startDrag($event, b)" @click="$emit('open', b.id)"
            >
              <BookCover :book="b" />
            </button>

            <div
              v-if="reading" class="flex h-(--cover-h) flex-col pt-1"
              :class="single ? 'ml-3.5 w-about max-md:w-52' : 'w-46'"
            >
              <h3
                class="line-clamp-4 shrink-0 pb-1 max-md:line-clamp-3 font-display leading-display font-black wrap-anywhere"
                :class="{ 'max-md:text-4xl!': single }"
                :lang="langOf(b)" :title="b.title"
                :style="{ fontSize: `${fitTitle(b.title, single ? { max: 58, width: 620 } : { max: 40, width: 182 })}px` }"
              >
                {{ b.title }}
              </h3>
              <p class="mt-2 line-clamp-2 shrink-0" :class="{ 'text-xl': single }">{{ b.author }}</p>
              <FittedText v-if="single && b.about" class="my-2 leading-normal font-normal" :text="b.about" :max="3" />
              <button class="btn-outline mt-auto shrink-0" @click="moveBook(b.id, 'read', { undo: true })">
                <AppIcon name="check" />{{ t('done') }}
              </button>
            </div>
          </article>
        </TransitionGroup>
        <div v-if="invite" class="flex min-h-(--cover-h) flex-wrap items-center gap-x-5 gap-y-3">
          <button class="chip chip-solid" @click="$emit('spin')"><AppIcon name="dice" />{{ t('reelOpen') }}</button>
          <p>{{ t('reelInvite') }}</p>
        </div>
      </div>

      <Transition name="fade">
        <button v-if="back" :class="ARROW" class="-left-8.5" :aria-label="t('back')" @click="page(-1)"><AppIcon name="left" /></button>
      </Transition>
      <Transition name="fade">
        <button v-if="forth" :class="ARROW" class="right-7" :aria-label="t('forward')" @click="page(1)"><AppIcon name="right" /></button>
      </Transition>
    </div>

    <div
      class="pointer-events-none absolute inset-x-3.5 inset-y-2.5 rounded-xl border-3 border-dashed border-target transition-opacity duration-200"
      :class="isTarget ? 'opacity-100' : 'opacity-0'"
    ></div>
  </section>
</template>
