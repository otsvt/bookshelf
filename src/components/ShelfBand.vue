<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import BookCover from './BookCover.vue'
import { drag, startDrag, usePinned } from '../lib/drag.js'
import { fitTitle } from '../lib/look.js'
import { t } from '../lib/i18n.js'
import { moveBook } from '../lib/shelf.js'
import { langOf } from '../lib/text.js'

const BACKGROUNDS = { now: 'bg-band-now', want: 'bg-band-want', read: 'bg-band-read' }
const ARROW =
  'absolute top-[calc(50%-24px)] grid size-12 place-items-center rounded-full bg-white shadow-[0_4px_14px_#0002] transition-colors hover:bg-mist max-md:hidden'

const props = defineProps({ band: { type: Object, required: true } })
defineEmits(['open'])
const pinLeaving = usePinned(() => `[data-band="${props.band.id}"] [data-item]`)

const row = ref(null)
const back = ref(false)
const forth = ref(false)
const isTarget = computed(() => drag.over === props.band.id && drag.book?.status !== props.band.id)
const reading = computed(() => props.band.id === 'now')
const single = computed(() => reading.value && props.band.books.length === 1)

function measure() {
  const el = row.value
  if (!el) return
  back.value = el.scrollLeft > 8
  forth.value = el.scrollLeft + el.clientWidth < el.scrollWidth - 8
}
const page = (dir) => row.value.scrollBy({ left: dir * row.value.clientWidth * 0.8, behavior: 'smooth' })
const observer = new ResizeObserver(measure)
onMounted(() => { observer.observe(row.value); measure() })
onBeforeUnmount(() => observer.disconnect())

watch(() => props.band.books.map((b) => b.id).join(), async (now, before) => {
  await nextTick()
  // A new book goes first, so scroll back to the start of the band.
  if (now.length > before.length) row.value?.scrollTo({ left: 0, behavior: 'smooth' })
  measure()
  setTimeout(measure, 350)
})
</script>

<template>
  <section
    class="band relative grid shrink-0 grid-cols-[var(--spacing-label)_minmax(0,1fr)] pl-side transition-colors duration-200 max-md:block max-md:grow-0"
    :class="[
      isTarget ? 'bg-band-target' : BACKGROUNDS[band.id],
      { 'band-now': reading },
      band.books.length ? 'grow' : 'band-vacant',
    ]"
    :data-band="band.id"
  >
    <h2
      class="pt-7 pr-6 font-display text-[88px]/[0.86] font-black tracking-[-0.5px] max-xl:text-[66px] max-md:pt-4.5 max-md:text-[48px]"
    >
      {{ t(band.id) }}
    </h2>

    <div class="relative min-w-0">
      <div
        ref="row"
        class="relative -ml-5.5 flex min-h-[calc(var(--cover-h)+var(--pad)*2)] items-start gap-5.5 overflow-x-auto py-(--pad) pr-7 pl-5.5 [scrollbar-width:none]"
        @scroll.passive="measure"
      >
        <TransitionGroup name="book" @before-leave="pinLeaving" @after-leave="measure">
          <article v-for="b in band.books" :key="b.id" class="flex flex-none gap-5.5" data-item>
            <button
              class="h-(--cover-h) w-[calc(var(--cover-h)/1.5)] cursor-grab rounded-xs [transition:translate_.2s,opacity_.2s,width_.3s,height_.3s]"
              :class="drag.book?.id === b.id ? 'opacity-25' : 'hover:-translate-y-1'"
              :data-book="b.id" :aria-label="`${b.title}, ${b.author}`" :title="reading ? null : b.title"
              @pointerdown="startDrag($event, b)" @click="$emit('open', b.id)"
            >
              <BookCover :book="b" />
            </button>

            <!-- mt-auto keeps the button at the bottom, so it sits at the same height for every book -->
            <div
              v-if="reading" class="flex h-(--cover-h) flex-col pt-[3px]"
              :class="single ? 'ml-3.5 w-[min(660px,40vw)] max-md:w-[56vw]' : 'w-46'"
            >
              <h3
                class="line-clamp-4 shrink-0 pb-[3px] font-display leading-[0.95] font-black wrap-anywhere"
                :class="{ 'max-md:text-[36px]!': single }"
                :lang="langOf(b)" :title="b.title"
                :style="{ fontSize: `${fitTitle(b.title, single ? { max: 58, width: 620 } : { max: 40, width: 182 })}px` }"
              >
                {{ b.title }}
              </h3>
              <p class="mt-2 line-clamp-2 shrink-0" :class="{ 'text-xl': single }">{{ b.author }}</p>
              <p v-if="single && b.about" class="mt-2.5 mb-3.5 line-clamp-3 min-h-0 leading-normal font-normal">{{ b.about }}</p>
              <button class="btn-outline mt-auto shrink-0" @click="moveBook(b.id, 'read', { undo: true })">
                <AppIcon name="check" />{{ t('done') }}
              </button>
            </div>
          </article>
        </TransitionGroup>
      </div>

      <Transition name="fade">
        <button v-if="back" :class="ARROW" class="-left-[34px]" :aria-label="t('back')" @click="page(-1)"><AppIcon name="left" /></button>
      </Transition>
      <Transition name="fade">
        <button v-if="forth" :class="ARROW" class="right-7" :aria-label="t('forward')" @click="page(1)"><AppIcon name="right" /></button>
      </Transition>
    </div>

    <div
      class="pointer-events-none absolute inset-x-3.5 inset-y-2.5 rounded-[14px] border-3 border-dashed border-target transition-opacity duration-200"
      :class="isTarget ? 'opacity-100' : 'opacity-0'"
    ></div>
  </section>
</template>
