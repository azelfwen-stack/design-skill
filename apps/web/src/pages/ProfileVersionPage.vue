<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { ThemePayloadV2 } from '../../../../packages/contracts/src/theme.js'
import {
  createProfileLockfile,
  getProfileVersion,
  getSkillContext,
  type ProfileLockfileDownload,
  type ProfileVersionResponse,
  type SkillContextResponse,
} from '../services/api.js'
import AppButton from '../ui/AppButton.vue'
import SdSideLayout from '../ui/SdSideLayout.vue'
import SdTreeItem from '../ui/SdTreeItem.vue'

const props = defineProps<{ profileKey: string; version: string }>()
const errorMessage = ref('')
const profile = ref<ProfileVersionResponse>()
const context = ref<SkillContextResponse>()
const lockfile = ref<ProfileLockfileDownload>()
const copyError = ref('')
const previewError = ref('')
const previewLoading = ref(false)
const designProfile = computed(() => profile.value ? `${profile.value.profileKey}@${profile.value.version}` : '')
const lockfileValue = computed(() => lockfile.value?.content ?? '')
const contextValue = computed(() => context.value ? JSON.stringify(context.value, null, 2) : '')
const components = computed(() => context.value?.components ?? [])
const theme = computed(() => context.value?.theme)
const themeV2 = computed(() => isThemePayloadV2(theme.value?.tokens) ? theme.value?.tokens : undefined)
const activeOverrideCount = computed(() => components.value.reduce((count, component) => count + Object.keys(component.overrides).length, 0))
let loadToken = 0
let previewToken = 0

watch(() => [props.profileKey, props.version], () => void load(), { flush: 'sync', immediate: true })

async function load() {
  const token = ++loadToken
  ++previewToken
  errorMessage.value = ''
  copyError.value = ''
  context.value = undefined
  lockfile.value = undefined
  profile.value = undefined
  try {
    const nextProfile = await getProfileVersion(props.profileKey, props.version)
    if (token !== loadToken) return
    profile.value = nextProfile
    await refreshPreview()
  } catch (error) {
    if (token !== loadToken) return
    errorMessage.value = error instanceof Error ? error.message : '档案版本暂不可用。'
  }
}

async function copyRequestValue() {
  if (!designProfile.value) return
  copyError.value = ''
  try {
    if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable')
    await navigator.clipboard.writeText(designProfile.value)
  } catch {
    copyError.value = '复制失败，请手动复制调用值。'
  }
}

async function refreshPreview() {
  if (!designProfile.value) return
  const selector = designProfile.value
  const token = ++previewToken
  previewError.value = ''
  previewLoading.value = true
  try {
    const [nextContext, nextLockfile] = await Promise.all([
      getSkillContext(selector),
      createProfileLockfile(selector),
    ])
    if (token !== previewToken || selector !== designProfile.value) return
    context.value = nextContext
    lockfile.value = nextLockfile
  } catch (error) {
    if (token === previewToken && selector === designProfile.value) previewError.value = error instanceof Error ? error.message : 'Skill Context 暂不可用。'
  } finally {
    if (token === previewToken) previewLoading.value = false
  }
}

