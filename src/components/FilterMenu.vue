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
  <div ref="root" class="relative max-md:static">
    <button
      class="chip max-md:max-w-[40vw] max-md:gap-1 max-md:overflow-hidden max-md:px-[9px]"
      :class="{ 'chip-dark': selected, 'bg-ink/9': isOpen }" :disabled="!items.length"
      :aria-expanded="isOpen" :aria-label="selected ? t('resetFilter', selectedName || selected) : label" @click="toggle"
    >
      {{ selectedName || selected || label }}
      <AppIcon :name="selected ? 'close' : 'down'" class="transition-transform" :class="{ 'rotate-180': isOpen }" />
    </button>
    <Transition name="menu">
      <div
        v-if="isOpen" :style="{ '--cols': columns }"
        class="absolute top-[calc(100%+14px)] -left-2 z-5 max-h-[calc(100vh-130px)] w-[min(calc(var(--cols)*310px),92vw)] columns-(--cols) gap-x-5 overflow-auto rounded-[14px] bg-white p-5.5 shadow-menu max-md:inset-x-side max-md:top-[calc(100%+6px)] max-md:w-auto max-md:columns-1"
      >
        <button
          v-for="i in items" :key="i.value"
          class="flex w-full break-inside-avoid justify-between gap-3 rounded-lg px-3.5 py-2.5 transition-colors hover:bg-mist focus-visible:bg-mist"
          @click="pick(i.value)"
        >
          <span><span class="font-semibold">{{ i.strong }}</span> <span class="font-normal opacity-65">{{ i.soft }}</span></span>
          <span v-if="i.count > 1" class="opacity-60">{{ i.count }}</span>
        </button>
      </div>
    </Transition>
  </div>
</template>
