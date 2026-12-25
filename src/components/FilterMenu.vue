<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import type { FilterItem } from '../types.ts'
import AppIcon from './AppIcon.vue'
import { t } from '../lib/i18n.ts'

const props = defineProps<{ label: string; items: FilterItem[]; selected: string; selectedName?: string }>()
const emit = defineEmits<{ pick: [value: string]; open: [isOpen: boolean] }>()
const isOpen = ref(false)
const root = ref<HTMLElement | null>(null)
const room = ref(0)
const name = computed(() => props.selectedName || props.selected)
const columns = computed(() => Math.min(3, Math.ceil(props.items.length / 6)))

function set(value: boolean) {
  if (value && root.value) room.value = document.documentElement.clientWidth - root.value.getBoundingClientRect().left - 18
  isOpen.value = value
  emit('open', value)
}
function reset() {
  pick('')
  root.value?.querySelector('button')?.focus()
}
function pick(value: string) {
  set(false)
  emit('pick', value)
}
const outside = (e: Event) => {
  if (isOpen.value && !root.value?.contains(e.target as Node)) set(false)
}
const esc = (e: KeyboardEvent) => {
  if (e.key !== 'Escape' || !isOpen.value) return
  set(false)
  root.value?.querySelector('button')?.focus()
}
onMounted(() => { addEventListener('pointerdown', outside); addEventListener('keydown', esc) })
onBeforeUnmount(() => { removeEventListener('pointerdown', outside); removeEventListener('keydown', esc) })
</script>

<template>
  <div ref="root" class="relative max-md:static">
    <div class="flex">
      <button
        class="chip max-md:max-w-26 max-md:gap-1 max-md:px-2"
        :class="[selected ? 'chip-dark rounded-r-none pr-1.5 max-md:pr-1' : '', isOpen && (selected ? 'bg-ink-light' : 'bg-ink/9')]"
        :disabled="!items.length" :aria-expanded="isOpen" :aria-label="selected ? `${label}: ${name}` : label" @click="set(!isOpen)"
      >
        <span class="truncate">{{ name || label }}</span>
        <AppIcon v-if="!selected" name="down" class="transition-transform" :class="{ 'rotate-180': isOpen }" />
      </button>
      <button
        v-if="selected" class="chip chip-dark rounded-l-none pr-3.5 pl-1.5 max-md:px-2.5"
        :aria-label="t('resetFilter', name)" @click="reset"
      >
        <AppIcon name="close" />
      </button>
    </div>
    <Transition name="menu">
      <div
        v-if="isOpen" :style="{ '--cols': `${columns} 250px`, '--menu-w': `min(${columns * 310}px, ${room}px)` }"
        class="absolute top-full -left-2 z-5 mt-3.5 max-h-menu w-(--menu-w) scrollbar-inset overflow-auto rounded-xl bg-white p-5.5 shadow-menu max-md:inset-x-side max-md:mt-1.5 max-md:w-auto"
      >
        <div class="columns-(--cols) gap-x-5 max-md:columns-1">
          <button
            v-for="i in items" :key="i.value"
            class="flex w-full break-inside-avoid justify-between gap-3 rounded-lg px-3.5 py-2.5 transition-colors hover:bg-mist focus-visible:bg-mist"
            :class="{ 'bg-mist': i.value === selected }" :aria-current="i.value === selected || undefined"
            @click="pick(i.value)"
          >
            <span><span class="font-semibold">{{ i.strong }}</span> <span class="font-normal opacity-65">{{ i.soft }}</span></span>
            <span class="opacity-60">{{ i.count }}</span>
          </button>
        </div>
      </div>
    </Transition>
  </div>
</template>
