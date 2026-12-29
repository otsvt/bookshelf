<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import AppIcon from './AppIcon.vue'
import { lang, t } from '../lib/i18n.ts'
import { stopSync, sync, syncNow } from '../lib/sync.ts'

const isOpen = ref(false)
const root = ref<HTMLElement | null>(null)
const time = computed(() => new Date(sync.at).toLocaleTimeString(lang.value, { hour: '2-digit', minute: '2-digit' }))
const icon = computed(() => (!sync.on ? 'cloud' : sync.failed ? 'cloudOff' : 'cloudDone'))
const status = computed(() => {
  if (sync.failed) return t('syncOffline')
  return sync.busy || !sync.at ? t('syncBusy') : t('syncedAt', time.value)
})

async function stop() {
  isOpen.value = false
  await stopSync()
}
const outside = (e: Event) => {
  if (!root.value?.contains(e.target as Node)) isOpen.value = false
}
const esc = (e: KeyboardEvent) => {
  if (e.key !== 'Escape' || !isOpen.value) return
  isOpen.value = false
  root.value?.querySelector('button')?.focus()
}
onMounted(() => { addEventListener('pointerdown', outside); addEventListener('keydown', esc) })
onBeforeUnmount(() => { removeEventListener('pointerdown', outside); removeEventListener('keydown', esc) })
</script>

<template>
  <div ref="root" class="relative max-md:static">
    <button
      class="chip p-3 max-md:px-1.5 max-md:py-2" :class="{ 'bg-ink/9': isOpen }"
      :aria-label="t('sync')" :title="t('sync')" :aria-expanded="isOpen" @click="isOpen = !isOpen"
    >
      <AppIcon :name="icon" />
    </button>
    <Transition name="menu">
      <div
        v-if="isOpen"
        class="absolute top-full right-0 z-5 mt-2.5 grid w-85 gap-3 rounded-xl bg-white p-5 text-base shadow-menu max-md:inset-x-side max-md:mt-1.5 max-md:w-auto"
      >
        <template v-if="sync.on">
          <p class="font-semibold">{{ t('syncOn') }}</p>
          <p class="text-sm leading-normal font-normal opacity-75" role="status">{{ status }}</p>
          <div class="mt-1 flex flex-wrap gap-2">
            <button v-if="sync.failed" class="btn-outline" :disabled="sync.busy" @click="syncNow()">{{ t('tryAgain') }}</button>
            <button class="btn-outline" @click="stop">{{ t('syncStop') }}</button>
          </div>
        </template>
        <template v-else>
          <p class="font-semibold">{{ t('syncTitle') }}</p>
          <p class="text-sm leading-normal font-normal opacity-75">{{ t('syncText') }}</p>
          <a class="btn-outline mt-1 hover:bg-ink hover:text-white" href="/api/auth/google">
            <svg class="size-5" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
            </svg>
            {{ t('syncGoogle') }}
          </a>
        </template>
      </div>
    </Transition>
  </div>
</template>
