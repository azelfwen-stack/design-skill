export type EditableComponentId =
  | 'AppButton'
  | 'AppInput'
  | 'AppSelect'
  | 'AppForm'
  | 'AppTable'
  | 'AppDialog'

export type FixedComponentId = 'AppTag' | 'AppAlert' | 'AppEmpty'

export type ComponentId = EditableComponentId | FixedComponentId

export type ComponentField = {
  defaultValue: number | string
  key: string
  label: string
  maximum?: number
  minimum?: number
  options?: readonly string[]
  type: 'color' | 'enum' | 'number' | 'tokenRef'
}

export type ComponentEditor = {
  fixtureId: string
  schema: readonly ComponentField[]
  schemaId: string
}

export type ComponentDefinition = {
  aiRules: string[]
  category: 'action' | 'data-display' | 'feedback' | 'form'
  editor: ComponentEditor | null
  id: ComponentId
  label: string
}

const numberField = (
  key: string,
  label: string,
  defaultValue: number,
  minimum: number,
  maximum: number,
): ComponentField => ({ defaultValue, key, label, maximum, minimum, type: 'number' })

const colorField = (key: string, label: string, defaultValue: string): ComponentField => ({
  defaultValue,
  key,
  label,
  type: 'color',
})

const enumField = (
  key: string,
  label: string,
  defaultValue: string,
  options: readonly string[],
): ComponentField => ({ defaultValue, key, label, options, type: 'enum' })

const editor = (schemaId: string, fixtureId: string, schema: readonly ComponentField[]): ComponentEditor => ({
  fixtureId,
  schema,
  schemaId,
})

export const COMPONENT_DEFINITIONS: readonly ComponentDefinition[] = [
  {
    aiRules: ['页面不得直接使用 ElButton'],
    category: 'action',
    editor: editor('app-button', 'AppButtonFixture', [
      numberField('height', '高度', 32, 32, 48),
      numberField('horizontalPadding', '水平 Padding', 16, 8, 24),
      numberField('radius', '圆角', 8, 0, 24),
      colorField('primaryColor', '主色', '#409EFF'),
      colorField('dangerColor', '危险色', '#F56C6C'),
      colorField('disabledColor', '禁用色', '#A0CFFF'),
      enumField('shadow', '阴影', 'light', ['none', 'light', 'medium']),
      numberField('iconGap', 'Icon 间距', 8, 0, 16),
    ]),
    id: 'AppButton',
    label: '按钮',
  },
  {
    aiRules: [],
    category: 'form',
    editor: editor('app-input', 'AppInputFixture', [
      numberField('height', '高度', 32, 32, 48),
      numberField('horizontalPadding', '内边距', 12, 8, 24),
      numberField('radius', '圆角', 8, 0, 24),
      colorField('borderColor', '边框色', '#DCDFE6'),
      colorField('focusBorderColor', '聚焦边框色', '#409EFF'),
      enumField('focusShadow', '聚焦阴影', 'light', ['none', 'light', 'medium']),
      colorField('placeholderColor', '占位文字色', '#A8ABB2'),
    ]),
    id: 'AppInput',
    label: '输入框',
  },
  {
    aiRules: [],
    category: 'form',
    editor: editor('app-select', 'AppSelectFixture', [
      numberField('height', '触发器高度', 32, 32, 48),
      numberField('horizontalPadding', '触发器内边距', 12, 8, 24),
      numberField('radius', '触发器圆角', 8, 0, 24),
      colorField('borderColor', '触发器边框色', '#DCDFE6'),
      colorField('focusBorderColor', '聚焦边框色', '#409EFF'),
      numberField('dropdownRadius', '下拉面板圆角', 8, 0, 24),
      colorField('selectedBackground', '选中底色', '#ECF5FF'),
      numberField('optionHeight', '选项高度', 32, 24, 48),
    ]),
    id: 'AppSelect',
    label: '选择器',
  },
  {
    aiRules: [],
    category: 'form',
    editor: editor('app-form', 'AppFormFixture', [
      numberField('labelWidth', '标签宽度', 96, 64, 160),
      colorField('labelColor', '标签色', '#303133'),
      numberField('fieldGap', '字段纵向间距', 20, 8, 32),
      colorField('requiredColor', '必填星号色', '#F56C6C'),
      colorField('validationColor', '校验文案色', '#F56C6C'),
    ]),
    id: 'AppForm',
    label: '表单',
  },
  {
    aiRules: [],
    category: 'data-display',
    editor: editor('app-table', 'AppTableFixture', [
      numberField('headerHeight', '表头高度', 44, 32, 64),
      colorField('headerBackground', '表头背景', '#F5F7FA'),
      colorField('headerTextColor', '表头文字色', '#303133'),
      numberField('rowHeight', '行高', 44, 32, 64),
      colorField('borderColor', '边框色', '#EBEEF5'),
      colorField('stripeBackground', '斑马纹', '#FAFAFA'),
      colorField('hoverBackground', '悬停底色', '#F5F7FA'),
      numberField('emptySpacing', '空状态间距', 32, 16, 64),
    ]),
    id: 'AppTable',
    label: '表格',
  },
  {
    aiRules: [],
    category: 'feedback',
    editor: editor('app-dialog', 'AppDialogFixture', [
      enumField('width', '宽度预设', 'medium', ['small', 'medium', 'large']),
      numberField('radius', '圆角', 12, 0, 24),
      numberField('headerPadding', '标题内边距', 20, 12, 32),
      numberField('contentPadding', '内容内边距', 20, 12, 40),
      numberField('footerPadding', '底部内边距', 20, 12, 32),
      numberField('maskOpacity', '遮罩不透明度', 50, 20, 80),
      numberField('footerButtonGap', '底部按钮间距', 12, 4, 24),
    ]),
    id: 'AppDialog',
    label: '对话框',
  },
  { aiRules: [], category: 'feedback', editor: null, id: 'AppTag', label: '标签' },
  { aiRules: [], category: 'feedback', editor: null, id: 'AppAlert', label: '提示' },
  { aiRules: [], category: 'feedback', editor: null, id: 'AppEmpty', label: '空状态' },
]

