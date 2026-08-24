const colorTokenKeys = [
  'brandPrimary', 'success', 'warning', 'danger', 'info', 'textPrimary', 'textRegular', 'textSecondary',
  'backgroundPage', 'backgroundSurface', 'borderDefault',
] as const
const spacingTokenKeys = ['xs', 'sm', 'md', 'lg', 'xl'] as const
const radiusTokenKeys = ['sm', 'md', 'lg'] as const
const shadowTokenKeys = ['card', 'raised'] as const
const allThemeConsumers = ['AppButton', 'AppInput', 'AppSelect', 'AppTable', 'AppDialog']
const colorTokenImpacts = {
  backgroundPage: ['AppSelect', 'AppTable'],
  backgroundSurface: allThemeConsumers,
  borderDefault: allThemeConsumers,
  brandPrimary: ['AppButton', 'AppInput', 'AppSelect', 'AppDialog'],
  danger: ['AppButton', 'AppInput', 'AppSelect', 'AppDialog'],
  info: ['AppButton'],
  success: ['AppButton'],
  textPrimary: ['AppInput', 'AppSelect', 'AppTable', 'AppDialog'],
  textRegular: ['AppSelect', 'AppTable', 'AppDialog'],
  textSecondary: ['AppInput', 'AppTable'],
  warning: ['AppSelect'],
} satisfies Record<typeof colorTokenKeys[number], string[]>
const spacingTokenImpacts = {
  lg: ['AppDialog'], md: ['AppInput', 'AppSelect', 'AppTable', 'AppDialog'], sm: ['AppButton'], xl: ['AppSelect', 'AppTable'], xs: ['AppButton'],
} satisfies Record<typeof spacingTokenKeys[number], string[]>
const radiusTokenImpacts = {
  lg: ['AppDialog'], md: allThemeConsumers, sm: ['AppButton'],
} satisfies Record<typeof radiusTokenKeys[number], string[]>
const shadowTokenImpacts = {
  card: ['AppButton', 'AppTable'], raised: ['AppInput', 'AppSelect', 'AppDialog'],
} satisfies Record<typeof shadowTokenKeys[number], string[]>

export type ThemePayloadV2 = {
  schemaVersion: 2
  tokens: {
    color: Record<typeof colorTokenKeys[number], string>
    spacing: Record<typeof spacingTokenKeys[number], number>
    radius: Record<typeof radiusTokenKeys[number], number>
    shadow: Record<typeof shadowTokenKeys[number], 'none' | 'light' | 'medium'>
  }
  components: { AppButton: { height: 32 | 36 | 40; horizontalPadding: number; iconGap: number } }
}

export type ThemeSectionId = 'colors' | 'spacing' | 'shape' | 'componentDefaults'

type ThemeSchemaField = {
  path: string
  label: string
  type: 'color' | 'number' | 'select'
  constraints: string
  impacts: string[]
}

export type ThemeSchema = Record<ThemeSectionId, { label: string; fields: ThemeSchemaField[] }>

export const themeDefaults: ThemePayloadV2 = {
  schemaVersion: 2,
  tokens: {
    color: {
      brandPrimary: '#409EFF', success: '#67C23A', warning: '#E6A23C', danger: '#F56C6C', info: '#909399',
      textPrimary: '#303133', textRegular: '#606266', textSecondary: '#909399', backgroundPage: '#F5F7FA',
      backgroundSurface: '#FFFFFF', borderDefault: '#DCDFE6',
    },
    spacing: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 },
    radius: { sm: 4, md: 8, lg: 12 },
    shadow: { card: 'light', raised: 'medium' },
  },
  components: { AppButton: { height: 32, horizontalPadding: 16, iconGap: 8 } },
}

export const themeSchema: ThemeSchema = {
  colors: {
    label: '颜色',
    fields: colorTokenKeys.map((key) => ({ path: `tokens.color.${key}`, label: key, type: 'color', constraints: '#RRGGBB', impacts: colorTokenImpacts[key] })),
  },
  spacing: {
    label: '间距',
    fields: spacingTokenKeys.map((key) => ({ path: `tokens.spacing.${key}`, label: key, type: 'number', constraints: '非负整数', impacts: spacingTokenImpacts[key] })),
  },
  shape: {
    label: '形状与阴影',
    fields: [
      ...radiusTokenKeys.map((key) => ({ path: `tokens.radius.${key}`, label: `圆角 ${key}`, type: 'number' as const, constraints: '0–24 的整数；sm ≤ md ≤ lg', impacts: radiusTokenImpacts[key] })),
      ...shadowTokenKeys.map((key) => ({ path: `tokens.shadow.${key}`, label: `阴影 ${key}`, type: 'select' as const, constraints: 'none | light | medium', impacts: shadowTokenImpacts[key] })),
    ],
  },
  componentDefaults: {
    label: '组件默认值',
    fields: [
      { path: 'components.AppButton.height', label: 'AppButton 高度', type: 'select', constraints: '32 | 36 | 40', impacts: ['AppButton'] },
      { path: 'components.AppButton.horizontalPadding', label: 'AppButton 横向 Padding', type: 'number', constraints: '8–24 的整数', impacts: ['AppButton'] },
      { path: 'components.AppButton.iconGap', label: 'AppButton 图标间距', type: 'number', constraints: '0–16 的整数', impacts: ['AppButton'] },
    ],
  },
}

