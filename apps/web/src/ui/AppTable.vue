<script setup lang="ts">
type Column = { key: string; label: string }

defineProps<{
  columns: Column[]
  rows: Array<Record<string, unknown>>
}>()
</script>

<template>
  <div class="app-table-wrap">
    <table class="app-table">
      <thead><tr><th v-for="column in columns" :key="column.key">{{ column.label }}</th></tr></thead>
      <tbody>
        <tr v-for="(row, index) in rows" :key="index">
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
th, td { border-bottom: 1px solid var(--el-border-color); padding: var(--space-3); text-align: left; }
th { color: var(--el-text-color-regular); font-size: 12px; font-weight: 500; }
td { color: var(--el-text-color-primary); font-size: 13px; }
</style>
