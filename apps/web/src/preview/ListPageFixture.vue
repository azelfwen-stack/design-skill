<script setup lang="ts">
import AppButton from '../ui/AppButton.vue'
import AppInput from '../ui/AppInput.vue'
import AppSelect from '../ui/AppSelect.vue'
import AppTable from '../ui/AppTable.vue'

defineProps<{
  theme: {
    buttonHeight: number
    colorPrimary: string
    horizontalPadding: number
    iconGap: number
    radius: number
    shadow: 'none' | 'light' | 'medium'
  }
}>()

const columns = [
  { key: 'name', label: '名称' },
  { key: 'type', label: '类型' },
  { key: 'status', label: '状态' },
]
const rows = [
  { name: '教育管理浅色主题', status: '已发布', type: '主题' },
  { name: '组织 Vue 组件基线', status: '已发布', type: '基础组件' },
  { name: '教育管理图标映射', status: '已发布', type: '图标映射' },
]
</script>

<template>
  <section class="list-page-fixture" aria-label="列表页预览">
    <header>
      <div>
        <p>资产列表</p>
        <small>受控组件预览入口</small>
      </div>
      <AppButton type="primary" :theme="theme">新建资产</AppButton>
    </header>
    <div class="query-bar">
      <AppInput model-value="" placeholder="搜索资产名称" />
      <AppSelect model-value="all" :options="[{ label: '全部类型', value: 'all' }]" />
      <AppButton :theme="theme">重置</AppButton>
      <AppButton type="primary" :theme="theme">查询</AppButton>
    </div>
    <AppTable :columns="columns" :rows="rows" />
    <footer class="pagination">共 3 条 · 1 / 1</footer>
  </section>
</template>

<style scoped>
.list-page-fixture { background: var(--app-surface); border: 1px solid var(--el-border-color); border-radius: var(--el-border-radius-base); padding: var(--space-4); }
header { align-items: center; display: flex; justify-content: space-between; }
p { margin: 0; }
small { color: var(--el-text-color-regular); }
.query-bar { align-items: center; display: grid; gap: var(--space-2); grid-template-columns: 1.5fr 1fr auto auto; margin: var(--space-4) 0; }
.pagination { color: var(--el-text-color-regular); font-size: 12px; margin-top: var(--space-3); text-align: right; }
</style>
