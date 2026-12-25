<script setup>
import AppIcon from './AppIcon.vue'
import { t } from '../lib/i18n.js'
import { STATUSES } from '../lib/shelf.js'
const model = defineModel({ type: String })
</script>

<template>
  <div
    class="flex w-max max-w-full gap-1 rounded-xl bg-ink/8 p-[5px] max-xs:w-full"
    role="radiogroup" :aria-label="t('shelf')"
  >
    <button
      v-for="s in STATUSES" :key="s.id" type="button" role="radio" :aria-checked="model === s.id"
      class="flex items-center gap-2.5 rounded-lg px-4.5 py-[11px] whitespace-nowrap transition-colors max-xs:flex-auto max-xs:justify-center max-xs:px-2 max-xs:py-2.5 max-xs:text-sm"
      :class="model === s.id ? 'bg-ink text-white' : 'hover:bg-ink/8'"
      @click="model = s.id"
    >
      <AppIcon :name="s.icon" class="max-xs:hidden" />{{ t(s.id) }}
    </button>
  </div>
</template>
