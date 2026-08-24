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
:deep(.el-input__wrapper) { border-radius: var(--sd-input-radius, var(--el-border-radius-base)); box-shadow: 0 0 0 1px var(--sd-input-border-color, var(--el-border-color)) inset; min-height: var(--sd-input-height, 32px); padding-inline: var(--sd-input-horizontal-padding, 12px); }
:deep(.el-input__inner::placeholder) { color: var(--sd-input-placeholder-color, var(--el-text-color-placeholder)); }
.app-input--focused :deep(.el-input__wrapper) { box-shadow: 0 0 0 1px var(--sd-input-focus-border-color, var(--el-color-primary)) inset, var(--sd-input-focus-shadow, var(--el-box-shadow-light)); }
.app-input--error :deep(.el-input__wrapper) { box-shadow: 0 0 0 1px var(--el-color-danger) inset; }
</style>
