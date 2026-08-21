<script setup lang="ts">
import { ElOption, ElSelect } from 'element-plus'

type Option = { label: string; value: number | string }

defineProps<{
  disabled?: boolean
  modelValue: number | string
  options: Option[]
}>()

const emit = defineEmits<{ 'update:modelValue': [value: number | string] }>()
</script>

<template>
  <ElSelect :disabled="disabled" :model-value="modelValue" @update:model-value="emit('update:modelValue', $event)">
    <ElOption v-for="option in options" :key="option.value" :label="option.label" :value="option.value" />
  </ElSelect>
</template>
