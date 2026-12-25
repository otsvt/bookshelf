<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import type { BookData, FoundBook, Status } from '../types.ts'
import AppIcon from './AppIcon.vue'
import BookCover from './BookCover.vue'
import BookForm from './BookForm.vue'
import StatusSwitch from './StatusSwitch.vue'
import { details, searchCatalogs } from '../lib/search.ts'
import { t } from '../lib/i18n.ts'
import { addBook, findSame, notify } from '../lib/shelf.ts'
import { langOf } from '../lib/text.ts'

const { start = '' } = defineProps<{ start?: string }>()
const emit = defineEmits<{ close: [] }>()
const query = ref(start)
const status = ref<Status>('want')
const found = ref<FoundBook[]>([])
const state = ref<'idle' | 'loading' | 'done' | 'failed'>('idle')
const adding = reactive(new Set<string>())
const manual = ref(false)
const input = ref<HTMLInputElement | null>(null)
const message = computed(() => {
  if (state.value === 'failed') return t('catalogsDown')
  return state.value === 'done' && !found.value.length ? t('nothingFound') : ''
})
let request: AbortController | undefined
let timer: ReturnType<typeof setTimeout> | undefined

function search() {
  clearTimeout(timer)
  request?.abort()
  const q = query.value.trim()
  if (q.length < 3) {
    found.value = []
    state.value = 'idle'
    return
  }
  state.value = 'loading'
  timer = setTimeout(async () => {
    const mine = (request = new AbortController())
    let fresh = true
    const { failed } = await searchCatalogs(q, mine.signal, (list) => {
      if (!list.length && fresh) return
      fresh = false
      found.value = list
    })
    if (mine.signal.aborted) return
    if (fresh) found.value = []
    state.value = failed && fresh ? 'failed' : 'done'
  }, 450)
}
watch(query, search)
onMounted(() => {
  input.value?.focus({ preventScroll: true })
  if (query.value) search()
})
onBeforeUnmount(() => { clearTimeout(timer); request?.abort() })

async function add(item: FoundBook) {
  const to = status.value
  adding.add(item.key)
  const book = await details(item)
  adding.delete(item.key)
  if (!findSame(book)) addBook(book, to)
}
function saveManual(data: BookData) {
  if (findSame(data)) return notify(t('alreadyThere'))
  addBook(data, status.value)
  notify(t('moved', data.title, t(status.value)))
  emit('close')
}
</script>

<template>
  <Transition name="fade" mode="out-in">
    <BookForm v-if="manual" :heading="t('newBook')" :action="t('putOnShelf')" :initial="{ title: query }" @save="saveManual" @cancel="manual = false">
      <StatusSwitch v-model="status" />
    </BookForm>
    <div v-else class="flex h-full flex-col">
      <header class="grid gap-4.5 px-15 pt-10 pb-5.5 max-lg:px-9 max-sm:px-4.5 max-sm:pt-5 max-sm:pb-4">
        <h2 class="panel-title">{{ t('addBook') }}</h2>
        <label
          class="flex items-center gap-3 rounded-lg border border-transparent bg-white px-4 transition-colors focus-within:border-ink"
        >
          <AppIcon name="search" /><span class="sr-only">{{ t('query') }}</span>
          <input
            ref="input" v-model="query" class="min-w-0 flex-1 py-3.5 text-lg outline-none"
            :placeholder="t('query')" autocomplete="off"
          />
          <span
            v-if="state === 'loading'" class="size-5 animate-spin rounded-full border-2 border-ink/20 border-t-ink"
            role="status" :aria-label="t('searching')"
          ></span>
        </label>
        <StatusSwitch v-model="status" />
      </header>

      <div class="min-h-0 flex-1 overflow-auto px-15 pt-2 pb-5 max-lg:px-9 max-sm:px-4.5" aria-live="polite">
        <TransitionGroup
          name="found" tag="ul"
          class="grid grid-cols-2 gap-x-8 gap-y-6.5 max-sm:grid-cols-1"
        >
          <li v-for="b in found" :key="b.key" class="flex min-w-0 gap-4.5">
            <div class="w-24 flex-none"><BookCover :book="{ ...b, cover: b.thumb }" /></div>
            <!-- mt-auto keeps the button level with the bottom of the cover, however long the title is -->
            <div class="flex min-w-0 flex-1 flex-col">
              <h3
                class="line-clamp-2 pb-0.5 font-display text-2xl font-black wrap-anywhere"
                :lang="langOf(b)" :title="b.title"
              >
                {{ b.title }}
              </h3>
              <p class="mt-1 line-clamp-2 text-base font-normal">{{ [b.author, b.year].filter(Boolean).join(', ') }}</p>
              <button class="btn-outline mt-auto" :disabled="adding.has(b.key) || !!findSame(b)" @click="add(b)">
                <AppIcon :name="findSame(b) ? 'check' : 'plus'" />
                {{ findSame(b) ? t(findSame(b)!.status) : adding.has(b.key) ? t('adding') : t('toShelf') }}
              </button>
            </div>
          </li>
        </TransitionGroup>
        <p v-if="message" class="max-w-140 text-lg leading-normal font-normal">{{ message }}</p>
      </div>

      <footer class="pt-3.5 pr-15 pb-6.5 pl-11.5 max-lg:pl-5.5 max-sm:px-1 max-sm:pt-2 max-sm:pb-3.5">
        <button class="chip" :class="{ 'chip-solid': message }" @click="manual = true"><AppIcon name="edit" />{{ t('fillMyself') }}</button>
      </footer>
    </div>
  </Transition>
</template>
