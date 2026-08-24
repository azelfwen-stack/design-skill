<script setup lang="ts">
type Column = { key: string; label: string }

defineProps<{
  columns: Column[]
  empty?: boolean
  hoverRowIndex?: number
  rows: Array<Record<string, unknown>>
}>()
</script>

<template>
  <div class="app-table-wrap">
    <table class="app-table">
      <thead><tr><th v-for="column in columns" :key="column.key">{{ column.label }}</th></tr></thead>
      <tbody>
        <tr v-if="empty"><td class="app-table__empty" :colspan="columns.length">暂无数据</td></tr>
        <tr v-for="(row, index) in empty ? [] : rows" :key="index" :class="{ 'app-table__row--hover': index === hoverRowIndex }">
          <td v-for="column in columns" :key="column.key">
            <slot :name="column.key" :row="row">{{ row[column.key] }}</slot>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.app-table-wrap { overflow: auto; }
.app-table { border-collapse: collapse; width: 100%; }
th, td { border-bottom: 1px solid var(--sd-table-border-color, var(--el-border-color)); padding: var(--space-3); text-align: left; }
th { background: var(--sd-table-header-background, var(--app-surface)); color: var(--sd-table-header-text-color, var(--el-text-color-regular)); font-size: 12px; font-weight: 500; height: var(--sd-table-header-height, 44px); }
td { color: var(--el-text-color-primary); font-size: 13px; height: var(--sd-table-row-height, 44px); }
tbody tr:nth-child(even) { background: var(--sd-table-stripe-background, transparent); }
.app-table__row--hover { background: var(--sd-table-hover-background, var(--app-selected-bg)) !important; }
.app-table__empty { color: var(--el-text-color-placeholder); height: auto; padding-block: var(--sd-table-empty-spacing, 32px); text-align: center; }
</style>
