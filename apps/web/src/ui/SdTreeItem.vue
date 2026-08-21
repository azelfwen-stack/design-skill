<script setup lang="ts">
withDefaults(defineProps<{
  active?: boolean
  disabled?: boolean
}>(), {
  active: false,
  disabled: false,
})

const emit = defineEmits<{ click: [] }>()
</script>

<template>
  <button class="sd-tree-item" :class="{ 'is-active': active }" :disabled="disabled" type="button" @click="emit('click')">
    <slot />
  </button>
</template>

<style scoped>
.sd-tree-item { background: transparent; border: 0; border-radius: var(--el-border-radius-base); color: var(--el-text-color-primary); display: block; margin: var(--space-1) 0; padding: var(--space-2); text-align: left; width: 100%; }
.sd-tree-item.is-active { background: var(--app-selected-bg); color: var(--el-color-primary); font-weight: 600; }
.sd-tree-item:disabled { color: var(--el-text-color-regular); cursor: not-allowed; }
</style>
