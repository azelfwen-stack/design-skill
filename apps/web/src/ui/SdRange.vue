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
    class="sd-range"
    :disabled="disabled"
    :max="max"
    :min="min"
    :step="step ?? 1"
    type="range"
    :value="modelValue"
    @input="emit('update:modelValue', Number(($event.target as HTMLInputElement).value))"
  >
</template>

<style scoped>
.sd-range { accent-color: var(--el-color-primary); width: 100%; }
</style>
