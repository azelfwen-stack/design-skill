<script setup lang="ts">
import { ElForm, ElFormItem } from 'element-plus'
import AppInput from './AppInput.vue'

type FormField = {
  disabled?: boolean
  error?: string
  label: string
  required?: boolean
  value: string
}

withDefaults(defineProps<{
  disabled?: boolean
  fields: FormField[]
}>(), { disabled: false })
</script>

<template>
  <ElForm class="app-form" :disabled="disabled" label-position="left" label-width="var(--sd-form-label-width, 96px)">
    <ElFormItem v-for="field in fields" :key="field.label" :error="field.error" :label="field.label" :required="field.required">
      <AppInput :disabled="field.disabled" :error="Boolean(field.error)" :model-value="field.value" />
    </ElFormItem>
  </ElForm>
</template>

<style scoped>
:deep(.el-form-item) { margin-bottom: var(--sd-form-field-gap, 20px); }
:deep(.el-form-item__label) { color: var(--sd-form-label-color, var(--el-text-color-primary)); }
:deep(.el-form-item.is-required > .el-form-item__label::before) { color: var(--sd-form-required-color, var(--el-color-danger)); }
:deep(.el-form-item__error) { color: var(--sd-form-validation-color, var(--el-color-danger)); }
</style>
