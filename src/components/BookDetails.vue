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
    <div v-else class="details">
      <div class="body">
        <div class="cover-box"><BookCover :book="book" /></div>
        <div>
          <p class="by">{{ book.author }}</p>
          <h2 :lang="langOf(book)" :style="{ '--size': `${fitTitle(book.title, { max: 104, width: 390 })}px` }">{{ book.title }}</h2>
          <p v-if="facts" class="facts">{{ facts }}</p>
          <p class="about">{{ book.about }}</p>
        </div>
      </div>
      <footer>
        <StatusSwitch v-model="status" />
        <div class="actions">
          <button class="chip danger" @click="remove"><AppIcon name="trash" />{{ t('remove') }}</button>
          <button class="chip" @click="editing = true"><AppIcon name="edit" />{{ t('edit') }}</button>
        </div>
      </footer>
    </div>
  </Transition>
</template>

<style scoped>
.details { display: flex; flex-direction: column; height: 100%; }
.body {
  flex: 1; min-height: 0; overflow: auto; padding: 104px 60px 32px;
  display: grid; grid-template-columns: minmax(0, 380px) minmax(0, 1fr); gap: 50px; align-content: start;
}
.cover-box { max-width: calc((100vh - 330px) / 1.5); min-width: 180px; }
.by { font-size: 21px; }
h2 { margin: 14px 0 20px; font: 900 var(--size)/0.88 var(--display); letter-spacing: -1px; overflow-wrap: anywhere; }
.facts { margin-bottom: 14px; opacity: 0.7; }
.about { font-size: 18px; font-weight: 400; line-height: 1.55; white-space: pre-line; }
footer { padding: 20px 60px 30px; }
.actions { display: flex; gap: 8px; margin: 18px 0 0 -14px; }
.danger { color: var(--danger); }
@media (max-width: 1100px) { h2 { font-size: min(var(--size), 72px); } .body { gap: 32px; padding-inline: 36px; } footer { padding-inline: 36px; } }
@media (max-width: 700px) {
  .body { grid-template-columns: 1fr; padding: 28px 18px; gap: 22px; }
  .cover-box { width: 46%; min-width: 0; }
  h2 { font-size: min(var(--size), 52px); }
  footer { padding: 14px 18px 18px; }
}
</style>
