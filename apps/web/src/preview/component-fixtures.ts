import {
  getComponentSchema,
  validateComponentPackagePayload,
  type ComponentField,
  type ComponentId,
  type EditableComponentId,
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

export function buildPreviewStyle(componentId: ComponentId, overrides: ComponentPreviewOverrides): PreviewStyle {
  const definition = getComponentSchema(componentId)
  if (!definition?.editor) return {}

  const style: PreviewStyle = {}
  for (const field of definition.editor.schema) {
    const configuredValue = overrides[field.key]
    const value = configuredValue === undefined ? field.defaultValue : configuredValue
    if (!isSchemaApprovedOverride(componentId as EditableComponentId, field, value)) continue
    style[previewVariable(componentId, field.key)] = previewValue(componentId, field, value)
  }
  return style
}

function isSchemaApprovedOverride(
  componentId: EditableComponentId,
  field: ComponentField,
  value: unknown,
): boolean {
  if (value === undefined) return false
  return validateComponentPackagePayload({
    componentOverrides: { [componentId]: { [field.key]: value } },
  }).length === 0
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
