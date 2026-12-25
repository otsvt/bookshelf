<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import AppIcon from './AppIcon.vue'
import { t } from '../lib/i18n.js'

const props = defineProps({ label: String, items: Array, selected: String, selectedName: String })
const emit = defineEmits(['pick', 'open'])
const isOpen = ref(false)
const root = ref(null)
const columns = computed(() => Math.min(3, Math.ceil(props.items.length / 6)))

function set(value) {
  isOpen.value = value
  emit('open', value)
}
function toggle() {
  if (props.selected) emit('pick', '')
  else set(!isOpen.value)
}
function pick(value) {
  set(false)
  emit('pick', value)
}
const outside = (e) => isOpen.value && !root.value.contains(e.target) && set(false)
const esc = (e) => {
  if (e.key !== 'Escape' || !isOpen.value) return
  set(false)
  root.value.querySelector('button').focus()
}
onMounted(() => { addEventListener('pointerdown', outside); addEventListener('keydown', esc) })
onBeforeUnmount(() => { removeEventListener('pointerdown', outside); removeEventListener('keydown', esc) })
</script>

<template>
  <div ref="root" class="filter">
    <button
      class="chip" :class="{ on: selected, open: isOpen }" :disabled="!items.length"
      :aria-expanded="isOpen" :aria-label="selected ? t('resetFilter', selectedName || selected) : label" @click="toggle"
    >
      {{ selectedName || selected || label }}
      <AppIcon :name="selected ? 'close' : 'down'" class="mark" />
    </button>
    <Transition name="menu">
      <div v-if="isOpen" class="menu" :style="{ '--cols': columns }">
        <button v-for="i in items" :key="i.value" @click="pick(i.value)">
          <span><b>{{ i.strong }}</b> <i>{{ i.soft }}</i></span>
          <small v-if="i.count > 1">{{ i.count }}</small>
        </button>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.filter { position: relative; }
.open { background: #22302f18; }
.mark { transition: transform var(--quick); }
.open .mark { transform: rotate(180deg); }
.menu {
  position: absolute; z-index: 5; top: calc(100% + 14px); left: -8px;
  width: min(calc(var(--cols) * 310px), 92vw); max-height: calc(100vh - 130px); overflow: auto;
  columns: var(--cols); column-gap: 20px; padding: 22px;
  background: #fff; border-radius: 14px; box-shadow: 0 20px 60px #1a2a2a50;
}
.menu button {
  display: flex; justify-content: space-between; gap: 12px; width: 100%; break-inside: avoid;
  padding: 10px 14px; border-radius: 8px; transition: background var(--quick);
}
.menu button:hover, .menu button:focus-visible { background: #e1e8e3; }
b { font-weight: 600; }
i { font-style: normal; font-weight: 400; opacity: 0.65; }
small { font-size: inherit; opacity: 0.6; }
.menu-enter-active, .menu-leave-active { transition: opacity 0.18s ease, transform 0.18s ease; }
.menu-enter-from, .menu-leave-to { opacity: 0; transform: translateY(-8px); }
@media (max-width: 860px) {
  .filter { position: static; }
  .menu { left: var(--side); right: var(--side); top: calc(100% + 6px); width: auto; columns: 1; }
}
</style>
