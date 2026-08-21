<script setup lang="ts">
defineProps<{
  disabled?: boolean
  max: number
  min: number
  modelValue: number
  step?: number
}>()

const emit = defineEmits<{ 'update:modelValue': [value: number] }>()
</script>

<template>
  <input
    class="sd-number-field"
    :disabled="disabled"
    :max="max"
    :min="min"
    :step="step ?? 1"
    type="number"
    :value="modelValue"
    @input="emit('update:modelValue', Number(($event.target as HTMLInputElement).value))"
  >
</template>

<style scoped>
.sd-number-field { border: 1px solid var(--el-border-color); border-radius: var(--el-border-radius-base); box-sizing: border-box; color: var(--el-text-color-primary); height: var(--component-height); padding-inline: var(--space-2); width: 100%; }
</style>
