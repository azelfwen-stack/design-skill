import type { ThemePayloadV2 } from '../../../../packages/contracts/src/theme.js'

export function toThemeCssVariables(theme: ThemePayloadV2): Record<`--theme-${string}`, string> {
  return {
    '--theme-color-brand-primary': theme.tokens.color.brandPrimary,
    '--theme-color-success': theme.tokens.color.success,
    '--theme-color-warning': theme.tokens.color.warning,
    '--theme-color-danger': theme.tokens.color.danger,
    '--theme-color-info': theme.tokens.color.info,
    '--theme-color-text-primary': theme.tokens.color.textPrimary,
    '--theme-color-text-regular': theme.tokens.color.textRegular,
    '--theme-color-text-secondary': theme.tokens.color.textSecondary,
    '--theme-color-background-page': theme.tokens.color.backgroundPage,
    '--theme-color-background-surface': theme.tokens.color.backgroundSurface,
    '--theme-color-border-default': theme.tokens.color.borderDefault,
    '--theme-spacing-xs': `${theme.tokens.spacing.xs}px`,
    '--theme-spacing-sm': `${theme.tokens.spacing.sm}px`,
    '--theme-spacing-md': `${theme.tokens.spacing.md}px`,
    '--theme-spacing-lg': `${theme.tokens.spacing.lg}px`,
    '--theme-spacing-xl': `${theme.tokens.spacing.xl}px`,
    '--theme-radius-sm': `${theme.tokens.radius.sm}px`,
    '--theme-radius-md': `${theme.tokens.radius.md}px`,
    '--theme-radius-lg': `${theme.tokens.radius.lg}px`,
    '--theme-shadow-card': shadowValue(theme.tokens.shadow.card),
    '--theme-shadow-raised': shadowValue(theme.tokens.shadow.raised),
    '--theme-component-app-button-height': `${theme.components.AppButton.height}px`,
    '--theme-component-app-button-horizontal-padding': `${theme.components.AppButton.horizontalPadding}px`,
    '--theme-component-app-button-icon-gap': `${theme.components.AppButton.iconGap}px`,
  }
}

function shadowValue(value: ThemePayloadV2['tokens']['shadow']['card']): string {
  return value === 'none' ? 'none' : value === 'medium' ? 'var(--app-shadow-medium)' : 'var(--el-box-shadow-light)'
}
