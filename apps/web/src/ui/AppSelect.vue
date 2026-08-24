<script setup lang="ts">
import { ElOption, ElSelect } from 'element-plus'

type Option = { label: string; value: number | string }

defineProps<{
  disabled?: boolean
  error?: boolean
  modelValue: number | string
  options: Option[]
}>()

const emit = defineEmits<{ 'update:modelValue': [value: number | string] }>()

function updateValue(value: unknown): void {
  if (typeof value === 'number' || typeof value === 'string') emit('update:modelValue', value)
}
</script>

<template>
  <ElSelect
    :class="{ 'app-select--error': error }"
    :disabled="disabled"
    :model-value="modelValue"
    class="app-select"
    popper-class="app-select__popper"
    :teleported="false"
    @update:model-value="updateValue"
  >
    <ElOption v-for="option in options" :key="option.value" :label="option.label" :value="option.value" />
  </ElSelect>
</template>

<style>
.app-select { --el-select-input-focus-border-color: var(--sd-select-focus-border-color, var(--el-color-primary)); --el-select-width: 100%; }
.app-select .el-select__wrapper { background: var(--app-surface); border-radius: var(--sd-select-radius, var(--el-border-radius-base)); box-shadow: 0 0 0 1px var(--sd-select-border-color, var(--el-border-color)) inset; min-height: var(--sd-select-height, 32px); padding-inline: var(--sd-select-horizontal-padding, 12px); }
.app-select .el-select__wrapper.is-focused { box-shadow: 0 0 0 1px var(--sd-select-focus-border-color, var(--el-color-primary)) inset; }
.app-select.app-select--error .el-select__wrapper { box-shadow: 0 0 0 1px var(--el-color-danger) inset; }
.app-select__popper.el-popper { border-color: var(--sd-select-focus-border-color, var(--el-border-color-light)); border-radius: var(--sd-select-dropdown-radius, var(--el-border-radius-base)); }
.app-select__popper .el-select-dropdown__item { height: var(--sd-select-option-height, 32px); line-height: var(--sd-select-option-height, 32px); padding-inline: var(--sd-select-horizontal-padding, 12px); }
.app-select__popper .el-select-dropdown__item.is-selected { background: var(--sd-select-selected-background, var(--app-selected-bg)); }
</style>
