<script setup lang="ts">
import { ElOption, ElSelect } from 'element-plus'
import { nextTick, onMounted, ref, watch } from 'vue'

type Option = { label: string; value: number | string }

const props = defineProps<{
  disabled?: boolean
  error?: boolean
  modelValue: number | string
  open?: boolean
  options: Option[]
}>()

const emit = defineEmits<{ 'update:modelValue': [value: number | string] }>()
const selectRef = ref<InstanceType<typeof ElSelect>>()

function syncPreviewOpen(open: boolean | undefined): void {
  nextTick(() => {
    if (open) selectRef.value?.focus()
    else selectRef.value?.blur()
  })
}

onMounted(() => syncPreviewOpen(props.open))
watch(() => props.open, syncPreviewOpen)

function updateValue(value: unknown): void {
  if (typeof value === 'number' || typeof value === 'string') emit('update:modelValue', value)
}
</script>

<template>
  <ElSelect
    ref="selectRef"
    :automatic-dropdown="open"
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
.app-select { --el-select-input-focus-border-color: var(--sd-select-focus-border-color, var(--theme-color-brand-primary, var(--el-color-primary))); --el-select-width: 100%; }
.app-select .el-select__wrapper { background: var(--sd-select-background, var(--theme-color-background-surface, var(--app-surface))); border-radius: var(--sd-select-radius, var(--theme-radius-md, var(--el-border-radius-base))); box-shadow: 0 0 0 1px var(--sd-select-border-color, var(--theme-color-border-default, var(--el-border-color))) inset; color: var(--sd-select-text-color, var(--theme-color-text-primary, var(--el-text-color-primary))); min-height: var(--sd-select-height, 32px); padding-inline: var(--sd-select-horizontal-padding, var(--theme-spacing-md, 12px)); }
.app-select .el-select__wrapper.is-focused { box-shadow: 0 0 0 1px var(--sd-select-focus-border-color, var(--theme-color-brand-primary, var(--el-color-primary))) inset; }
.app-select.app-select--error .el-select__wrapper { box-shadow: 0 0 0 1px var(--sd-select-error-border-color, var(--theme-color-danger, var(--el-color-danger))) inset; }
.app-select__popper.el-popper { background: var(--sd-select-dropdown-background, var(--theme-color-background-surface, var(--app-surface))); border-color: var(--sd-select-focus-border-color, var(--theme-color-border-default, var(--el-border-color-light))); border-radius: var(--sd-select-dropdown-radius, var(--theme-radius-md, var(--el-border-radius-base))); box-shadow: var(--sd-select-dropdown-shadow, var(--theme-shadow-raised, var(--el-box-shadow-light))); }
.app-select__popper .el-select-dropdown__item { color: var(--sd-select-option-text-color, var(--theme-color-text-regular, var(--el-text-color-regular))); height: var(--sd-select-option-height, var(--theme-spacing-xl, 32px)); line-height: var(--sd-select-option-height, var(--theme-spacing-xl, 32px)); padding-inline: var(--sd-select-horizontal-padding, var(--theme-spacing-md, 12px)); }
.app-select__popper .el-select-dropdown__item.is-selected { background: var(--sd-select-selected-background, var(--theme-color-background-page, var(--app-selected-bg))); }
</style>
