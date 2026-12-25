<script setup lang="ts">
import type { Status } from '../types.ts'
import AppIcon from './AppIcon.vue'
import { t } from '../lib/i18n.ts'
import { STATUSES } from '../lib/shelf.ts'

const model = defineModel<Status>({ required: true })
</script>

<template>
  <div
    class="flex w-max max-w-full gap-1 rounded-xl bg-ink/8 p-1 max-xs:w-full"
    role="radiogroup" :aria-label="t('shelf')"
  >
    <button
      v-for="s in STATUSES" :key="s.id" type="button" role="radio" :aria-checked="model === s.id"
      class="flex items-center gap-2.5 rounded-lg px-4.5 py-2.5 whitespace-nowrap transition-colors max-xs:flex-auto max-xs:justify-center max-xs:px-2 max-xs:text-sm"
      :class="model === s.id ? 'bg-ink text-white' : 'hover:bg-ink/8'"
      @click="model = s.id"
    >
      <AppIcon :name="s.icon" class="max-xs:hidden" />{{ t(s.id) }}
    </button>
  </div>
</template>
