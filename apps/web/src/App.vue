<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import AssetsPage from './pages/AssetsPage.vue'
import ThemeEditorPage from './pages/ThemeEditorPage.vue'

const currentHash = ref(window.location.hash)
const draftId = computed(() => currentHash.value.match(/^#\/editor\/theme\/(.+)$/)?.[1] ?? '')

function syncRoute() {
  currentHash.value = window.location.hash
}

onMounted(() => {
  if (!window.location.hash) window.location.hash = '#/assets'
  window.addEventListener('hashchange', syncRoute)
})
onUnmounted(() => window.removeEventListener('hashchange', syncRoute))
</script>

<template>
  <ThemeEditorPage v-if="draftId" :draft-id="draftId" />
  <AssetsPage v-else />
</template>
