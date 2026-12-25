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
  <header
    class="sticky top-0 z-20 flex h-bar items-center justify-between gap-4 bg-paper px-side text-[19px] max-md:flex-col max-md:items-stretch max-md:justify-center max-md:gap-1.5 max-md:text-base"
  >
    <nav class="flex items-center gap-2 max-md:-ml-[9px] max-md:gap-0.5" :aria-label="t('filters')">
      <button class="chip max-md:px-[9px]" :class="{ 'chip-dark': !isFiltered }" @click="all">{{ t('allBooks') }}</button>
      <FilterMenu
        :label="t('genres')" :items="genres" :selected="filter.genre" :selected-name="genreName(filter.genre)"
        @pick="pick('genre', $event)" @open="emit('veil', $event)"
      />
      <FilterMenu
        :label="t('authors')" :items="authors" :selected="filter.author"
        @pick="pick('author', $event)" @open="emit('veil', $event)"
      />
    </nav>

    <div class="flex items-center gap-2">
      <Transition name="fade" mode="out-in">
        <label
          v-if="searching"
          class="flex items-center gap-2.5 rounded-lg bg-ink/7 px-3 py-2 focus-within:inset-ring-[1.5px] focus-within:inset-ring-ink max-md:min-w-0 max-md:flex-1"
          @vue:mounted="$event.el.querySelector('input').focus()"
        >
          <AppIcon name="search" /><span class="sr-only">{{ t('findOnShelf') }}</span>
          <input
            v-model="filter.query" class="w-[230px] leading-normal outline-none max-md:w-0 max-md:flex-1" :placeholder="t('titleOrAuthor')"
            @keydown.esc="closeSearch" @blur="filter.query || closeSearch()"
          />
          <button type="button" :aria-label="t('closeSearch')" @click="closeSearch"><AppIcon name="close" /></button>
        </label>
        <button
          v-else class="chip max-md:mr-auto max-md:px-[9px]" :aria-label="t('find')" :disabled="!books.length"
          @click="searching = true"
        >
          <AppIcon name="search" /><span class="max-lg:hidden">{{ t('find') }}</span>
        </button>
      </Transition>

      <button
        class="chip chip-solid max-lg:px-3 max-md:gap-1 max-md:px-3.5 max-md:py-[9px]" :aria-label="t('addBook')"
        @click="emit('add')"
      >
        <AppIcon name="plus" />
        <span class="max-lg:hidden" :class="{ 'max-md:inline': !searching }">{{ t('addBook') }}</span>
      </button>

      <div class="ml-1.5 flex text-base max-md:ml-0 max-md:text-[15px]" role="group" :aria-label="t('language')">
        <button
          v-for="l in LANGS" :key="l" class="px-1.5 py-2 transition-opacity hover:opacity-100"
          :class="lang === l ? 'underline decoration-2 underline-offset-[5px]' : 'opacity-50'"
          :aria-pressed="lang === l" @click="setLang(l)"
        >
          {{ l.toUpperCase() }}
        </button>
      </div>

      <div ref="moreRoot" class="relative">
        <button
          class="chip p-3 max-md:px-[9px] max-md:py-2" :aria-label="t('more')" :aria-expanded="more" @click="more = !more"
        >
          <AppIcon name="more" class="stroke-3" />
        </button>
        <Transition name="menu">
          <div
            v-if="more"
            class="absolute top-[calc(100%+10px)] right-0 z-5 w-[300px] rounded-xl bg-white p-2 text-base shadow-menu"
          >
            <button class="menu-item" :disabled="!books.length" @click="run(saveToFile)"><AppIcon name="save" />{{ t('saveFile') }}</button>
            <button class="menu-item" @click="run(() => picker.click())"><AppIcon name="load" />{{ t('loadFile') }}</button>
            <button v-if="hasDemo" class="menu-item" @click="run(removeDemo)"><AppIcon name="trash" />{{ t('removeDemo') }}</button>
            <p class="mt-1.5 border-t border-[#e3e6e3] p-3 text-sm font-normal opacity-75">{{ t('storageNote') }}</p>
          </div>
        </Transition>
        <input ref="picker" type="file" accept=".json,application/json" hidden @change="fromFile" />
      </div>
    </div>
  </header>
</template>
