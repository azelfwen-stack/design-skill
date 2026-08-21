export type EducationLightAppButtonPayload = {
  buttonHeight: 32 | 36 | 40
  colorPrimary: string
  horizontalPadding: number
  iconGap: number
  radius: number
  shadow: 'none' | 'light' | 'medium'
}

export const educationLightAppButtonDefaults: EducationLightAppButtonPayload = {
  buttonHeight: 32,
  colorPrimary: '#409EFF',
  horizontalPadding: 16,
  iconGap: 8,
  radius: 8,
  shadow: 'light',
}

export const educationLightAppButtonFields = [
  'buttonHeight',
  'colorPrimary',
  'horizontalPadding',
  'iconGap',
  'radius',
  'shadow',
] as const

export type EducationLightAppButtonField = typeof educationLightAppButtonFields[number]

export function validateEducationLightAppButtonPayload(payload: unknown): {
  errors: Partial<Record<EducationLightAppButtonField | 'payload', string>>
  valid: boolean
} {
  if (!isRecord(payload)) {
    return { errors: { payload: '必须提供完整的 AppButton 草稿配置。' }, valid: false }
  }

  const errors: Partial<Record<EducationLightAppButtonField | 'payload', string>> = {}
  for (const key of Object.keys(payload)) {
    if (!educationLightAppButtonFields.includes(key as EducationLightAppButtonField)) {
      errors.payload = `不支持编辑字段 ${key}。`
    }
  }
  for (const field of educationLightAppButtonFields) {
    const error = validateEducationLightAppButtonField(field, payload[field])
    if (error) errors[field] = error
  }
  return { errors, valid: Object.keys(errors).length === 0 }
}

export function validateEducationLightAppButtonField(
  field: EducationLightAppButtonField,
  value: unknown,
): string | undefined {
  if (field === 'colorPrimary') {
    return typeof value === 'string' && /^#[0-9A-Fa-f]{6}$/.test(value)
      ? undefined
      : '请输入 #RRGGBB 格式的主色。'
  }
  if (field === 'buttonHeight') {
    return value === 32 || value === 36 || value === 40 ? undefined : '按钮高度仅支持 32、36 或 40。'
  }
  if (field === 'horizontalPadding') {
    return isIntegerInRange(value, 8, 24) ? undefined : '横向 Padding 需为 8–24 的整数。'
  }
  if (field === 'radius') {
    return isIntegerInRange(value, 0, 24) ? undefined : '圆角需为 0–24 的整数。'
  }
  if (field === 'iconGap') {
    return isIntegerInRange(value, 0, 16) ? undefined : '图标间距需为 0–16 的整数。'
  }
  return value === 'none' || value === 'light' || value === 'medium' ? undefined : '阴影仅支持无、轻或中。'
}

function isIntegerInRange(value: unknown, minimum: number, maximum: number): boolean {
  return typeof value === 'number' && Number.isInteger(value) && value >= minimum && value <= maximum
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}
