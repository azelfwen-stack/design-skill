<script setup lang="ts">
import { ElOption, ElSelect } from 'element-plus'

type Option = { label: string; value: number | string }

defineProps<{
  disabled?: boolean
  error?: boolean
  modelValue: number | string
  open?: boolean
  options: Option[]
}>()

const emit = defineEmits<{ 'update:modelValue': [value: number | string] }>()
</script>

<template>
  <div class="app-select" :class="{ 'app-select--error': error }">
    <ElSelect :disabled="disabled" :model-value="modelValue" @update:model-value="emit('update:modelValue', $event)">
      <ElOption v-for="option in options" :key="option.value" :label="option.label" :value="option.value" />
    </ElSelect>
    <div v-if="open" class="app-select__dropdown" role="listbox">
      <div
        v-for="option in options"
        :key="option.value"
        class="app-select__option"
        :class="{ 'is-selected': option.value === modelValue }"
        role="option"
        :aria-selected="option.value === modelValue"
      >{{ option.label }}</div>
    </div>
  </div>
</template>

<style scoped>
.app-select { position: relative; }
:deep(.el-select__wrapper) { border-radius: var(--sd-select-radius, var(--el-border-radius-base)); box-shadow: 0 0 0 1px var(--sd-select-border-color, var(--el-border-color)) inset; min-height: var(--sd-select-height, 32px); padding-inline: var(--sd-select-horizontal-padding, 12px); }
.app-select--error :deep(.el-select__wrapper) { box-shadow: 0 0 0 1px var(--el-color-danger) inset; }
.app-select__dropdown { background: var(--app-surface); border: 1px solid var(--sd-select-focus-border-color, var(--el-color-primary)); border-radius: var(--sd-select-dropdown-radius, var(--el-border-radius-base)); box-shadow: var(--el-box-shadow-light); left: 0; margin-top: var(--space-1); overflow: hidden; position: absolute; right: 0; top: 100%; z-index: 1; }
.app-select__option { align-items: center; display: flex; height: var(--sd-select-option-height, 32px); padding-inline: var(--sd-select-horizontal-padding, 12px); }
.app-select__option.is-selected { background: var(--sd-select-selected-background, var(--app-selected-bg)); color: var(--el-color-primary); }
</style>
