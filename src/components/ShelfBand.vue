<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import BookCover from './BookCover.vue'
import { drag, startDrag, usePinned } from '../lib/drag.js'
import { fitTitle } from '../lib/look.js'
import { t } from '../lib/i18n.js'
import { moveBook } from '../lib/shelf.js'
import { langOf } from '../lib/text.js'

const props = defineProps({ band: { type: Object, required: true } })
defineEmits(['open'])
const pinLeaving = usePinned(() => `[data-band="${props.band.id}"] .item`)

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
  <section class="band" :class="[band.id, { target: isTarget, vacant: !band.books.length }]" :data-band="band.id">
    <h2>{{ t(band.id) }}</h2>
    <div class="stage">
      <div ref="row" class="row" @scroll.passive="measure">
        <TransitionGroup name="book" @before-leave="pinLeaving" @after-leave="measure">
          <article v-for="b in band.books" :key="b.id" class="item" :class="{ reading, single }">
            <button
              class="face" :data-book="b.id" :class="{ lifted: drag.book?.id === b.id }"
              :aria-label="`${b.title}, ${b.author}`" :title="reading ? null : b.title"
              @pointerdown="startDrag($event, b)" @click="$emit('open', b.id)"
            >
              <BookCover :book="b" />
            </button>
            <div v-if="reading" class="info">
              <h3 :lang="langOf(b)" :title="b.title" :style="{ fontSize: `${fitTitle(b.title, single ? { max: 58, width: 620 } : { max: 40, width: 182 })}px` }">{{ b.title }}</h3>
              <p class="by">{{ b.author }}</p>
              <p v-if="single && b.about" class="about">{{ b.about }}</p>
              <button class="outline done" @click="moveBook(b.id, 'read', { undo: true })"><AppIcon name="check" />{{ t('done') }}</button>
            </div>
          </article>
        </TransitionGroup>
      </div>
      <Transition name="fade"><button v-if="back" class="arrow prev" :aria-label="t('back')" @click="page(-1)"><AppIcon name="left" /></button></Transition>
      <Transition name="fade"><button v-if="forth" class="arrow next" :aria-label="t('forward')" @click="page(1)"><AppIcon name="right" /></button></Transition>
    </div>
  </section>
</template>

<style scoped>
.band {
  --pad: 29px;
  /* Cover height: bands split the screen evenly without getting too small or too large. */
  --h: clamp(224px, calc((100vh - var(--bar)) / var(--n, 3) - var(--pad) * 2), 372px);
  position: relative; display: grid; grid-template-columns: var(--label) minmax(0, 1fr);
  padding-left: var(--side); flex: 1 0 auto; transition: background 0.2s ease;
}
.now { background: var(--band-now); --h: clamp(224px, calc((100vh - var(--bar)) / var(--n, 3) - var(--pad) * 2 - 14px), 372px); }
.want { background: var(--band-want); }
.read { background: var(--band-read); }
.target { background: var(--band-target); }
.band::after {
  content: ''; position: absolute; inset: 10px 14px; border: 3px dashed var(--target); border-radius: 14px;
  opacity: 0; pointer-events: none; transition: opacity 0.2s ease;
}
.target::after { opacity: 1; }
h2 { padding: 28px 24px 0 0; font: 900 88px/0.86 var(--display); letter-spacing: -0.5px; }
.vacant.vacant { --h: 70px; flex-grow: 0; }
.stage { position: relative; min-width: 0; }
.row {
  position: relative; align-items: flex-start; display: flex; gap: 22px; margin-left: -22px; padding: var(--pad) 28px var(--pad) 22px;
  min-height: calc(var(--h) + var(--pad) * 2); overflow-x: auto; scrollbar-width: none;
}
.row::-webkit-scrollbar { display: none; }
.item { flex: none; display: flex; gap: 22px; }
.face { display: block; width: calc(var(--h) / 1.5); height: var(--h); border-radius: 2px; cursor: grab; transition: transform 0.2s ease, opacity 0.2s ease, width var(--move), height var(--move); }
.face:hover { transform: translateY(-4px); }
.face.lifted { opacity: 0.25; transform: none; }

/* The button is pinned to the bottom, so it sits at the same height for every book. */
.info { display: flex; flex-direction: column; width: 184px; height: var(--h); padding-top: 3px; }
.info h3 {
  font: 900 40px/0.95 var(--display); overflow-wrap: anywhere;
  display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 4; overflow: hidden; padding-bottom: 3px; flex-shrink: 0;
}
.by { margin-top: 8px; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; flex-shrink: 0; }
.done { margin-top: auto; flex-shrink: 0; }
.single .info { width: min(660px, 40vw); margin-left: 14px; }
.single .by { font-size: 20px; }
.about {
  margin: 10px 0 14px; font-weight: 400; line-height: 1.5; min-height: 0;
  display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden;
}

.arrow {
  position: absolute; top: calc(50% - 24px); width: 48px; height: 48px; border-radius: 50%;
  display: grid; place-items: center; background: #fff; box-shadow: 0 4px 14px #0002; transition: background var(--quick);
}
.arrow:hover { background: #e1e8e3; }
.next { right: 28px; }
.prev { left: -34px; }

.book-move { transition: transform var(--move); }
.book-enter-active { transition: opacity 0.3s ease; }
.book-leave-active { position: absolute; transition: opacity 0.14s ease; }
.book-enter-from, .book-leave-to { opacity: 0; }

@media (max-width: 1200px) { h2 { font-size: 66px; } }
@media (max-width: 860px) {
  .band { flex-grow: 0; --h: 200px; --pad: 18px; display: block; }
  .now { --h: 200px; }
  .vacant.vacant { --h: 20px; }
  h2 { padding-top: 18px; font-size: 48px; }
  .row { --pad: 14px; }
  .arrow { display: none; }
  .single .info { width: 56vw; }
  .single .info h3 { font-size: 36px !important; }
}
</style>
