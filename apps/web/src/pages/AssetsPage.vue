<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { assetEntryActions, type AssetEntryAction } from '../asset-entry.js'
import { createDraft, listAssets, type AssetSummary } from '../services/api.js'
import AppButton from '../ui/AppButton.vue'
import AppInput from '../ui/AppInput.vue'
import AppSelect from '../ui/AppSelect.vue'
import AppTable from '../ui/AppTable.vue'
import SdSideLayout from '../ui/SdSideLayout.vue'
import SdTreeItem from '../ui/SdTreeItem.vue'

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
  { key: 'updatedAt', label: '最后更新' },
  { key: 'references', label: '引用数' },
  { key: 'operation', label: '操作' },
]
const tableRows = computed(() => assets.value
  .filter((asset) => `${asset.name} ${asset.key}`.toLowerCase().includes(searchTerm.value.toLowerCase()))
  .map((asset) => ({
    drafts: asset.latestDraftId ? `${asset.draftCount} 个草稿 · 可继续编辑` : '无草稿',
    asset,
    name: `${asset.name} (${asset.key})`,
    operation: '',
    references: asset.referenceCount,
    type: typeLabel(asset.type),
    updatedAt: asset.lastUpdated ?? '—',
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

async function runAction(asset: AssetSummary, action: AssetEntryAction) {
  if (action.kind === 'resume' && asset.latestDraftId) {
    window.location.hash = `#/editor/theme/${asset.latestDraftId}`
    return
  }
  if (!asset.latestPublishedVersion) return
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
  <SdSideLayout class="assets-page">
    <template #top>
      <header class="assets-page__header">
        <div>
          <p class="assets-page__eyebrow">设计资产平台</p>
          <h1>资产中心</h1>
          <p>管理可编辑、可发布、可被 Skill 调用的设计资产</p>
        </div>
        <AppButton type="primary" @click="window.location.hash = '#/profiles/new'">新建 Design Profile</AppButton>
      </header>
    </template>

    <template #left>
      <nav class="assets-page__tree" aria-label="资产类型">
        <p>资产类型</p>
        <SdTreeItem :active="selectedType === ''" @click="selectedType = ''">全部资产</SdTreeItem>
        <SdTreeItem :active="selectedType === 'theme'" @click="selectedType = 'theme'">全局风格 · 主题</SdTreeItem>
        <SdTreeItem :active="selectedType === 'base_component'" @click="selectedType = 'base_component'">基础组件</SdTreeItem>
        <SdTreeItem :active="selectedType === 'icon_map'" @click="selectedType = 'icon_map'">图标映射</SdTreeItem>
        <SdTreeItem :active="selectedType === 'pattern'" @click="selectedType = 'pattern'">页面模式</SdTreeItem>
        <p>后续能力</p>
        <SdTreeItem @click="window.location.hash = '#/profiles/new'">Design Profile</SdTreeItem>
      </nav>
    </template>

    <section class="assets-page__toolbar" aria-label="资产筛选">
      <AppSelect v-model="selectedType" :options="typeOptions" />
      <AppSelect v-model="selectedStatus" :options="statusOptions" />
      <AppInput v-model="searchTerm" placeholder="搜索名称或资产 Key" />
      <AppButton :loading="isLoading" @click="loadAssets">刷新</AppButton>
    </section>

    <p v-if="errorMessage" class="assets-page__error">{{ errorMessage }}</p>
    <section v-else class="assets-page__table-card">
      <AppTable :columns="columns" :rows="tableRows">
        <template #operation="{ row }">
          <AppButton
            v-for="action in assetEntryActions(row.asset)"
            :key="action.kind"
            :type="action.kind === 'resume' ? 'primary' : 'default'"
            @click="runAction(row.asset, action)"
          >{{ action.label }}</AppButton>
        </template>
      </AppTable>
      <div v-if="!isLoading && !assets.length" class="assets-page__empty">
        <p>选择可编辑主题或基础组件开始。</p>
        <AppButton @click="selectedType = 'theme'">查看预置主题</AppButton>
      </div>
    </section>

    <template #right>
      <aside class="assets-page__context">
        <strong>草稿规则</strong>
        <p>education-light 主题和 @org/ui-vue 基础组件包可从精确发布版本新建草稿。</p>
        <p>已发布版本不会被草稿保存改写。</p>
      </aside>
    </template>

    <template #bottom><div class="assets-page__footer">选择可编辑资产后将进入草稿编辑工作台。</div></template>
  </SdSideLayout>
</template>

<style scoped>
.assets-page__header { align-items: center; display: flex; height: 100%; justify-content: space-between; padding: 0 var(--space-6); }
.assets-page__eyebrow, h1, p { margin: 0; }
.assets-page__eyebrow { color: var(--el-color-primary); font-size: 12px; }
h1 { font-size: 18px; line-height: 1.2; }
h1 + p { color: var(--el-text-color-regular); font-size: 12px; margin-top: var(--space-1); }
.assets-page__tree, .assets-page__context { padding: var(--space-4); }
.assets-page__tree p, .assets-page__context p { color: var(--el-text-color-regular); font-size: 12px; margin: var(--space-2) 0; }
.assets-page__tree p:first-child { font-weight: 600; margin-top: 0; }
.assets-page__toolbar { align-items: center; background: var(--app-surface); border: 1px solid var(--el-border-color); border-radius: var(--el-border-radius-base); display: grid; gap: var(--space-3); grid-template-columns: 160px 160px minmax(240px, 1fr) auto; padding: var(--space-4); }
.assets-page__table-card { background: var(--app-surface); border: 1px solid var(--el-border-color); border-radius: var(--el-border-radius-base); margin-top: var(--space-4); overflow: hidden; padding: var(--space-4); }
.assets-page__error { color: var(--el-color-danger); margin-top: var(--space-4); }
.assets-page__empty { color: var(--el-text-color-regular); padding: var(--space-6); text-align: center; }
.assets-page__context { display: grid; gap: var(--space-2); }
.assets-page__context strong { font-size: 13px; }
.assets-page__footer { align-items: center; color: var(--el-text-color-regular); display: flex; font-size: 12px; height: 100%; padding: 0 var(--space-6); }
</style>
