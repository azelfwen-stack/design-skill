<script setup lang="ts">
import AppButton from '../ui/AppButton.vue'
</script>

<template>
  <section class="list-page-fixture" aria-label="列表页预览">
    <header>
      <div>
        <p>资产列表</p>
        <small>受控组件预览入口</small>
      </div>
      <AppButton type="primary">新建资产</AppButton>
    </header>
    <table>
      <thead><tr><th>名称</th><th>类型</th><th>状态</th></tr></thead>
      <tbody><tr><td>education-light</td><td>主题</td><td>已发布</td></tr></tbody>
    </table>
  </section>
</template>

<style scoped>
.list-page-fixture { border: 1px solid #dcdfe6; border-radius: 8px; padding: 16px; }
header { align-items: center; display: flex; justify-content: space-between; }
p { margin: 0; }
small { color: #909399; }
table { border-collapse: collapse; margin-top: 16px; width: 100%; }
th, td { border-bottom: 1px solid #ebeef5; padding: 10px; text-align: left; }
</style>