export function getComponentSchema(id: unknown): ComponentDefinition | undefined {
  return typeof id === 'string' ? COMPONENT_DEFINITIONS.find((definition) => definition.id === id) : undefined
}

export function validateComponentPackagePayload(payload: unknown): string[] {
  if (!isRecord(payload)) return ['Component package payload must be an object.']
  if (Object.keys(payload).length !== 1 || !('componentOverrides' in payload)) {
    return ['Only componentOverrides may be changed in a component package draft.']
  }
  const overrides = payload.componentOverrides
  if (!isRecord(overrides)) return ['componentOverrides must be an object.']

  const errors: string[] = []
  for (const [componentId, values] of Object.entries(overrides)) {
    const definition = getComponentSchema(componentId)
    if (!definition?.editor) {
      errors.push(`${componentId} is not an editable component.`)
      continue
    }
    if (!isRecord(values)) {
      errors.push(`${componentId} overrides must be an object.`)
      continue
    }
    for (const [key, value] of Object.entries(values)) {
      const field = definition.editor.schema.find((candidate) => candidate.key === key)
      if (!field || !isValidFieldValue(field, value)) errors.push(`${componentId}.${key} is invalid.`)
    }
  }
  return errors
}

function isValidFieldValue(field: ComponentField, value: unknown): boolean {
  if (field.type === 'number') {
    return typeof value === 'number'
      && Number.isInteger(value)
      && value >= field.minimum!
      && value <= field.maximum!
  }
  if (field.type === 'color') return typeof value === 'string' && /^#[0-9A-Fa-f]{6}$/.test(value)
  return typeof value === 'string' && field.options?.includes(value) === true
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}
