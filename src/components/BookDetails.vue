<script setup>
import { computed, ref } from 'vue'
import AppIcon from './AppIcon.vue'
import BookCover from './BookCover.vue'
import BookForm from './BookForm.vue'
import StatusSwitch from './StatusSwitch.vue'
import { fitTitle } from '../lib/look.js'
import { genreName, t } from '../lib/i18n.js'
import { moveBook, removeBook, updateBook } from '../lib/shelf.js'
import { langOf } from '../lib/text.js'

const props = defineProps({ book: { type: Object, required: true } })
const emit = defineEmits(['close'])
const editing = ref(false)
const status = computed({ get: () => props.book.status, set: (s) => moveBook(props.book.id, s) })
const facts = computed(() => [genreName(props.book.genre), props.book.year].filter(Boolean).join(', '))

function save(patch) {
  updateBook(props.book.id, patch)
  editing.value = false
}
function remove() {
  emit('close')
  removeBook(props.book.id)
}
</script>

<template>
  <Transition name="fade" mode="out-in">
    <BookForm v-if="editing" :heading="t('editBook')" :initial="book" :action="t('save')" @save="save" @cancel="editing = false" />
    <div v-else class="flex h-full flex-col">
      <div
        class="grid min-h-0 flex-1 grid-cols-[minmax(0,380px)_minmax(0,1fr)] content-start gap-12.5 overflow-auto px-15 pt-26 pb-8 max-lg:gap-8 max-lg:px-9 max-sm:grid-cols-1 max-sm:gap-5.5 max-sm:px-4.5 max-sm:py-7"
      >
        <div class="max-w-[calc((100vh-330px)/1.5)] min-w-45 max-sm:w-[46%] max-sm:min-w-0"><BookCover :book="book" /></div>
        <div>
          <p class="text-[21px]">{{ book.author }}</p>
          <h2
            class="mt-3.5 mb-5 font-display text-(length:--size) leading-[0.88] font-black tracking-[-1px] wrap-anywhere max-lg:text-[length:min(var(--size),72px)] max-sm:text-[length:min(var(--size),52px)]"
            :lang="langOf(book)" :style="{ '--size': `${fitTitle(book.title, { max: 104, width: 390 })}px` }"
          >
            {{ book.title }}
          </h2>
          <p v-if="facts" class="mb-3.5 opacity-70">{{ facts }}</p>
          <p class="text-lg leading-[1.55] font-normal whitespace-pre-line">{{ book.about }}</p>
        </div>
      </div>
      <footer class="px-15 pt-5 pb-7.5 max-lg:px-9 max-sm:px-4.5 max-sm:pt-3.5 max-sm:pb-4.5">
        <StatusSwitch v-model="status" />
        <div class="mt-4.5 -ml-3.5 flex gap-2">
          <button class="chip text-danger" @click="remove"><AppIcon name="trash" />{{ t('remove') }}</button>
          <button class="chip" @click="editing = true"><AppIcon name="edit" />{{ t('edit') }}</button>
        </div>
      </footer>
    </div>
  </Transition>
</template>
