<script setup lang="ts">
import { computed } from 'vue'
import type { ComponentDefinition } from '../../../../packages/contracts/src/components.js'
import { buildPreviewStyle, type ComponentPreviewOverrides } from './component-fixtures.js'
import AppAlert from '../ui/AppAlert.vue'
import AppButton from '../ui/AppButton.vue'
import AppDialog from '../ui/AppDialog.vue'
import AppEmpty from '../ui/AppEmpty.vue'
import AppForm from '../ui/AppForm.vue'
import AppInput from '../ui/AppInput.vue'
import AppSelect from '../ui/AppSelect.vue'
import AppTable from '../ui/AppTable.vue'
import AppTag from '../ui/AppTag.vue'

const props = defineProps<{
  definition: ComponentDefinition
  overrides: ComponentPreviewOverrides
}>()

const previewStyle = computed(() => buildPreviewStyle(props.definition, props.overrides))
const options = [
  { label: '教研组', value: 'research' },
  { label: '课程组', value: 'course' },
  { label: '班级组', value: 'class' },
]
const formFields = [
  { label: '资源名称', required: true, value: '教育管理组件包' },
  { error: '请选择可发布的版本号', label: '发布版本', required: true, value: '0.1.1' },
  { disabled: true, label: '资产标识', value: '@org/ui-vue' },
]
const columns = [
  { key: 'name', label: '资产名称' },
  { key: 'status', label: '状态' },
]
const rows = [
  { name: '教育管理组件包', status: '已发布' },
  { name: '课堂互动组件包', status: '草稿' },
  { name: '课程资源组件包', status: '待发布' },
]
</script>

<template>
  <section class="component-preview-fixture" :style="previewStyle" :aria-label="`${definition.id} 预览`">
    <div v-if="definition.id === 'AppButton'" class="component-preview-fixture__rows">
      <AppButton type="primary">确认</AppButton>
      <AppButton>取消</AppButton>
      <AppButton type="danger">删除</AppButton>
      <AppButton type="primary" disabled>不可用</AppButton>
      <AppButton type="primary" loading>保存中</AppButton>
      <AppButton type="primary" aria-label="新建">＋</AppButton>
    </div>

    <div v-else-if="definition.id === 'AppInput'" class="component-preview-fixture__stack">
      <AppInput model-value="组件资产" placeholder="请输入组件名称" />
      <AppInput focused model-value="正在编辑" />
      <AppInput error model-value="" placeholder="名称不能为空" />
      <AppInput disabled model-value="不可编辑" />
    </div>

    <div v-else-if="definition.id === 'AppSelect'" class="component-preview-fixture__stack">
      <AppSelect open model-value="research" :options="options" />
      <AppSelect model-value="course" :options="options" />
      <AppSelect error model-value="" :options="options" />
      <AppSelect disabled model-value="class" :options="options" />
    </div>

    <AppForm v-else-if="definition.id === 'AppForm'" :fields="formFields" />

    <div v-else-if="definition.id === 'AppTable'" class="component-preview-fixture__stack">
      <AppTable :columns="columns" :rows="rows" :hover-row-index="0" />
      <AppTable empty :columns="columns" :rows="[]" />
    </div>

    <AppDialog v-else-if="definition.id === 'AppDialog'" visible loading preview title="发布组件包">
      将当前受控配置发布为不可变版本，历史版本不会被修改。
    </AppDialog>

    <div v-else-if="definition.id === 'AppTag'" class="component-preview-fixture__feedback">
      <AppTag type="success">已发布</AppTag>
      <AppTag type="warning">待确认</AppTag>
    </div>

    <div v-else-if="definition.id === 'AppAlert'" class="component-preview-fixture__feedback">
      <AppAlert title="配置已保存" description="所有状态反馈组件使用固定受控样式。" type="success" />
    </div>

    <div v-else-if="definition.id === 'AppEmpty'" class="component-preview-fixture__feedback">
      <AppEmpty description="暂无待发布的组件包" />
    </div>
  </section>
</template>

<style scoped>
.component-preview-fixture { background: var(--app-surface); border: 1px solid var(--el-border-color); border-radius: var(--el-border-radius-base); min-height: 220px; padding: var(--space-5); }
.component-preview-fixture__rows { align-items: center; display: flex; flex-wrap: wrap; gap: var(--space-3); }
.component-preview-fixture__stack { display: grid; gap: var(--space-4); max-width: 420px; }
.component-preview-fixture__feedback { display: grid; gap: var(--space-4); max-width: 480px; }
</style>
