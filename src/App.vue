<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import type { Panel } from './types.ts'
import AddBook from './components/AddBook.vue'
import AppIcon from './components/AppIcon.vue'
import BookCover from './components/BookCover.vue'
import BookDetails from './components/BookDetails.vue'
import BookReel from './components/BookReel.vue'
import ShelfBand from './components/ShelfBand.vue'
import SidePanel from './components/SidePanel.vue'
import TopBar from './components/TopBar.vue'
import { drag, setGhost, usePinned } from './lib/drag.ts'
import { t } from './lib/i18n.ts'
import { look } from './lib/look.ts'
import { addDemo, bands, books, canSpin, filter, ready, start, toast, visible } from './lib/shelf.ts'
import { startSync } from './lib/sync.ts'

const HEADING = 'font-display text-8xl font-black wrap-anywhere max-md:text-5xl'

const panel = ref<Panel | null>(null)
const veil = ref(false)
const openBook = computed(() => {
  const p = panel.value
  return p?.type === 'book' ? books.value.find((b) => b.id === p.id) : undefined
})
const panelOpen = computed(() => !!openBook.value || (!!panel.value && panel.value.type !== 'book'))

const shown = computed(() => bands.value.filter((b) => b.books.length || (b.id === 'now' && canSpin.value) || (drag.book && !drag.flying)))
const filled = computed(() => bands.value.filter((b) => b.books.length).length)

function undo() {
  toast.value?.undo?.()
  toast.value = null
}
async function add(query = '') {
  panel.value = null
  await nextTick()
  panel.value = { type: 'add', query }
}
const pinLeaving = usePinned(() => '[data-band]')
onMounted(async () => {
  await start()
  await startSync()
})
</script>

<template>
  <div class="flex min-h-screen flex-col" :inert="panelOpen">
    <h1 class="sr-only">{{ t('appName') }}</h1>
    <TopBar @add="add()" @veil="veil = $event" />

    <main v-if="ready" class="relative flex grow flex-col" :style="{ '--n': Math.max(1, filled) }">
      <TransitionGroup name="band" @before-leave="pinLeaving">
        <ShelfBand
          v-for="b in shown" :key="b.id" :band="b" :invite="b.id === 'now' && canSpin"
          @open="panel = { type: 'book', id: $event }" @spin="panel = { type: 'reel' }"
        />
      </TransitionGroup>

      <section v-if="!books.length" class="grid justify-items-start gap-5 px-side py-32">
        <h2 :class="HEADING">{{ t('emptyTitle') }}</h2>
        <p class="max-w-130 text-xl leading-normal font-normal">{{ t('emptyText') }}</p>
        <div class="mt-2 flex flex-wrap gap-2">
          <button class="chip chip-solid" @click="add()"><AppIcon name="plus" />{{ t('addFirst') }}</button>
          <button class="chip" @click="addDemo">{{ t('showDemo') }}</button>
        </div>
      </section>
      <section v-else-if="!visible.length" class="grid justify-items-start gap-5 px-side py-32">
        <h2 :class="HEADING">{{ t('notOnShelf') }}</h2>
        <div class="mt-2"><button class="chip chip-solid" @click="add(filter.query)"><AppIcon name="search" />{{ t('searchCatalogs', filter.query.trim()) }}</button></div>
      </section>
    </main>
    <Transition name="fade"><div v-if="veil" class="fixed inset-x-0 top-bar bottom-0 z-10 bg-ink/33"></div></Transition>
  </div>

  <Transition name="panel">
    <SidePanel v-if="openBook" :label="openBook.title" :tint="look(openBook).color" @close="panel = null">
      <BookDetails :book="openBook" @close="panel = null" />
    </SidePanel>
    <SidePanel v-else-if="panel?.type === 'add'" :label="t('addBook')" @close="panel = null">
      <AddBook :start="panel.query" @close="panel = null" />
    </SidePanel>
    <SidePanel v-else-if="panel?.type === 'reel'" :label="t('reelTitle')" @close="panel = null">
      <BookReel @close="panel = null" />
    </SidePanel>
  </Transition>

  <div
    v-if="drag.book" :ref="setGhost"
    class="pointer-events-none fixed z-60 rotate-5 animate-lift drop-shadow-ghost"
    :style="{ width: `${drag.width}px`, left: `${drag.x}px`, top: `${drag.y}px` }"
  >
    <BookCover :book="drag.book" />
  </div>

  <Transition name="toast">
    <div v-if="toast" :key="toast.key" role="status"
      class="fixed inset-x-4 bottom-7 z-70 mx-auto flex w-fit items-center gap-5 rounded-lg bg-ink px-5 py-3.5 text-base text-white shadow-toast"
    >
      <span>{{ toast.text }}</span>
      <button v-if="toast.undo" class="font-semibold underline underline-offset-3" @click="undo">{{ t('undo') }}</button>
    </div>
  </Transition>
</template>
