<script setup lang="ts">
import { ElButton } from 'element-plus'

withDefaults(
  defineProps<{
    type?: 'primary' | 'default' | 'danger'
    disabled?: boolean
    loading?: boolean
  }>(),
  {
    type: 'default',
    disabled: false,
    loading: false,
  },
)
</script>

<template>
  <ElButton :type="type" :disabled="disabled" :loading="loading">
    <slot />
  </ElButton>
</template>
