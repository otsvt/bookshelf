<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import type { Book, BookData } from '../types.ts'
import AppIcon from './AppIcon.vue'
import BookCover from './BookCover.vue'
import { GENRES, groupOf } from '../lib/genres.ts'
import { safeCover } from '../lib/backup.ts'
import { genreName, t } from '../lib/i18n.ts'
import { shrinkImage } from '../lib/image.ts'

const { initial = {} } = defineProps<{ heading: string; action: string; initial?: Partial<Book> }>()
const emit = defineEmits<{ save: [data: BookData]; cancel: [] }>()
const pick = ({ title = '', author = '', genre = '', year = '', about = '', cover = '' }: Partial<BookData>): BookData => ({ title, author, genre, year, about, cover })
const form = reactive(pick(initial))
const genre = computed({
  get: () => groupOf(form.genre),
  set: (v) => (form.genre = v),
})
const link = computed({
  get: () => (form.cover.startsWith('data:') ? '' : form.cover),
  set: (v) => (form.cover = v.trim()),
})
const preview = computed(() => ({ ...form, title: form.title || t('title'), cover: safeCover(form.cover), demo: initial.demo }))
const error = ref('')
const first = ref<HTMLInputElement | null>(null)
const file = ref<HTMLInputElement | null>(null)
onMounted(() => first.value?.focus({ preventScroll: true }))

async function choose(e: Event) {
  const picker = e.target as HTMLInputElement
  const f = picker.files?.[0]
  picker.value = ''
  if (!f) return
  try {
    form.cover = await shrinkImage(f)
    error.value = ''
  } catch {
    error.value = t('badImage')
  }
}
function save() {
  if (!form.title.trim()) {
    error.value = t('needTitle')
    first.value?.focus()
    return
  }
  if (form.cover && !safeCover(form.cover)) {
    error.value = t('badLink')
    return
  }
  emit('save', { ...form, title: form.title.trim(), author: form.author.trim() })
}
</script>

<template>
  <form class="flex h-full flex-col" novalidate @submit.prevent="save">
    <div
      class="grid min-h-0 flex-1 grid-cols-aside content-start gap-x-11 gap-y-7 overflow-auto px-15 pt-10 pb-6 max-lg:gap-x-7 max-lg:px-9 max-sm:grid-cols-1 max-sm:px-4.5 max-sm:py-5"
    >
      <h2 class="panel-title col-span-full">{{ heading }}</h2>
      <div class="flex w-55 flex-col items-start gap-3.5 max-lg:w-42 max-sm:w-32">
        <BookCover :book="preview" />
        <button type="button" class="btn-outline max-sm:px-2.5" @click="file?.click()">{{ t('pickImage') }}</button>
        <button v-if="form.cover" type="button" class="text-base underline underline-offset-3" @click="form.cover = ''">{{ t('noImage') }}</button>
        <input ref="file" type="file" accept="image/*" hidden @change="choose" />
      </div>
      <div class="grid gap-4">
        <label class="field">{{ t('title') }}<input ref="first" v-model="form.title" class="field-input" autocomplete="off" /></label>
        <label class="field">
          {{ t('author') }}
          <input v-model="form.author" class="field-input" autocomplete="off" :placeholder="t('authorHint')" />
        </label>
        <div class="flex gap-4">
          <label class="field min-w-0 flex-1">
            {{ t('genre') }}
            <select v-model="genre" class="field-input">
              <option value="">{{ t('noGenre') }}</option>
              <option v-if="genre && !GENRES.includes(genre)">{{ genre }}</option>
              <option v-for="g in GENRES" :key="g" :value="g">{{ genreName(g) }}</option>
            </select>
          </label>
          <label class="field w-30">{{ t('year') }}<input v-model="form.year" class="field-input" inputmode="numeric" maxlength="4" autocomplete="off" /></label>
        </div>
        <label class="field">{{ t('about') }}<textarea v-model="form.about" class="field-input resize-y leading-normal font-normal" rows="5"></textarea></label>
        <label class="field">{{ t('coverLink') }}<input v-model="link" class="field-input" type="url" placeholder="https://" autocomplete="off" /></label>
      </div>
    </div>
    <footer class="grid gap-4 px-15 pt-4.5 pb-7.5 max-lg:px-9 max-sm:px-4.5 max-sm:pt-3.5 max-sm:pb-4.5">
      <slot />
      <p v-if="error" class="text-danger" role="alert">{{ error }}</p>
      <div class="flex gap-2">
        <button class="chip chip-solid"><AppIcon name="check" />{{ action }}</button>
        <button type="button" class="chip" @click="emit('cancel')">{{ t('cancel') }}</button>
      </div>
    </footer>
  </form>
</template>
