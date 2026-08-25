<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  createThemePackageDraft,
  listThemePackages,
  type ThemePackageSummary,
} from '../services/api.js'
import AppButton from '../ui/AppButton.vue'
import AppInput from '../ui/AppInput.vue'
import AppTable from '../ui/AppTable.vue'
import SdSideLayout from '../ui/SdSideLayout.vue'
import SdTreeItem from '../ui/SdTreeItem.vue'
import ThemePackageCreateDialog from './ThemePackageCreateDialog.vue'

type ThemeScope = 'all' | 'base' | 'mine'

const themes = ref<ThemePackageSummary[]>([])
const errorMessage = ref('')
const isLoading = ref(false)
const isCreateDialogOpen = ref(false)
const searchTerm = ref('')
const selectedScope = ref<ThemeScope>('all')
const sourceThemeKey = ref('education-admin-base')

const columns = [
  { key: 'name', label: '主题名称' },
  { key: 'source', label: '来源主题' },
  { key: 'baseComponent', label: '基础组件版本' },
  { key: 'version', label: '最新发布版本' },
  { key: 'drafts', label: '草稿状态' },
  { key: 'updatedAt', label: '最后更新' },
  { key: 'references', label: '引用数' },
  { key: 'operation', label: '操作' },
]
const visibleThemes = computed(() => themes.value.filter((theme) => (
  selectedScope.value !== 'mine' || !theme.isBase
)).filter((theme) => (
  `${theme.name} ${theme.key}`.toLowerCase().includes(searchTerm.value.toLowerCase())
)))
const tableRows = computed(() => visibleThemes.value.map((theme) => ({
  baseComponent: theme.baseComponent
    ? `${theme.baseComponent.assetKey}@${theme.baseComponent.version}`
    : '未配置',
  drafts: theme.latestDraftId ? `${theme.draftCount} 个草稿 · 可继续编辑` : '无草稿',
  name: `${theme.name} (${theme.key})`,
  operation: '',
  references: theme.referenceCount,
  source: theme.isBase
    ? '系统预置'
    : theme.sourceThemeKey && theme.sourceThemeVersion
      ? `${theme.sourceThemeKey}@${theme.sourceThemeVersion}`
      : '自定义主题',
  theme,
  updatedAt: theme.lastUpdated ?? '—',
  version: theme.latestPublishedVersion ?? '—',
})))

onMounted(() => void loadThemes())
watch(selectedScope, () => void loadThemes())

async function loadThemes(): Promise<void> {
  isLoading.value = true
  errorMessage.value = ''
  try {
    themes.value = await listThemePackages(selectedScope.value === 'base' ? 'base' : 'all')
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '主题列表暂不可用。'
  } finally {
    isLoading.value = false
  }
}

function resumeDraft(theme: ThemePackageSummary): void {
  if (theme.latestDraftId) navigateToDraft(theme.latestDraftId)
}

async function createVersionDraft(theme: ThemePackageSummary): Promise<void> {
  if (!theme.latestPublishedVersion) return
  errorMessage.value = ''
  try {
    const draft = await createThemePackageDraft(theme.key, theme.latestPublishedVersion)
    navigateToDraft(draft.draftId)
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '创建版本草稿失败。'
  }
}

function openCreateDialog(theme?: ThemePackageSummary): void {
  sourceThemeKey.value = theme?.key ?? 'education-admin-base'
  isCreateDialogOpen.value = true
}

function navigateToDraft(draftId: string): void {
  window.location.hash = `#/editor/theme/${draftId}`
}
</script>

