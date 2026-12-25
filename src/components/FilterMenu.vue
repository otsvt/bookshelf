<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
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
async function reset() {
  pick('')
  await nextTick()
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
    <div v-if="selected" class="flex items-center rounded-lg chip-active transition-colors">
      <button
        class="rounded-lg py-2 pr-2.5 pl-3.5 -outline-offset-4 outline-white/70 max-lg:max-w-40 max-md:max-w-26 max-md:pr-1 max-md:pl-2"
        :aria-expanded="isOpen" :aria-label="`${label}: ${name}`" @click="set(!isOpen)"
      >
        <span class="block truncate">{{ name }}</span>
      </button>
      <button class="group self-stretch pr-2 outline-none max-md:pl-1" :aria-label="t('resetFilter', name)" @click="reset">
        <span
          class="grid size-7 place-items-center rounded-md border border-transparent transition-colors group-hover:border-white/50 group-focus-visible:border-white"
        >
          <AppIcon name="close" />
        </span>
      </button>
    </div>
    <button
      v-else class="chip max-md:gap-1 max-md:px-2" :class="{ 'bg-ink/9': isOpen }"
      :disabled="!items.length" :aria-expanded="isOpen" @click="set(!isOpen)"
    >
      {{ label }}
      <AppIcon name="down" class="transition-transform" :class="{ 'rotate-180': isOpen }" />
    </button>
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
