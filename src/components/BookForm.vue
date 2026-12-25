<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import AppIcon from './AppIcon.vue'
import BookCover from './BookCover.vue'
import { GENRES } from '../lib/genres.js'
import { safeCover } from '../lib/backup.js'
import { genreName, t } from '../lib/i18n.js'
import { shrinkImage } from '../lib/image.js'

const props = defineProps({ heading: String, action: String, initial: { type: Object, default: () => ({}) } })
const emit = defineEmits(['save', 'cancel'])
const pick = ({ title = '', author = '', genre = '', year = '', about = '', cover = '' }) => ({ title, author, genre, year, about, cover })
const form = reactive(pick(props.initial))
const link = computed({
  get: () => (form.cover.startsWith('data:') ? '' : form.cover),
  set: (v) => (form.cover = v.trim()),
})
const preview = computed(() => ({ ...form, title: form.title || t('title'), cover: safeCover(form.cover), demo: props.initial.demo }))
const error = ref('')
const first = ref(null)
const file = ref(null)
onMounted(() => first.value.focus({ preventScroll: true }))

async function choose(e) {
  const [f] = e.target.files
  e.target.value = ''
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
    return first.value.focus()
  }
  if (form.cover && !safeCover(form.cover)) {
    error.value = t('badLink')
    return
  }
  emit('save', { ...form, title: form.title.trim(), author: form.author.trim() })
}
</script>

<template>
  <form class="form" novalidate @submit.prevent="save">
    <div class="body">
      <h2>{{ heading }}</h2>
      <div class="side">
        <BookCover :book="preview" />
        <button type="button" class="outline" @click="file.click()">{{ t('pickImage') }}</button>
        <button v-if="form.cover" type="button" class="plain" @click="form.cover = ''">{{ t('noImage') }}</button>
        <input ref="file" type="file" accept="image/*" hidden @change="choose" />
      </div>
      <div class="fields">
        <label>{{ t('title') }}<input ref="first" v-model="form.title" autocomplete="off" /></label>
        <label>{{ t('author') }}<input v-model="form.author" autocomplete="off" :placeholder="t('authorHint')" /></label>
        <div class="pair">
          <label>{{ t('genre') }}
            <select v-model="form.genre">
              <option value="">{{ t('noGenre') }}</option>
              <option v-if="form.genre && !GENRES.includes(form.genre)">{{ form.genre }}</option>
              <option v-for="g in GENRES" :key="g" :value="g">{{ genreName(g) }}</option>
            </select>
          </label>
          <label>{{ t('year') }}<input v-model="form.year" inputmode="numeric" maxlength="4" autocomplete="off" /></label>
        </div>
        <label>{{ t('about') }}<textarea v-model="form.about" rows="5"></textarea></label>
        <label>{{ t('coverLink') }}<input v-model="link" type="url" placeholder="https://" autocomplete="off" /></label>
      </div>
    </div>
    <footer>
      <slot />
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <div class="actions">
        <button class="chip solid"><AppIcon name="check" />{{ action }}</button>
        <button type="button" class="chip" @click="emit('cancel')">{{ t('cancel') }}</button>
      </div>
    </footer>
  </form>
</template>

<style scoped>
.form { display: flex; flex-direction: column; height: 100%; }
.body {
  flex: 1; min-height: 0; overflow: auto; padding: 40px 60px 24px;
  display: grid; grid-template-columns: 220px minmax(0, 1fr); gap: 28px 44px; align-content: start;
}
h2 { grid-column: 1 / -1; padding-right: 60px; font: 900 64px/0.9 var(--display); }
.side { display: flex; flex-direction: column; align-items: flex-start; gap: 14px; }
.plain { text-decoration: underline; text-underline-offset: 3px; font-size: 16px; }
.fields { display: grid; gap: 16px; }
label { display: grid; gap: 6px; font-size: 15px; }
input, select, textarea {
  width: 100%; padding: 11px 13px; border: 1.5px solid transparent; border-radius: 8px; background: #ffffffb0; font-size: 17px;
  transition: border-color var(--quick), background var(--quick);
}
textarea { resize: vertical; font-weight: 400; line-height: 1.5; }
input:focus, select:focus, textarea:focus { outline: none; border-color: var(--ink); background: #fff; }
.pair { display: grid; grid-template-columns: 1fr 120px; gap: 16px; }
footer { padding: 18px 60px 30px; display: grid; gap: 16px; }
.actions { display: flex; gap: 8px; }
.error { color: var(--danger); }
@media (max-width: 1100px) { .body { grid-template-columns: 170px minmax(0, 1fr); padding-inline: 36px; gap: 28px; } footer { padding-inline: 36px; } }
@media (max-width: 700px) {
  .body { grid-template-columns: 1fr; padding: 20px 18px; }
  h2 { font-size: 46px; }
  .side { width: 130px; }
  .side .outline { padding-inline: 10px; }
  footer { padding: 14px 18px 18px; }
}
</style>