<template>
  <SdSideLayout class="assets-page">
    <template #top>
      <header class="assets-page__header">
        <div>
          <p class="assets-page__eyebrow">设计资产平台</p>
          <h1>主题库</h1>
          <p>以主题为单位管理 Token、基础组件和锁定依赖</p>
        </div>
        <div class="assets-page__header-actions">
          <AppButton @click="window.location.hash = '#/profiles/new'">Design Profile</AppButton>
          <AppButton type="primary" @click="openCreateDialog()">新建主题</AppButton>
        </div>
      </header>
    </template>

    <template #left>
      <nav class="assets-page__tree" aria-label="主题范围">
        <p>主题范围</p>
        <SdTreeItem :active="selectedScope === 'all'" @click="selectedScope = 'all'">全部主题</SdTreeItem>
        <SdTreeItem :active="selectedScope === 'base'" @click="selectedScope = 'base'">基础主题</SdTreeItem>
        <SdTreeItem :active="selectedScope === 'mine'" @click="selectedScope = 'mine'">我的主题</SdTreeItem>
      </nav>
    </template>

    <section class="assets-page__toolbar" aria-label="主题筛选">
      <AppInput v-model="searchTerm" placeholder="搜索主题名称或 Theme Key" />
      <AppButton :loading="isLoading" @click="loadThemes">刷新</AppButton>
    </section>

    <p v-if="errorMessage" class="assets-page__error">{{ errorMessage }}</p>
    <section v-else class="assets-page__table-card">
      <AppTable :columns="columns" :empty="!isLoading && !tableRows.length" :rows="tableRows">
        <template #operation="{ row }">
          <div class="assets-page__row-actions">
            <AppButton v-if="row.theme.latestDraftId" type="primary" @click="resumeDraft(row.theme)">继续编辑</AppButton>
            <AppButton v-if="row.theme.latestPublishedVersion" @click="createVersionDraft(row.theme)">新建版本草稿</AppButton>
            <AppButton v-if="row.theme.latestPublishedVersion" @click="openCreateDialog(row.theme)">创建主题副本</AppButton>
            <AppButton v-if="row.theme.latestPublishedVersion" disabled>查看版本</AppButton>
          </div>
        </template>
      </AppTable>
    </section>

    <template #right>
      <aside class="assets-page__context">
        <strong>主题规则</strong>
        <p>主题副本会获得独立 Theme Key，并保留精确来源版本。</p>
        <p>新建版本草稿沿用当前主题身份；已发布版本保持不可变。</p>
      </aside>
    </template>

    <template #bottom><div class="assets-page__footer">一个主题统一包含四个工作区部分。</div></template>
  </SdSideLayout>

  <ThemePackageCreateDialog
    v-if="isCreateDialogOpen"
    :initial-source-key="sourceThemeKey"
    :themes="themes"
    @close="isCreateDialogOpen = false"
    @created="navigateToDraft"
  />
</template>

<style scoped>
.assets-page__header, .assets-page__header-actions, .assets-page__row-actions { align-items: center; display: flex; }
.assets-page__header { height: 100%; justify-content: space-between; padding: 0 var(--space-6); }
.assets-page__header-actions, .assets-page__row-actions { gap: var(--space-2); }
.assets-page__row-actions { flex-wrap: wrap; }
.assets-page__eyebrow, h1, p { margin: 0; }
.assets-page__eyebrow { color: var(--el-color-primary); font-size: 12px; }
h1 { font-size: 18px; line-height: 1.2; }
h1 + p { color: var(--el-text-color-regular); font-size: 12px; margin-top: var(--space-1); }
.assets-page__tree, .assets-page__context { padding: var(--space-4); }
.assets-page__tree p, .assets-page__context p { color: var(--el-text-color-regular); font-size: 12px; margin: var(--space-2) 0; }
.assets-page__tree p:first-child { font-weight: 600; margin-top: 0; }
.assets-page__toolbar { align-items: center; background: var(--app-surface); border: 1px solid var(--el-border-color); border-radius: var(--el-border-radius-base); display: grid; gap: var(--space-3); grid-template-columns: minmax(240px, 1fr) auto; padding: var(--space-4); }
.assets-page__table-card { background: var(--app-surface); border: 1px solid var(--el-border-color); border-radius: var(--el-border-radius-base); margin-top: var(--space-4); overflow: hidden; padding: var(--space-4); }
.assets-page__error { color: var(--el-color-danger); margin-top: var(--space-4); }
.assets-page__context { display: grid; gap: var(--space-2); }
.assets-page__context strong { font-size: 13px; }
.assets-page__footer { align-items: center; color: var(--el-text-color-regular); display: flex; font-size: 12px; height: 100%; padding: 0 var(--space-6); }
</style>
