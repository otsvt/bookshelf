<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import AppIcon from './AppIcon.vue'
import FilterMenu from './FilterMenu.vue'
import { authors, books, filter, genres, hasDemo, isFiltered, removeDemo, resetFilter } from '../lib/shelf.js'
import { genreName, lang, LANGS, setLang, t } from '../lib/i18n.js'
import { loadFromFile, saveToFile } from '../lib/backup.js'

const emit = defineEmits(['add', 'veil'])
const searching = ref(false)
const more = ref(false)
const moreRoot = ref(null)
const picker = ref(null)

function closeSearch() {
  filter.query = ''
  searching.value = false
}
function pick(kind, value) {
  resetFilter()
  searching.value = false
  filter[kind] = value
  scrollTo({ top: 0 })
}
function all() {
  resetFilter()
  searching.value = false
}
function fromFile(e) {
  const [file] = e.target.files
  if (file) loadFromFile(file)
  e.target.value = ''
}
function run(action) {
  more.value = false
  action()
}
const outside = (e) => !moreRoot.value?.contains(e.target) && (more.value = false)
const esc = (e) => e.key === 'Escape' && (more.value = false)
onMounted(() => { addEventListener('pointerdown', outside); addEventListener('keydown', esc) })
onBeforeUnmount(() => { removeEventListener('pointerdown', outside); removeEventListener('keydown', esc) })
</script>

<template>
  <header class="bar">
    <nav class="filters" :aria-label="t('filters')">
      <button class="chip" :class="{ on: !isFiltered }" @click="all">{{ t('allBooks') }}</button>
      <FilterMenu :label="t('genres')" :items="genres" :selected="filter.genre" :selected-name="genreName(filter.genre)" @pick="pick('genre', $event)" @open="emit('veil', $event)" />
      <FilterMenu :label="t('authors')" :items="authors" :selected="filter.author" @pick="pick('author', $event)" @open="emit('veil', $event)" />
    </nav>

    <div class="tools">
      <Transition name="fade" mode="out-in">
        <label v-if="searching" class="find" @vue:mounted="$event.el.querySelector('input').focus()">
          <AppIcon name="search" /><span class="sr">{{ t('findOnShelf') }}</span>
          <input v-model="filter.query" :placeholder="t('titleOrAuthor')" @keydown.esc="closeSearch" @blur="filter.query || closeSearch()" />
          <button type="button" :aria-label="t('closeSearch')" @click="closeSearch"><AppIcon name="close" /></button>
        </label>
        <button v-else class="chip" :aria-label="t('find')" :disabled="!books.length" @click="searching = true"><AppIcon name="search" /><span class="wide">{{ t('find') }}</span></button>
      </Transition>
      <button class="chip solid" :aria-label="t('addBook')" @click="emit('add')"><AppIcon name="plus" /><span class="wide">{{ t('addBook') }}</span></button>
      <div class="langs" role="group" :aria-label="t('language')">
        <button v-for="l in LANGS" :key="l" :class="{ chosen: lang === l }" :aria-pressed="lang === l" @click="setLang(l)">{{ l.toUpperCase() }}</button>
      </div>
      <div ref="moreRoot" class="more">
        <button class="chip dots" :aria-label="t('more')" :aria-expanded="more" @click="more = !more"><AppIcon name="more" /></button>
        <Transition name="menu">
          <div v-if="more" class="sheet">
            <button :disabled="!books.length" @click="run(saveToFile)"><AppIcon name="save" />{{ t('saveFile') }}</button>
            <button @click="run(() => picker.click())"><AppIcon name="load" />{{ t('loadFile') }}</button>
            <button v-if="hasDemo" @click="run(removeDemo)"><AppIcon name="trash" />{{ t('removeDemo') }}</button>
            <p>{{ t('storageNote') }}</p>
          </div>
        </Transition>
        <input ref="picker" type="file" accept=".json,application/json" hidden @change="fromFile" />
      </div>
    </div>
  </header>
</template>

<style scoped>
.bar {
  position: sticky; top: 0; z-index: 20; height: var(--bar); padding: 0 var(--side);
  display: flex; align-items: center; justify-content: space-between; gap: 16px;
  background: var(--paper); font-size: 19px;
}
.filters, .tools { display: flex; align-items: center; gap: 8px; }
.find { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-radius: 8px; background: #22302f12; }
.find input { width: 230px; border: 0; background: none; outline: none; }
.find:focus-within { box-shadow: inset 0 0 0 1.5px var(--ink); }
.find button { display: flex; }
.langs { display: flex; margin-left: 6px; font-size: 16px; }
.langs button { padding: 8px 6px; opacity: 0.5; transition: opacity var(--quick); }
.langs button:hover, .langs .chosen { opacity: 1; }
.langs .chosen { text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 5px; }
.more { position: relative; }
.dots { padding: 12px; }
.dots .icon { stroke-width: 3; }
.sheet {
  position: absolute; right: 0; top: calc(100% + 10px); width: 300px; padding: 8px; z-index: 5;
  background: #fff; border-radius: 12px; box-shadow: 0 20px 60px #1a2a2a50; font-size: 16px;
}
.sheet button { display: flex; align-items: center; gap: 12px; width: 100%; padding: 11px 12px; border-radius: 8px; transition: background var(--quick); }
.sheet button:hover:not(:disabled) { background: #e1e8e3; }
.sheet button:disabled { opacity: 0.45; cursor: default; }
.sheet p { margin-top: 6px; padding: 12px; border-top: 1px solid #e3e6e3; font-size: 14px; font-weight: 400; opacity: 0.75; }
.menu-enter-active, .menu-leave-active { transition: opacity 0.18s ease, transform 0.18s ease; }
.menu-enter-from, .menu-leave-to { opacity: 0; transform: translateY(-8px); }
@media (max-width: 1080px) { .wide { display: none; } .chip.solid { padding: 12px; } }
@media (max-width: 860px) {
  .bar { font-size: 16px; flex-direction: column; align-items: stretch; justify-content: center; gap: 6px; }
  .filters { gap: 2px; margin-left: -9px; }
  .tools { position: relative; }
  .tools .wide { display: inline; }
  .langs { margin-left: 0; font-size: 15px; }
  .chip.solid { padding: 9px 14px; }
  .chip { padding: 8px 9px; gap: 4px; }
  .filters .chip, .filters :deep(.chip) { padding: 8px 9px; gap: 4px; max-width: 40vw; overflow: hidden; }
  .find { flex: 1; min-width: 0; }
  .find input { flex: 1; width: 0; }
  .find ~ .solid .wide { display: none; }
  .tools > .chip:first-child { flex: none; margin-right: auto; }
  .tools > .chip:first-child .wide { display: none; }
}
</style>
