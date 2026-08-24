<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import AssetsPage from './pages/AssetsPage.vue'
import ThemeEditorPage from './pages/ThemeEditorPage.vue'
import ProfilesPage from './pages/ProfilesPage.vue'
import ProfileVersionPage from './pages/ProfileVersionPage.vue'
import { resolveRoute } from './routes.js'

const currentHash = ref(window.location.hash)
const route = computed(() => resolveRoute(currentHash.value))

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
  <ThemeEditorPage v-if="route.kind === 'editor'" :draft-id="route.draftId" />
  <ProfileVersionPage v-else-if="route.kind === 'profileVersion'" :profile-key="route.profileKey" :version="route.version" />
  <ProfilesPage v-else-if="route.kind === 'profiles'" :open-create="route.openCreate" />
  <AssetsPage v-else />
</template>
