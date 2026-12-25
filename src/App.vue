<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import AddBook from './components/AddBook.vue'
import AppIcon from './components/AppIcon.vue'
import BookCover from './components/BookCover.vue'
import BookDetails from './components/BookDetails.vue'
import ShelfBand from './components/ShelfBand.vue'
import SidePanel from './components/SidePanel.vue'
import TopBar from './components/TopBar.vue'
import { drag, setGhost, usePinned } from './lib/drag.js'
import { look } from './lib/look.js'
import { addDemo, bands, books, filter, ready, start, toast, visible } from './lib/shelf.js'

const panel = ref(null) // { type: 'book', id } или { type: 'add', query }
const veil = ref(false)
const openBook = computed(() => panel.value?.type === 'book' && books.value.find((b) => b.id === panel.value.id))
const panelOpen = computed(() => panel.value?.type === 'add' || !!openBook.value)

// Пустые полосы скрыты, но во время перетаскивания на них нужно куда-то положить книгу.
const shown = computed(() => bands.value.filter((b) => b.books.length || (drag.book && !drag.flying)))
const filled = computed(() => bands.value.filter((b) => b.books.length).length)

function undo() {
  toast.value.undo()
  toast.value = null
}
async function add(query = '') {
  panel.value = null
  await nextTick()
  panel.value = { type: 'add', query }
}
const pinLeaving = usePinned(() => '[data-band]')
onMounted(start)
</script>

<template>
  <div :inert="panelOpen">
    <h1 class="sr">Книжная полка</h1>
    <TopBar @add="add()" @veil="veil = $event" />

    <main v-if="ready" :style="{ '--n': Math.max(1, filled) }">
      <TransitionGroup name="band" @before-leave="pinLeaving">
        <ShelfBand v-for="b in shown" :key="b.id" :band="b" @open="panel = { type: 'book', id: $event }" />
      </TransitionGroup>

      <section v-if="!books.length" class="empty">
        <h2>Полка пока пустая</h2>
        <p>Найдите книгу по названию или автору. Обложка, описание и жанр подтянутся сами.</p>
        <div>
          <button class="chip solid" @click="add()"><AppIcon name="plus" />Добавить первую книгу</button>
          <button class="chip" @click="addDemo">Посмотреть на примере</button>
        </div>
      </section>
      <section v-else-if="!visible.length" class="empty">
        <h2>На полке такой нет</h2>
        <div><button class="chip solid" @click="add(filter.query)"><AppIcon name="search" />Искать «{{ filter.query.trim() }}» в каталогах</button></div>
      </section>
    </main>
    <Transition name="fade"><div v-if="veil" class="veil"></div></Transition>
  </div>

  <Transition name="panel">
    <SidePanel v-if="openBook" :label="openBook.title" :tint="look(openBook).color" @close="panel = null">
      <BookDetails :book="openBook" @close="panel = null" />
    </SidePanel>
    <SidePanel v-else-if="panel?.type === 'add'" label="Добавить книгу" @close="panel = null">
      <AddBook :start="panel.query" @close="panel = null" />
    </SidePanel>
  </Transition>

  <div
    v-if="drag.book" :ref="setGhost" class="ghost"
    :style="{ width: `${drag.width}px`, left: `${drag.x}px`, top: `${drag.y}px` }"
  >
    <BookCover :book="drag.book" />
  </div>

  <Transition name="toast">
    <div v-if="toast" :key="toast.key" class="toast" role="status">
      <span>{{ toast.text }}</span>
      <button v-if="toast.undo" @click="undo">Вернуть</button>
    </div>
  </Transition>
</template>

<style scoped>
main { position: relative; display: flex; flex-direction: column; min-height: calc(100vh - var(--bar)); }
.veil { position: fixed; inset: var(--bar) 0 0; z-index: 10; background: var(--veil); }
.empty { padding: 14vh var(--side); display: grid; gap: 20px; justify-items: start; }
.empty h2 { font: 900 88px/0.86 var(--display); overflow-wrap: anywhere; }
.empty p { max-width: 520px; font-size: 20px; font-weight: 400; line-height: 1.5; }
.empty div { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
.ghost {
  position: fixed; z-index: 60; pointer-events: none; transform: rotate(5deg);
  filter: drop-shadow(0 24px 30px #0005); animation: lift 0.18s ease;
}
@keyframes lift { from { transform: none; filter: none; } }
.toast {
  position: fixed; z-index: 70; left: 50%; bottom: 28px; transform: translateX(-50%);
  display: flex; gap: 20px; align-items: center; width: max-content; max-width: calc(100vw - 32px); padding: 14px 20px;
  background: var(--ink); color: #fff; border-radius: 10px; box-shadow: 0 14px 40px #1a2a2a60; font-size: 16px;
}
.toast button { font-weight: 600; text-decoration: underline; text-underline-offset: 3px; }
.toast-enter-active, .toast-leave-active { transition: opacity 0.22s ease, transform 0.22s ease; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translate(-50%, 14px); }
@media (max-width: 860px) { .empty h2 { font-size: 54px; } }
</style>
<style>
.band-move { transition: transform var(--move); }
.band-enter-active { transition: opacity 0.25s ease; }
.band-leave-active { position: absolute !important; width: 100%; transition: opacity 0.12s ease; }
.band-enter-from, .band-leave-to { opacity: 0; }
</style>
