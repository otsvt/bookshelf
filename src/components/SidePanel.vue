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
  <div class="wrap">
    <div class="veil" @click="emit('close')" @wheel.prevent @touchmove.prevent></div>
    <aside ref="box" class="panel" role="dialog" aria-modal="true" :aria-label="label" tabindex="-1" :style="{ '--tint': tint }">
      <button class="close" :aria-label="t('close')" @click="emit('close')"><AppIcon name="close" /></button>
      <slot />
    </aside>
  </div>
</template>

<style scoped>
.wrap { position: fixed; inset: 0; z-index: 40; }
.veil { position: absolute; inset: 0; background: var(--veil); }
.panel {
  position: absolute; inset: 0 0 0 auto; width: min(960px, 100%); display: flex; flex-direction: column; outline: none; overscroll-behavior: contain;
  background: color-mix(in oklab, var(--tint) 13%, #f1f0ed); box-shadow: -20px 0 60px #1a2a2a40;
  transition: background 0.3s ease;
}
.close {
  position: absolute; z-index: 2; right: 28px; top: 26px; width: 44px; height: 44px; border-radius: 50%;
  display: grid; place-items: center; background: #22302f14; transition: background var(--quick);
}
.close:hover { background: #22302f2b; }
@media (min-width: 1201px) and (max-width: 1500px) { .panel { width: 64vw; } }
@media (max-width: 560px) { .close { right: 14px; top: 14px; } }
</style>
<style>
.panel-enter-active, .panel-leave-active { transition: opacity 0.32s; }
.panel-enter-active .veil, .panel-leave-active .veil { transition: opacity 0.28s ease; }
.panel-enter-active .panel { transition: transform 0.32s cubic-bezier(0.22, 0.8, 0.24, 1); }
.panel-leave-active .panel { transition: transform 0.24s ease-in; }
.panel-leave-active { transition-duration: 0.24s; }
.panel-enter-from .veil, .panel-leave-to .veil { opacity: 0; }
.panel-enter-from .panel, .panel-leave-to .panel { transform: translateX(102%); }
</style>
