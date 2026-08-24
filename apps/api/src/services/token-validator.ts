import {
  normalizeThemePayload,
  validateThemePayload,
} from '../../../../packages/contracts/src/theme.js'

export type ThemeTokenValidation = {
  errors: Record<string, string>
  valid: boolean
}

export function validateThemeTokens(payload: unknown): ThemeTokenValidation {
  const isLegacy = isCompleteLegacyButtonPayload(payload)
  const validation = validateThemePayload(isLegacy ? normalizeThemePayload(payload) : payload)
  return isLegacy ? { ...validation, errors: toLegacyErrors(validation.errors) } : validation
}

function isCompleteLegacyButtonPayload(payload: unknown): payload is Record<string, unknown> {
  const legacyFields = ['buttonHeight', 'colorPrimary', 'horizontalPadding', 'iconGap', 'radius', 'shadow']
  return Boolean(payload) && typeof payload === 'object' && !Array.isArray(payload)
    && Object.keys(payload as Record<string, unknown>).every((key) => legacyFields.includes(key))
    && legacyFields.every((key) => Object.prototype.hasOwnProperty.call(payload, key))
}

function toLegacyErrors(errors: Record<string, string>): Record<string, string> {
  const paths: Record<string, string> = {
    'components.AppButton.height': 'buttonHeight',
    'components.AppButton.horizontalPadding': 'horizontalPadding',
    'components.AppButton.iconGap': 'iconGap',
    'tokens.color.brandPrimary': 'colorPrimary',
    'tokens.radius.md': 'radius',
    'tokens.radius': 'radius',
    'tokens.shadow.card': 'shadow',
    'tokens.shadow.raised': 'shadow',
  }
  return Object.fromEntries(Object.entries(errors).map(([path, message]) => [paths[path] ?? path, message]))
}
