<script setup lang="ts">
defineProps<{ disabled?: boolean; modelValue: string }>()

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
</script>

<template>
  <input
    class="sd-color-field"
    :disabled="disabled"
    type="color"
    :value="modelValue"
    @input="emit('update:modelValue', ($event.target as HTMLInputElement).value.toUpperCase())"
  >
</template>

<style scoped>
.sd-color-field { background: var(--app-surface); border: 1px solid var(--el-border-color); border-radius: var(--el-border-radius-base); height: var(--component-height); padding: var(--space-1); width: 100%; }
</style>
