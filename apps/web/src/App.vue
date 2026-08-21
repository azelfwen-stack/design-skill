<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import AssetsPage from './pages/AssetsPage.vue'
import ThemeEditorPage from './pages/ThemeEditorPage.vue'
import ProfilesPage from './pages/ProfilesPage.vue'
import ProfileVersionPage from './pages/ProfileVersionPage.vue'

const currentHash = ref(window.location.hash)
const draftId = computed(() => currentHash.value.match(/^#\/editor\/theme\/(.+)$/)?.[1] ?? '')
const profileVersion = computed(() => {
  const match = currentHash.value.match(/^#\/profiles\/([^/]+)\/versions\/([^/]+)$/)
  return match ? { profileKey: match[1], version: match[2] } : undefined
})
const isProfilesRoute = computed(() => currentHash.value === '#/profiles')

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
  <ProfileVersionPage v-else-if="profileVersion" :profile-key="profileVersion.profileKey" :version="profileVersion.version" />
  <ProfilesPage v-else-if="isProfilesRoute" />
  <AssetsPage v-else />
</template>
