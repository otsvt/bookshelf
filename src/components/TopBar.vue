<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import FilterMenu from './FilterMenu.vue'
import SyncMenu from './SyncMenu.vue'
import { authors, books, filter, genres, hasDemo, isFiltered, removeDemo, resetFilter } from '../lib/shelf.ts'
import { genreName, lang, LANGS, setLang, t } from '../lib/i18n.ts'
import { loadFromFile, saveToFile } from '../lib/backup.ts'
import { sync } from '../lib/sync.ts'
import { calm, resizeFrom } from '../lib/motion.ts'

const REPOSITORY = 'https://github.com/otsvt/bookshelf'

const emit = defineEmits<{ add: []; veil: [isShown: boolean] }>()
const searching = ref(false)
const more = ref(false)
const moreRoot = ref<HTMLElement | null>(null)
const picker = ref<HTMLInputElement | null>(null)
const searchBox = ref<HTMLElement | null>(null)
const addButton = ref<HTMLElement | null>(null)

watch(searching, async (isOpen) => {
  const parts = [searchBox.value, addButton.value].filter((el) => el !== null)
  const widths = parts.map((el) => el.getBoundingClientRect().width)
  const hadFocus = searchBox.value?.contains(document.activeElement)
  await nextTick()
  parts.forEach((el) => el.getAnimations().forEach((a) => a instanceof CSSTransition || a.cancel()))
  parts.forEach((el, i) => resizeFrom(el, widths[i] ?? 0))
  if (!calm()) searchBox.value?.querySelector('[data-fade]')?.animate({ opacity: [0, 1] }, { duration: 200, easing: 'ease' })
  if (isOpen || hadFocus) searchBox.value?.querySelector<HTMLElement>('input, button')?.focus({ preventScroll: true })
})

function closeSearch() {
  filter.query = ''
  searching.value = false
}
function pick(kind: 'genre' | 'author', value: string) {
  resetFilter()
  searching.value = false
  filter[kind] = value
  scrollTo({ top: 0 })
}
function all() {
  resetFilter()
  searching.value = false
}
function fromFile(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (file) loadFromFile(file)
  input.value = ''
}
function run(action: () => void) {
  more.value = false
  action()
}
const outside = (e: Event) => {
  if (!moreRoot.value?.contains(e.target as Node)) more.value = false
}
const esc = (e: KeyboardEvent) => {
  if (e.key === 'Escape') more.value = false
}
onMounted(() => { addEventListener('pointerdown', outside); addEventListener('keydown', esc) })
onBeforeUnmount(() => { removeEventListener('pointerdown', outside); removeEventListener('keydown', esc) })
</script>

<template>
  <header
    class="sticky top-0 z-20 flex h-bar shrink-0 items-center justify-between gap-4 bg-paper px-side text-lg max-md:flex-col max-md:items-stretch max-md:justify-center max-md:gap-1.5 max-md:text-base"
  >
    <nav class="flex shrink-0 items-center gap-2 max-md:-ml-2 max-md:gap-0.5" :aria-label="t('filters')">
      <button class="chip max-md:px-2" :class="{ 'chip-dark': !isFiltered }" @click="all">{{ t('allBooks') }}</button>
      <FilterMenu
        :label="t('genres')" :items="genres" :selected="filter.genre" :selected-name="genreName(filter.genre)"
        @pick="pick('genre', $event)" @open="emit('veil', $event)"
      />
      <FilterMenu
        :label="t('authors')" :items="authors" :selected="filter.author"
        @pick="pick('author', $event)" @open="emit('veil', $event)"
      />
    </nav>

    <div class="flex min-w-0 items-center gap-2 max-md:gap-1">
      <div
        ref="searchBox" class="rounded-lg transition-colors max-md:mr-auto"
        :class="{ 'w-80 min-w-0 bg-ink/7 focus-within:inset-ring focus-within:inset-ring-ink max-md:w-0 max-md:flex-1': searching }"
      >
        <label v-if="searching" class="flex items-center gap-2 px-3.5 py-2 max-md:px-2">
          <AppIcon name="search" /><span class="sr-only">{{ t('findOnShelf') }}</span>
          <input
            v-model="filter.query" data-fade class="w-0 flex-1 truncate leading-normal outline-none" :placeholder="t('titleOrAuthor')"
            @keydown.esc="closeSearch" @blur="filter.query || closeSearch()"
          />
          <button type="button" :aria-label="t('closeSearch')" @mousedown.prevent @click="closeSearch"><AppIcon name="close" /></button>
        </label>
        <button v-else class="chip max-md:px-2" :aria-label="t('find')" :disabled="!books.length" @click="searching = true">
          <AppIcon name="search" /><span data-fade class="max-lg:hidden">{{ t('find') }}</span>
        </button>
      </div>

      <button
        ref="addButton" class="chip chip-solid max-lg:px-3 max-md:gap-1 max-md:px-2.5 max-md:py-2" :aria-label="t('addBook')"
        @click="emit('add')"
      >
        <AppIcon name="plus" />
        <span class="max-lg:hidden" :class="{ 'max-md:inline': !searching }">{{ t('addBook') }}</span>
      </button>

      <div class="ml-1.5 flex text-base max-md:ml-0 max-md:text-sm" role="group" :aria-label="t('language')">
        <button
          v-for="l in LANGS" :key="l" class="px-1.5 py-2 transition-opacity max-md:px-1 hover:opacity-100"
          :class="lang === l ? 'underline decoration-2 underline-offset-4' : 'opacity-50'"
          :aria-pressed="lang === l" @click="setLang(l)"
        >
          {{ l.toUpperCase() }}
        </button>
      </div>

      <SyncMenu />

      <div ref="moreRoot" class="relative">
        <button
          class="chip p-3 max-md:px-1.5 max-md:py-2" :aria-label="t('more')" :aria-expanded="more" @click="more = !more"
        >
          <AppIcon name="more" class="stroke-3" />
        </button>
        <Transition name="menu">
          <div
            v-if="more"
            class="absolute top-full right-0 z-5 mt-2.5 w-75 rounded-xl bg-white p-2 text-base shadow-menu"
          >
            <button class="menu-item" :disabled="!books.length" @click="run(saveToFile)"><AppIcon name="save" />{{ t('saveFile') }}</button>
            <button class="menu-item" @click="run(() => picker?.click())"><AppIcon name="load" />{{ t('loadFile') }}</button>
            <button v-if="hasDemo" class="menu-item" @click="run(removeDemo)"><AppIcon name="trash" />{{ t('removeDemo') }}</button>
            <a class="menu-item" :href="REPOSITORY" target="_blank" rel="noopener" @click="more = false"><AppIcon name="github" />{{ t('viewOnGithub') }}</a>
            <p class="mt-1.5 border-t border-ink/10 p-3 text-sm font-normal opacity-75">{{ sync.on ? t('syncNote') : t('storageNote') }}</p>
          </div>
        </Transition>
        <input ref="picker" type="file" accept=".json,application/json" hidden @change="fromFile" />
      </div>
    </div>
  </header>
</template>
