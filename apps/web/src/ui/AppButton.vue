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
  <ElButton class="app-button" :type="type" :disabled="disabled" :loading="loading" :style="buttonStyle">
    <slot />
  </ElButton>
</template>

<style>
.app-button.el-button { border-radius: var(--sd-button-radius, var(--theme-radius-md, var(--el-border-radius-base))); box-shadow: var(--sd-button-shadow, var(--theme-shadow-card, none)); gap: var(--sd-button-icon-gap, var(--theme-component-app-button-icon-gap, var(--theme-spacing-sm, 8px))); height: var(--sd-button-height, var(--theme-component-app-button-height, 32px)); padding-inline: var(--sd-button-horizontal-padding, var(--theme-component-app-button-horizontal-padding, 16px)); }
.app-button.el-button:not(.el-button--primary):not(.el-button--danger) { --el-button-bg-color: var(--sd-button-background, var(--theme-color-background-surface, var(--app-surface))); --el-button-border-color: var(--sd-button-border-color, var(--theme-color-border-default, var(--el-border-color))); }
.app-button.el-button--primary { --el-button-bg-color: var(--sd-button-primary-color, var(--theme-color-brand-primary, var(--el-color-primary))); --el-button-border-color: var(--sd-button-primary-color, var(--theme-color-brand-primary, var(--el-color-primary))); }
.app-button.el-button--danger { --el-button-bg-color: var(--sd-button-danger-color, var(--theme-color-danger, var(--el-color-danger))); --el-button-border-color: var(--sd-button-danger-color, var(--theme-color-danger, var(--el-color-danger))); }
.app-button.el-button.is-disabled { --el-button-disabled-bg-color: var(--sd-button-disabled-color, var(--theme-color-info, var(--el-color-primary-light-5))); --el-button-disabled-border-color: var(--sd-button-disabled-color, var(--theme-color-info, var(--el-color-primary-light-5))); }
</style>
