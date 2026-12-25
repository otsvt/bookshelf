<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

const props = defineProps<{ text: string; max: number }>()
const box = ref<HTMLElement | null>(null)
const lines = ref(0)

const observer = new ResizeObserver(() => {
  const el = box.value
  if (el) lines.value = Math.min(props.max, Math.floor(el.clientHeight / parseFloat(getComputedStyle(el).lineHeight)))
})
onMounted(() => observer.observe(box.value!))
onBeforeUnmount(() => observer.disconnect())
</script>

<template>
  <div ref="box" class="min-h-0 flex-1 basis-0 overflow-hidden">
    <p v-if="lines" class="line-clamp-(--lines)" :style="{ '--lines': lines }">{{ text }}</p>
  </div>
</template>
