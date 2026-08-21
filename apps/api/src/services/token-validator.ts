import {
  validateEducationLightAppButtonPayload,
  type EducationLightAppButtonField,
} from '../../../../packages/contracts/src/theme.js'

export type ThemeTokenValidation = {
  errors: Partial<Record<EducationLightAppButtonField | 'payload', string>>
  valid: boolean
}

export function validateThemeTokens(payload: unknown): ThemeTokenValidation {
  return validateEducationLightAppButtonPayload(payload)
}
