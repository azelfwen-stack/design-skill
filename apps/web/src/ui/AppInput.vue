<script setup lang="ts">
import { ElInput } from 'element-plus'

defineProps<{
  disabled?: boolean
  error?: boolean
  focused?: boolean
  modelValue: string
  placeholder?: string
}>()

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
</script>

<template>
  <ElInput
    :class="{ 'app-input--error': error, 'app-input--focused': focused }"
    :disabled="disabled"
    :model-value="modelValue"
    :placeholder="placeholder"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <template v-if="$slots.prefix" #prefix><slot name="prefix" /></template>
  </ElInput>
</template>

<style scoped>
:deep(.el-input__wrapper) { background: var(--sd-input-background, var(--theme-color-background-surface, var(--app-surface))); border-radius: var(--sd-input-radius, var(--theme-radius-md, var(--el-border-radius-base))); box-shadow: 0 0 0 1px var(--sd-input-border-color, var(--theme-color-border-default, var(--el-border-color))) inset; min-height: var(--sd-input-height, 32px); padding-inline: var(--sd-input-horizontal-padding, var(--theme-spacing-md, 12px)); }
:deep(.el-input__inner) { color: var(--sd-input-text-color, var(--theme-color-text-primary, var(--el-text-color-primary))); }
:deep(.el-input__inner::placeholder) { color: var(--sd-input-placeholder-color, var(--theme-color-text-secondary, var(--el-text-color-placeholder))); }
.app-input--focused :deep(.el-input__wrapper) { box-shadow: 0 0 0 1px var(--sd-input-focus-border-color, var(--theme-color-brand-primary, var(--el-color-primary))) inset, var(--sd-input-focus-shadow, var(--theme-shadow-raised, var(--el-box-shadow-light))); }
.app-input--error :deep(.el-input__wrapper) { box-shadow: 0 0 0 1px var(--sd-input-error-border-color, var(--theme-color-danger, var(--el-color-danger))) inset; }
</style>