export function normalizeThemePayload(payload: unknown): ThemePayloadV2 {
  if (!isRecord(payload)) throw new TypeError('Theme payload 必须是对象。')
  if (payload.schemaVersion === 2) return cloneValue(payload) as ThemePayloadV2

  for (const key of Object.keys(payload)) {
    if (!educationLightAppButtonFields.includes(key as EducationLightAppButtonField)) {
      throw new TypeError(`不支持 legacy Theme 字段 ${key}。`)
    }
  }

  const legacy = payload
  const legacyRadius = hasOwn(legacy, 'radius') ? legacy.radius : themeDefaults.tokens.radius.md
  const radius = typeof legacyRadius === 'number'
    ? { sm: Math.min(themeDefaults.tokens.radius.sm, legacyRadius), md: legacyRadius, lg: Math.max(themeDefaults.tokens.radius.lg, legacyRadius) }
    : { sm: themeDefaults.tokens.radius.sm, md: legacyRadius, lg: themeDefaults.tokens.radius.lg }
  const normalized = cloneValue(themeDefaults) as ThemePayloadV2
  normalized.tokens.color.brandPrimary = valueOrDefault(legacy, 'colorPrimary', normalized.tokens.color.brandPrimary) as string
  normalized.tokens.radius = radius as ThemePayloadV2['tokens']['radius']
  normalized.components.AppButton.height = valueOrDefault(legacy, 'buttonHeight', normalized.components.AppButton.height) as 32 | 36 | 40
  normalized.components.AppButton.horizontalPadding = valueOrDefault(legacy, 'horizontalPadding', normalized.components.AppButton.horizontalPadding) as number
  normalized.components.AppButton.iconGap = valueOrDefault(legacy, 'iconGap', normalized.components.AppButton.iconGap) as number
  if (hasOwn(legacy, 'shadow')) normalized.tokens.shadow.card = legacy.shadow as ThemePayloadV2['tokens']['shadow']['card']
  return normalized
}

export function validateThemePayload(payload: unknown): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {}
  if (!isRecord(payload)) return { valid: false, errors: { payload: 'Theme payload 必须是对象。' } }

  checkExactFields(payload, ['schemaVersion', 'tokens', 'components'], '', errors)
  if (payload.schemaVersion !== 2) errors.schemaVersion = 'schemaVersion 必须为 2。'
  const tokens = checkedRecord(payload.tokens, 'tokens', errors)
  const components = checkedRecord(payload.components, 'components', errors)
  if (tokens) validateTokens(tokens, errors)
  if (components) validateComponents(components, errors)
  return { valid: Object.keys(errors).length === 0, errors }
}

