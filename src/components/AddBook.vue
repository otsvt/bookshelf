<script setup>
import { onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import BookCover from './BookCover.vue'
import BookForm from './BookForm.vue'
import StatusSwitch from './StatusSwitch.vue'
import { details, searchCatalogs } from '../lib/search.js'
import { t } from '../lib/i18n.js'
import { addBook, findSame, notify } from '../lib/shelf.js'
import { langOf } from '../lib/text.js'

const props = defineProps({ start: { type: String, default: '' } })
const emit = defineEmits(['close'])
const query = ref(props.start)
const status = ref('want')
const found = ref([])
const state = ref('idle') // idle | loading | done | failed
const adding = reactive(new Set())
const manual = ref(false)
const input = ref(null)
let request, timer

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
  input.value.focus({ preventScroll: true })
  if (query.value) search()
})
onBeforeUnmount(() => { clearTimeout(timer); request?.abort() })

async function add(item) {
  const to = status.value
  adding.add(item.key)
  const book = await details(item)
  adding.delete(item.key)
  if (!findSame(book)) addBook(book, to)
}
function saveManual(data) {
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
    <div v-else class="add">
      <header>
        <h2>{{ t('addBook') }}</h2>
        <label class="search">
          <AppIcon name="search" /><span class="sr">{{ t('query') }}</span>
          <input ref="input" v-model="query" :placeholder="t('query')" autocomplete="off" />
          <i v-if="state === 'loading'" class="spin" :aria-label="t('searching')"></i>
        </label>
        <StatusSwitch v-model="status" />
      </header>

      <div class="results" aria-live="polite">
        <TransitionGroup name="found" tag="ul">
          <li v-for="b in found" :key="b.key">
            <div class="mini"><BookCover :book="{ ...b, cover: b.thumb }" /></div>
            <div class="text">
              <h3 :lang="langOf(b)" :title="b.title">{{ b.title }}</h3>
              <p>{{ b.author }}<template v-if="b.year">, {{ b.year }}</template></p>
              <button class="outline" :disabled="adding.has(b.key) || !!findSame(b)" @click="add(b)">
                <AppIcon :name="findSame(b) ? 'check' : 'plus'" />
                {{ findSame(b) ? t(findSame(b).status) : adding.has(b.key) ? t('adding') : t('toShelf') }}
              </button>
            </div>
          </li>
        </TransitionGroup>
        <p v-if="state === 'done' && !found.length" class="note">{{ t('nothingFound') }}</p>
        <p v-if="state === 'failed'" class="note">{{ t('catalogsDown') }}</p>
      </div>

      <footer>
        <button class="chip" :class="{ solid: !found.length && (state === 'done' || state === 'failed') }" @click="manual = true"><AppIcon name="edit" />{{ t('fillMyself') }}</button>
      </footer>
    </div>
  </Transition>
</template>

<style scoped>
.add { display: flex; flex-direction: column; height: 100%; }
header { padding: 40px 60px 22px; display: grid; gap: 18px; }
h2 { padding-right: 60px; font: 900 64px/0.9 var(--display); }
.search { display: flex; align-items: center; gap: 12px; padding: 0 16px; border-radius: 10px; background: #fff; border: 1.5px solid transparent; transition: border-color var(--quick); }
.search:focus-within { border-color: var(--ink); }
.search input { flex: 1; min-width: 0; padding: 15px 0; border: 0; background: none; outline: none; font-size: 19px; }
.spin { width: 20px; height: 20px; border: 2px solid #22302f33; border-top-color: var(--ink); border-radius: 50%; animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(1turn); } }
.results { flex: 1; min-height: 0; overflow: auto; padding: 8px 60px 20px; }
ul { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(330px, 1fr)); gap: 26px 32px; }
li { display: flex; gap: 18px; min-width: 0; }
.mini { flex: none; width: 96px; }
/* The button lines up with the bottom of the cover, however long the title is. */
.text { flex: 1; min-width: 0; display: flex; flex-direction: column; }
h3 { font: 900 27px/0.95 var(--display); display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; padding-bottom: 2px; }
.text p { margin-top: 4px; font-size: 15px; font-weight: 400; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.text .outline { margin-top: auto; }
.note { max-width: 560px; font-size: 18px; font-weight: 400; line-height: 1.5; }
footer { padding: 14px 60px 26px 46px; }
.found-enter-active { transition: opacity 0.25s ease, transform 0.25s ease; }
.found-enter-from { opacity: 0; transform: translateY(8px); }
.found-move { transition: transform var(--move); }
@media (max-width: 1100px) { header, .results { padding-inline: 36px; } footer { padding-left: 22px; } }
@media (max-width: 700px) { header { padding: 20px 18px 16px; } h2 { font-size: 46px; } .results { padding-inline: 18px; } ul { grid-template-columns: 1fr; } footer { padding: 8px 4px 14px; } }
</style>
