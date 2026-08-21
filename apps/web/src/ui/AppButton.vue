<script setup lang="ts">
import { ElButton } from 'element-plus'
import { computed } from 'vue'

type ButtonTheme = {
  buttonHeight: number
  colorPrimary: string
  horizontalPadding: number
  iconGap: number
  radius: number
  shadow: 'none' | 'light' | 'medium'
}

const props = withDefaults(
  defineProps<{
    type?: 'primary' | 'default' | 'danger'
    disabled?: boolean
    loading?: boolean
    theme?: ButtonTheme
  }>(),
  {
    type: 'default',
    disabled: false,
    loading: false,
  },
)

const buttonStyle = computed(() => {
  if (!props.theme) return undefined
  const shadow = props.theme.shadow === 'none'
    ? 'none'
    : props.theme.shadow === 'medium'
      ? 'var(--app-shadow-medium)'
      : 'var(--el-box-shadow-light)'
  const background = props.type === 'danger' ? 'var(--el-color-danger)' : props.theme.colorPrimary

  return {
    '--el-button-bg-color': props.type === 'default' ? 'var(--app-surface)' : background,
    '--el-button-border-color': props.type === 'default' ? 'var(--el-border-color)' : background,
    '--el-button-hover-bg-color': props.type === 'default' ? 'var(--app-selected-bg)' : background,
    '--el-button-hover-border-color': props.type === 'default' ? 'var(--el-color-primary)' : background,
    '--el-button-text-color': props.type === 'default' ? 'var(--el-text-color-primary)' : 'var(--app-surface)',
    borderRadius: `${props.theme.radius}px`,
    boxShadow: shadow,
    gap: `${props.theme.iconGap}px`,
    height: `${props.theme.buttonHeight}px`,
    paddingInline: `${props.theme.horizontalPadding}px`,
  }
})
</script>

<template>
  <ElButton :type="type" :disabled="disabled" :loading="loading" :style="buttonStyle">
    <slot />
  </ElButton>
</template>
