<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { createDraft, listAssets, type AssetSummary } from '../services/api.js'
import AppButton from '../ui/AppButton.vue'
import AppInput from '../ui/AppInput.vue'
import AppSelect from '../ui/AppSelect.vue'
import AppTable from '../ui/AppTable.vue'

const assets = ref<AssetSummary[]>([])
const errorMessage = ref('')
const isLoading = ref(false)
const searchTerm = ref('')
const selectedStatus = ref('published')
const selectedType = ref('')

const typeOptions = [
  { label: '全部类型', value: '' },
  { label: '主题', value: 'theme' },
  { label: '基础组件', value: 'base_component' },
  { label: '图标映射', value: 'icon_map' },
  { label: '页面模式', value: 'pattern' },
]
const statusOptions = [{ label: '已发布', value: 'published' }]
const columns = [
  { key: 'name', label: '资产名称' },
  { key: 'type', label: '类型' },
  { key: 'version', label: '最新发布版本' },
  { key: 'drafts', label: '草稿状态' },
]
const tableRows = computed(() => assets.value
  .filter((asset) => `${asset.name} ${asset.key}`.toLowerCase().includes(searchTerm.value.toLowerCase()))
  .map((asset) => ({
    drafts: asset.draftCount ? `${asset.draftCount} 个草稿` : '无草稿',
    name: `${asset.name} (${asset.key})`,
    type: typeLabel(asset.type),
    version: asset.latestPublishedVersion ?? '—',
  })))

onMounted(() => void loadAssets())
watch([selectedType, selectedStatus], () => void loadAssets())

async function loadAssets() {
  isLoading.value = true
  errorMessage.value = ''
  try {
    assets.value = await listAssets({ status: selectedStatus.value, type: selectedType.value || undefined })
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '资产列表暂不可用。'
  } finally {
    isLoading.value = false
  }
}

async function copyTheme(asset: AssetSummary) {
  if (asset.key !== 'education-light' || !asset.latestPublishedVersion) return
  errorMessage.value = ''
  try {
    const draft = await createDraft(asset.id, asset.latestPublishedVersion)
    window.location.hash = `#/editor/theme/${draft.draftId}`
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '创建草稿失败。'
  }
}

function typeLabel(type: string): string {
  return ({ base_component: '基础组件', icon_map: '图标映射', pattern: '页面模式', theme: '主题' } as Record<string, string>)[type] ?? type
}
</script>

<template>
  <main class="assets-page">
    <header class="assets-page__header">
      <div>
        <p class="assets-page__eyebrow">设计资产平台</p>
        <h1>资产中心</h1>
        <p>管理可编辑、可发布、可被 Skill 调用的设计资产</p>
      </div>
      <AppButton type="primary" disabled>新建 Design Profile（一期暂未开放）</AppButton>
    </header>

    <section class="assets-page__toolbar" aria-label="资产筛选">
      <AppSelect v-model="selectedType" :options="typeOptions" />
      <AppSelect v-model="selectedStatus" :options="statusOptions" />
      <AppInput v-model="searchTerm" placeholder="搜索名称或资产 Key" />
      <AppButton :loading="isLoading" @click="loadAssets">刷新</AppButton>
    </section>

    <p v-if="errorMessage" class="assets-page__error">{{ errorMessage }}</p>
    <section v-else class="assets-page__table-card">
      <AppTable :columns="columns" :rows="tableRows" />
      <div v-for="asset in assets" :key="asset.id" class="assets-page__actions">
        <template v-if="asset.key === 'education-light'">
          <span>教育管理主题支持基于精确发布版本复制。</span>
          <AppButton @click="copyTheme(asset)">复制为草稿并进入编辑器</AppButton>
        </template>
      </div>
      <div v-if="!isLoading && !assets.length" class="assets-page__empty">
        <p>先从 education-light 主题开始。</p>
        <AppButton @click="selectedType = 'theme'">查看预置主题</AppButton>
      </div>
    </section>
  </main>
</template>

<style scoped>
.assets-page { margin: 0 auto; max-width: 1440px; padding: var(--space-6); }
.assets-page__header { align-items: start; display: flex; justify-content: space-between; margin-bottom: var(--space-6); }
.assets-page__eyebrow, h1, p { margin: 0; }
.assets-page__eyebrow { color: var(--el-color-primary); font-size: 13px; margin-bottom: var(--space-2); }
h1 { font-size: 24px; line-height: 1.3; }
h1 + p { color: var(--el-text-color-regular); margin-top: var(--space-2); }
.assets-page__toolbar { align-items: center; background: var(--app-surface); border: 1px solid var(--el-border-color); border-radius: var(--el-border-radius-base); display: grid; gap: var(--space-3); grid-template-columns: 160px 160px minmax(240px, 1fr) auto; padding: var(--space-4); }
.assets-page__table-card { background: var(--app-surface); border: 1px solid var(--el-border-color); border-radius: var(--el-border-radius-base); margin-top: var(--space-4); overflow: hidden; padding: var(--space-4); }
.assets-page__actions { align-items: center; border-top: 1px solid var(--el-border-color); color: var(--el-text-color-regular); display: flex; font-size: 13px; justify-content: space-between; padding: var(--space-3) 0; }
.assets-page__error { color: var(--el-color-danger); margin-top: var(--space-4); }
.assets-page__empty { color: var(--el-text-color-regular); padding: var(--space-6); text-align: center; }
</style>