function downloadLockfile() {
  if (!lockfileValue.value) return
  const blob = new Blob([lockfileValue.value], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = lockfile.value.filename
  link.click()
  URL.revokeObjectURL(url)
}

function isThemePayloadV2(value: unknown): value is ThemePayloadV2 {
  return Boolean(value) && typeof value === 'object' && (value as { schemaVersion?: unknown }).schemaVersion === 2
}
</script>

<template>
  <SdSideLayout class="profile-version-page">
    <template #top>
      <header class="profile-version-page__header">
        <div><p class="profile-version-page__eyebrow">Design Profile</p><h1>{{ profile ? `${profile.profileKey}@${profile.version}` : '档案详情' }}</h1><p>已发布 · 只读版本</p></div>
        <div class="profile-version-page__actions"><p v-if="copyError" class="profile-version-page__error">{{ copyError }}</p><AppButton :disabled="!profile" @click="copyRequestValue">复制调用值</AppButton><AppButton :disabled="!profile || previewLoading" @click="refreshPreview">{{ previewLoading ? '刷新中' : '刷新预览' }}</AppButton><AppButton :disabled="!lockfile" @click="downloadLockfile">下载锁定文件</AppButton></div>
      </header>
    </template>
    <template #left><nav class="profile-version-page__tree" aria-label="档案导航"><SdTreeItem @click="window.location.hash = '#/profiles'">Design Profile</SdTreeItem><SdTreeItem active>版本详情</SdTreeItem></nav></template>
    <p v-if="errorMessage" class="profile-version-page__error">{{ errorMessage }}</p>
    <main v-else-if="profile" class="profile-version-page__content">
      <section class="profile-version-page__card"><h2>锁定资产清单</h2><dl><template v-for="asset in profile.manifest.assets" :key="asset.assetVersionId"><dt>{{ asset.assetKey }}</dt><dd>{{ asset.assetKey }}@{{ asset.version }}</dd></template><dt>发布日期</dt><dd>{{ profile.createdAt }}</dd><dt>发布人</dt><dd>demo-admin</dd></dl></section>
      <section class="profile-version-page__card"><h2>组件（只读）</h2><p class="profile-version-page__summary">共 {{ components.length }} 个组件，已启用覆写 {{ activeOverrideCount }} 项。</p><ul class="profile-version-page__components"><li v-for="component in components" :key="component.id"><span>{{ component.id }}@{{ component.version }}</span><span>{{ Object.keys(component.overrides).length }} 项覆写</span></li></ul></section>
      <section v-if="theme" class="profile-version-page__card"><h2>主题（只读）</h2><p class="profile-version-page__summary">{{ theme.assetKey }}@{{ theme.version }} · Schema v{{ theme.schemaVersion }}</p><dl v-if="themeV2"><dt>品牌主色</dt><dd>{{ themeV2.tokens.color.brandPrimary }}</dd><dt>中圆角</dt><dd>{{ themeV2.tokens.radius.md }} px</dd><dt>AppButton 默认高度</dt><dd>{{ themeV2.components.AppButton.height }} px</dd></dl><p v-else class="profile-version-page__summary">该锁定主题使用旧版 Schema；原始主题内容保持只读兼容。</p></section>
      <section class="profile-version-page__card"><h2>Skill 调用值</h2><pre>{{ designProfile }}</pre></section>
      <section class="profile-version-page__card"><h2>design-profile.lock.json</h2><pre>{{ lockfileValue }}</pre></section>
      <section class="profile-version-page__card"><h2>Skill Context</h2><p v-if="previewError" class="profile-version-page__error">{{ previewError }}</p><pre v-else>{{ contextValue }}</pre></section>
    </main>
    <template #right><aside class="profile-version-page__context"><strong>版本状态</strong><p>此 manifest 已发布，不能修改或删除。</p><p>Skill Context 只解析此 Profile 锁定的精确资产版本。</p></aside></template>
  </SdSideLayout>
</template>

<style scoped>
.profile-version-page__header { align-items: center; display: flex; height: 100%; justify-content: space-between; padding: 0 var(--space-6); }.profile-version-page__actions { display: flex; gap: var(--space-2); }.profile-version-page__eyebrow, h1, h2, p { margin: 0; }.profile-version-page__eyebrow { color: var(--el-color-primary); font-size: 12px; }h1 { font-size: 18px; line-height: 1.2; }h1 + p { color: var(--el-text-color-regular); font-size: 12px; margin-top: var(--space-1); }.profile-version-page__tree, .profile-version-page__context { padding: var(--space-4); }.profile-version-page__context p { color: var(--el-text-color-regular); font-size: 12px; margin-top: var(--space-2); }.profile-version-page__content { display: grid; gap: var(--space-4); }.profile-version-page__card { background: var(--app-surface); border: 1px solid var(--el-border-color); border-radius: var(--el-border-radius-base); padding: var(--space-4); }.profile-version-page__card h2 { font-size: 14px; margin-bottom: var(--space-3); }dl { display: grid; gap: var(--space-2); grid-template-columns: 180px 1fr; margin: 0; }dt { color: var(--el-text-color-regular); }dd { margin: 0; }pre { background: var(--el-fill-color-light); border-radius: var(--el-border-radius-base); margin: 0; overflow: auto; padding: var(--space-3); }.profile-version-page__summary { color: var(--el-text-color-regular); font-size: 12px; margin-bottom: var(--space-2); }.profile-version-page__components { display: grid; gap: var(--space-2); list-style: none; margin: 0; padding: 0; }.profile-version-page__components li { display: flex; justify-content: space-between; }.profile-version-page__components li span:last-child { color: var(--el-text-color-regular); }.profile-version-page__error { color: var(--el-color-danger); }
</style>
