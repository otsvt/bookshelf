<script setup>
defineProps({ name: { type: String, required: true } })
const PATHS = {
  search: 'M10 3a7 7 0 1 0 0 14a7 7 0 1 0 0-14M15.5 15.5L21 21',
  plus: 'M12 5v14M5 12h14',
  check: 'M5 13l5 5 9-11',
  book: 'M12 6c-2-1.6-5-2-9-2v14c4 0 7 .4 9 2 2-1.6 5-2 9-2V4c-4 0-7 .4-9 2zM12 6v14',
  mark: 'M7 3h10v18l-5-4-5 4z',
  close: 'M6 6l12 12M18 6L6 18',
  down: 'M6 9l6 6 6-6',
  right: 'M9 5l7 7-7 7',
  left: 'M15 5l-7 7 7 7',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  edit: 'M4 20l1-4L16.500 4.500l3 3L8 19z',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  save: 'M12 4v11M7 11l5 5 5-5M4 20h16',
  load: 'M12 16V5M7 9l5-5 5 5M4 20h16',
}
</script>

<template>
  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path :d="PATHS[name]" /></svg>
</template>

<style scoped>
.icon {
  flex: none; width: 20px; height: 20px; fill: none; stroke: currentColor;
  stroke-width: 2; stroke-linecap: round; stroke-linejoin: round;
}
</style>
