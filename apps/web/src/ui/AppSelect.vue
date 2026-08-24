<script setup lang="ts">
import { computed, ref } from 'vue'

type Option = { label: string; value: number | string }

const props = defineProps<{
  disabled?: boolean
  error?: boolean
  modelValue: number | string
  open?: boolean
  options: Option[]
}>()

const emit = defineEmits<{ 'update:modelValue': [value: number | string] }>()
const isDropdownOpen = ref(false)
const isOpen = computed(() => props.open || isDropdownOpen.value)
const selectedLabel = computed(() => props.options.find((option) => option.value === props.modelValue)?.label ?? '')

function toggleDropdown(): void {
  if (!props.disabled && !props.open) isDropdownOpen.value = !isDropdownOpen.value
}

function selectOption(value: number | string): void {
  if (props.disabled) return
  emit('update:modelValue', value)
  isDropdownOpen.value = false
}
</script>

<template>
  <div class="app-select" :class="{ 'app-select--error': error }">
    <button
      :aria-expanded="isOpen"
      :disabled="disabled"
      class="app-select__trigger"
      type="button"
      @click="toggleDropdown"
    >
      <span>{{ selectedLabel }}</span><span aria-hidden="true">⌄</span>
    </button>
    <div v-if="isOpen" class="app-select__dropdown" role="listbox">
      <button
        v-for="option in options"
        :key="option.value"
        :aria-selected="option.value === modelValue"
        class="app-select__option"
        :class="{ 'is-selected': option.value === modelValue }"
        role="option"
        type="button"
        @click="selectOption(option.value)"
      >{{ option.label }}</button>
    </div>
  </div>
</template>

<style scoped>
.app-select { position: relative; }
.app-select__trigger { align-items: center; background: var(--app-surface); border: 0; border-radius: var(--sd-select-radius, var(--el-border-radius-base)); box-shadow: 0 0 0 1px var(--sd-select-border-color, var(--el-border-color)) inset; color: var(--el-text-color-primary); cursor: pointer; display: flex; justify-content: space-between; min-height: var(--sd-select-height, 32px); padding-inline: var(--sd-select-horizontal-padding, 12px); text-align: left; width: 100%; }
.app-select__trigger:disabled { color: var(--el-text-color-disabled); cursor: not-allowed; }
.app-select--error .app-select__trigger { box-shadow: 0 0 0 1px var(--el-color-danger) inset; }
.app-select__dropdown { background: var(--app-surface); border: 1px solid var(--sd-select-focus-border-color, var(--el-color-primary)); border-radius: var(--sd-select-dropdown-radius, var(--el-border-radius-base)); box-shadow: var(--el-box-shadow-light); left: 0; margin-top: var(--space-1); overflow: hidden; position: absolute; right: 0; top: 100%; z-index: 1; }
.app-select__option { align-items: center; background: transparent; border: 0; color: var(--el-text-color-primary); cursor: pointer; display: flex; height: var(--sd-select-option-height, 32px); padding-inline: var(--sd-select-horizontal-padding, 12px); text-align: left; width: 100%; }
.app-select__option.is-selected { background: var(--sd-select-selected-background, var(--app-selected-bg)); color: var(--el-color-primary); }
</style>
