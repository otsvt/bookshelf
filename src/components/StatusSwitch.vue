<script setup>
import AppIcon from './AppIcon.vue'
import { t } from '../lib/i18n.js'
import { STATUSES } from '../lib/shelf.js'
const model = defineModel({ type: String })
</script>

<template>
  <div class="switch" role="radiogroup" :aria-label="t('shelf')">
    <button
      v-for="s in STATUSES" :key="s.id" type="button" role="radio"
      :aria-checked="model === s.id" :class="{ on: model === s.id }" @click="model = s.id"
    >
      <AppIcon :name="s.icon" />{{ t(s.id) }}
    </button>
  </div>
</template>

<style scoped>
.switch { display: flex; gap: 4px; width: max-content; max-width: 100%; padding: 5px; border-radius: 12px; background: #22302f14; }
button {
  display: flex; align-items: center; gap: 10px; padding: 11px 18px; border-radius: 8px; white-space: nowrap;
  transition: background var(--quick), color var(--quick);
}
button:hover:not(.on) { background: #22302f14; }
.on { background: var(--ink); color: #fff; }
@media (max-width: 560px) {
  .switch { width: 100%; }
  button { flex: 1 1 auto; justify-content: center; padding: 10px 8px; font-size: 14px; }
  button .icon { display: none; }
}
</style>
