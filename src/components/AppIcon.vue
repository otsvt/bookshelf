<script setup lang="ts">
import { ICONS, type IconName } from '../lib/icons.ts'

defineProps<{ name: IconName }>()
</script>

<template>
  <svg
    class="size-5 flex-none fill-none stroke-current"
    viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
  >
    <path :d="ICONS[name]" />
  </svg>
</template>