function validateTokens(tokens: Record<string, unknown>, errors: Record<string, string>): void {
  checkExactFields(tokens, ['color', 'spacing', 'radius', 'shadow'], 'tokens', errors)
  const color = checkedRecord(tokens.color, 'tokens.color', errors)
  if (color) {
    checkExactFields(color, colorTokenKeys, 'tokens.color', errors)
    for (const key of colorTokenKeys) if (typeof color[key] !== 'string' || !/^#[0-9A-Fa-f]{6}$/.test(color[key] as string)) errors[`tokens.color.${key}`] = '颜色必须使用 #RRGGBB。'
  }
  const spacing = checkedRecord(tokens.spacing, 'tokens.spacing', errors)
  if (spacing) {
    checkExactFields(spacing, spacingTokenKeys, 'tokens.spacing', errors)
    for (const key of spacingTokenKeys) if (!isIntegerInRange(spacing[key], 0, Number.MAX_SAFE_INTEGER)) errors[`tokens.spacing.${key}`] = '间距必须为非负整数。'
  }
  const radius = checkedRecord(tokens.radius, 'tokens.radius', errors)
  if (radius) {
    checkExactFields(radius, radiusTokenKeys, 'tokens.radius', errors)
    for (const key of radiusTokenKeys) if (!isIntegerInRange(radius[key], 0, 24)) errors[`tokens.radius.${key}`] = '圆角必须为 0–24 的整数。'
    if (typeof radius.sm === 'number' && typeof radius.md === 'number' && typeof radius.lg === 'number' && !(radius.sm <= radius.md && radius.md <= radius.lg)) errors['tokens.radius'] = '圆角必须满足 sm ≤ md ≤ lg。'
  }
  const shadow = checkedRecord(tokens.shadow, 'tokens.shadow', errors)
  if (shadow) {
    checkExactFields(shadow, shadowTokenKeys, 'tokens.shadow', errors)
    for (const key of shadowTokenKeys) if (!isShadow(shadow[key])) errors[`tokens.shadow.${key}`] = '阴影仅支持 none、light 或 medium。'
  }
}

function validateComponents(components: Record<string, unknown>, errors: Record<string, string>): void {
  checkExactFields(components, ['AppButton'], 'components', errors)
  const appButton = checkedRecord(components.AppButton, 'components.AppButton', errors)
  if (!appButton) return
  checkExactFields(appButton, ['height', 'horizontalPadding', 'iconGap'], 'components.AppButton', errors)
  if (appButton.height !== 32 && appButton.height !== 36 && appButton.height !== 40) errors['components.AppButton.height'] = '按钮高度仅支持 32、36 或 40。'
  if (!isIntegerInRange(appButton.horizontalPadding, 8, 24)) errors['components.AppButton.horizontalPadding'] = '横向 Padding 需为 8–24 的整数。'
  if (!isIntegerInRange(appButton.iconGap, 0, 16)) errors['components.AppButton.iconGap'] = '图标间距需为 0–16 的整数。'
}

function checkedRecord(value: unknown, path: string, errors: Record<string, string>): Record<string, unknown> | undefined {
  if (isRecord(value)) return value
  errors[path] = '必须是对象。'
  return undefined
}

function checkExactFields(record: Record<string, unknown>, allowed: readonly string[], path: string, errors: Record<string, string>): void {
  for (const key of Object.keys(record)) if (!allowed.includes(key)) errors[path ? `${path}.${key}` : key] = '不支持该字段。'
  for (const key of allowed) if (!hasOwn(record, key)) errors[path ? `${path}.${key}` : key] = '缺少必填字段。'
}

function isIntegerInRange(value: unknown, minimum: number, maximum: number): boolean {
  return typeof value === 'number' && Number.isInteger(value) && value >= minimum && value <= maximum
}

function isShadow(value: unknown): value is 'none' | 'light' | 'medium' {
  return value === 'none' || value === 'light' || value === 'medium'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function hasOwn(record: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(record, key)
}

function valueOrDefault(record: Record<string, unknown>, key: string, fallback: unknown): unknown {
  return hasOwn(record, key) ? record[key] : fallback
}

function cloneValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(cloneValue)
  if (isRecord(value)) return Object.fromEntries(Object.entries(value).map(([key, nested]) => [key, cloneValue(nested)]))
  return value
}

export type EducationLightAppButtonPayload = {
  buttonHeight: 32 | 36 | 40
  colorPrimary: string
  horizontalPadding: number
  iconGap: number
  radius: number
  shadow: 'none' | 'light' | 'medium'
}

export const educationLightAppButtonDefaults: EducationLightAppButtonPayload = {
  buttonHeight: themeDefaults.components.AppButton.height,
  colorPrimary: themeDefaults.tokens.color.brandPrimary,
  horizontalPadding: themeDefaults.components.AppButton.horizontalPadding,
  iconGap: themeDefaults.components.AppButton.iconGap,
  radius: themeDefaults.tokens.radius.md,
  shadow: themeDefaults.tokens.shadow.card,
}

export const educationLightAppButtonFields = ['buttonHeight', 'colorPrimary', 'horizontalPadding', 'iconGap', 'radius', 'shadow'] as const
export type EducationLightAppButtonField = typeof educationLightAppButtonFields[number]

export function validateEducationLightAppButtonPayload(payload: unknown): { errors: Partial<Record<EducationLightAppButtonField | 'payload', string>>; valid: boolean } {
  if (!isRecord(payload)) return { errors: { payload: '必须提供完整的 AppButton 草稿配置。' }, valid: false }
  const errors: Partial<Record<EducationLightAppButtonField | 'payload', string>> = {}
  for (const key of Object.keys(payload)) if (!educationLightAppButtonFields.includes(key as EducationLightAppButtonField)) errors.payload = `不支持编辑字段 ${key}。`
  for (const field of educationLightAppButtonFields) {
    const error = validateEducationLightAppButtonField(field, payload[field])
    if (error) errors[field] = error
  }
  return { valid: Object.keys(errors).length === 0, errors }
}

export function validateEducationLightAppButtonField(field: EducationLightAppButtonField, value: unknown): string | undefined {
  const validation = validateThemePayload(normalizeThemePayload({ ...educationLightAppButtonDefaults, [field]: value }))
  if (validation.valid) return undefined
  const paths: Record<EducationLightAppButtonField, string[]> = {
    buttonHeight: ['components.AppButton.height'], colorPrimary: ['tokens.color.brandPrimary'],
    horizontalPadding: ['components.AppButton.horizontalPadding'], iconGap: ['components.AppButton.iconGap'],
    radius: ['tokens.radius.md', 'tokens.radius'], shadow: ['tokens.shadow.card', 'tokens.shadow.raised'],
  }
  return paths[field].map((path) => validation.errors[path]).find(Boolean) ?? '配置值无效。'
}
