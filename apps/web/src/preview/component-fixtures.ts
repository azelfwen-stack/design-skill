import {
  type ComponentDefinition,
  type ComponentField,
  type ComponentId,
} from '../../../../packages/contracts/src/components.js'

export const COMPONENT_FIXTURE_IDS: Record<ComponentId, string> = {
  AppAlert: 'FeedbackFixture',
  AppButton: 'AppButtonFixture',
  AppDialog: 'AppDialogFixture',
  AppEmpty: 'FeedbackFixture',
  AppForm: 'AppFormFixture',
  AppInput: 'AppInputFixture',
  AppSelect: 'AppSelectFixture',
  AppTable: 'AppTableFixture',
  AppTag: 'FeedbackFixture',
}

export type ComponentPreviewOverrides = Record<string, unknown>
export type PreviewStyle = Record<`--sd-${string}`, string>

export function buildPreviewStyle(definition: ComponentDefinition, overrides: ComponentPreviewOverrides): PreviewStyle {
  if (!definition?.editor) return {}

  const style: PreviewStyle = {}
  for (const field of definition.editor.schema) {
    const configuredValue = overrides[field.key]
    const value = configuredValue === undefined ? field.defaultValue : configuredValue
    if (!isSchemaApprovedOverride(field, value)) continue
    style[previewVariable(definition.id, field.key)] = previewValue(definition.id, field, value)
  }
  return style
}

function isSchemaApprovedOverride(
  field: ComponentField,
  value: unknown,
): boolean {
  if (field.type === 'number') {
    return typeof value === 'number'
      && Number.isInteger(value)
      && value >= field.minimum!
      && value <= field.maximum!
  }
  if (field.type === 'color') return typeof value === 'string' && /^#[0-9A-Fa-f]{6}$/.test(value)
  return typeof value === 'string' && field.options?.includes(value) === true
}

function previewVariable(componentId: ComponentId, field: string): `--sd-${string}` {
  return `--sd-${toKebab(componentId.slice(3))}-${toKebab(field)}`
}

function previewValue(componentId: ComponentId, field: ComponentField, value: unknown): string {
  if (field.type === 'number') {
    return field.key === 'maskOpacity' ? String(Number(value) / 100) : `${value}px`
  }
  if (componentId === 'AppDialog' && field.key === 'width') {
    return { large: '640px', medium: '480px', small: '360px' }[String(value)]!
  }
  if (field.key === 'shadow' || field.key === 'focusShadow') {
    return {
      light: 'var(--el-box-shadow-light)',
      medium: 'var(--app-shadow-medium)',
      none: 'none',
    }[String(value)]!
  }
  return String(value)
}

function toKebab(value: string): string {
  return value.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()
}
