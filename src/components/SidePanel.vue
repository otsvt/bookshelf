<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import AppIcon from './AppIcon.vue'
import { t } from '../lib/i18n.js'

defineProps({ label: String, tint: { type: String, default: '#22302F' } })
const emit = defineEmits(['close'])
const box = ref(null)
const before = document.activeElement
const key = (e) => {
  if (e.key === 'Escape') emit('close')
  if (e.key !== 'Tab') return
  const all = [...box.value.querySelectorAll('button:not(:disabled), input:not([hidden]), select, textarea, a[href]')]
  const edge = e.shiftKey ? all[0] : all.at(-1)
  if (document.activeElement === edge || !box.value.contains(document.activeElement)) {
    e.preventDefault()
    ;(e.shiftKey ? all.at(-1) : all[0])?.focus()
  }
}
onMounted(() => {
  addEventListener('keydown', key)
  if (!box.value.contains(document.activeElement)) box.value.focus({ preventScroll: true })
})
onBeforeUnmount(() => {
  removeEventListener('keydown', key)
  before?.focus?.({ preventScroll: true })
})
</script>

<template>
  <div class="fixed inset-0 z-40">
    <div class="panel-veil absolute inset-0 bg-ink/33" @click="emit('close')" @wheel.prevent @touchmove.prevent></div>
    <aside
      ref="box"
      class="panel-body absolute inset-y-0 right-0 flex w-[min(960px,100%)] flex-col overscroll-contain shadow-panel transition-colors duration-300 outline-none xl:max-[1500px]:w-[64vw]"
      role="dialog" aria-modal="true" :aria-label="label" tabindex="-1"
      :style="{ background: `color-mix(in oklab, ${tint} 13%, #f1f0ed)` }"
    >
      <button
        class="absolute top-6.5 right-7 z-2 grid size-11 place-items-center rounded-full bg-ink/8 transition-colors hover:bg-ink/17 max-xs:top-3.5 max-xs:right-3.5"
        :aria-label="t('close')" @click="emit('close')"
      >
        <AppIcon name="close" />
      </button>
      <slot />
    </aside>
  </div>
</template>
