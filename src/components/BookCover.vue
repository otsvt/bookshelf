<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { CoverBook } from '../types.ts'
import { fitTitle, look } from '../lib/look.ts'
import { langOf } from '../lib/text.ts'

const props = defineProps<{ book: CoverBook }>()
const broken = ref(false)
watch(() => props.book.cover, () => { broken.value = false })

const view = computed(() => look(props.book))
const size = computed(() => fitTitle(props.book.title, { max: 21, width: 86 }))
</script>

<template>
  <div
    class="@container relative aspect-2/3 w-full overflow-hidden rounded-xs shadow-cover select-none"
    :lang="langOf(book)" :style="{ background: view.bg, color: view.ink }"
  >
    <img
      v-if="book.cover && !broken" class="size-full object-cover"
      :src="book.cover" alt="" draggable="false" referrerpolicy="no-referrer" @error="broken = true"
    />
    <!-- The drawing comes only from the site's own code (src/demo), never from shelf data -->
    <div v-else-if="view.svg" class="size-full *:size-full" v-html="view.svg"></div>
    <template v-else>
      <svg
        class="absolute inset-x-0 bottom-0 h-1/2 w-full"
        viewBox="0 0 100 80" :fill="view.art" preserveAspectRatio="xMidYMax slice"
      >
        <circle v-if="view.shape === 0" cx="62" cy="50" r="34" />
        <path v-else-if="view.shape === 1" d="M0 52Q28 24 52 44T100 30V80H0z" />
        <path v-else-if="view.shape === 2" d="M18 80V42a32 32 0 0 1 64 0v38H64V44a14 14 0 0 0-28 0v36z" />
        <path v-else-if="view.shape === 3" d="M12 80V52h14v28zM32 80V36h14v44zM52 80V20h14v60zM72 80V8h14v72z" />
        <path v-else d="M100 80H0L58 14z" />
      </svg>
      <div class="absolute inset-0 cover-text flex flex-col font-display">
        <span class="font-bold">{{ book.author }}</span>
        <span class="leading-display font-black wrap-anywhere" :style="{ fontSize: `${size}cqw` }">{{ book.title }}</span>
      </div>
    </template>
  </div>
</template>
