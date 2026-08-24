import { describe, expect, it } from 'vitest'
import {
  COMPONENT_DEFINITIONS,
  type ComponentEditor,
  type ComponentField,
  type ComponentId,
} from '../../packages/contracts/src/components.js'
import { COMPONENT_FIXTURE_IDS, buildPreviewStyle } from '../../apps/web/src/preview/component-fixtures.js'

const editableDefinitions = COMPONENT_DEFINITIONS.filter(
  (definition): definition is typeof definition & { editor: ComponentEditor } => definition.editor !== null,
)

describe('component preview fixtures', () => {
  it('resolves a deterministic fixture for each editable component and the fixed feedback group', () => {
    expect(COMPONENT_FIXTURE_IDS).toEqual({
      AppAlert: 'FeedbackFixture',
      AppButton: 'AppButtonFixture',
      AppDialog: 'AppDialogFixture',
      AppEmpty: 'FeedbackFixture',
      AppForm: 'AppFormFixture',
      AppInput: 'AppInputFixture',
      AppSelect: 'AppSelectFixture',
      AppTable: 'AppTableFixture',
      AppTag: 'FeedbackFixture',
    })
  })

  it('converts schema-approved input overrides to scoped preview variables', () => {
    const definition = COMPONENT_DEFINITIONS.find((candidate) => candidate.id === 'AppInput')!

    expect(buildPreviewStyle(definition, {
      arbitraryCss: 'display: none',
      borderColor: '#123456',
      height: 40,
    })).toMatchObject({
      '--sd-input-border-color': '#123456',
      '--sd-input-height': '40px',
    })
  })

  it('omits out-of-range values instead of producing arbitrary preview styles', () => {
    const definition = COMPONENT_DEFINITIONS.find((candidate) => candidate.id === 'AppTable')!
    const style = buildPreviewStyle(definition, {
      headerBackground: '#123456',
      rowHeight: 80,
    })

    expect(style['--sd-table-header-background']).toBe('#123456')
    expect(style['--sd-table-row-height']).toBeUndefined()
  })

  it.each(editableDefinitions.map((definition) => ({ definition, name: definition.id })))('uses every shared schema default for an empty $name preview', ({ definition }) => {
    expect(buildPreviewStyle(definition, {})).toEqual(Object.fromEntries(
      definition.editor.schema.map((field) => [
        previewVariable(definition.id, field.key),
        previewValue(definition.id, field, field.defaultValue),
      ]),
    ))
  })

  it.each(editableDefinitions.flatMap((definition) => definition.editor.schema.map((omittedField, index) => ({
    definition,
    name: `${definition.id}.${omittedField.key}`,
    omittedField,
    overrideField: definition.editor.schema[(index + 1) % definition.editor.schema.length],
  }))))('keeps the shared default for omitted $name in a partial preview', ({
    definition,
    omittedField,
    overrideField,
  }) => {
    const style = buildPreviewStyle(definition, {
      [overrideField.key]: alternateValue(overrideField),
    })

    expect(style[previewVariable(definition.id, omittedField.key)]).toBe(
      previewValue(definition.id, omittedField, omittedField.defaultValue),
    )
  })

  it('uses runtime schema defaults and fields instead of compiled component metadata', () => {
    const runtimeDefinition = {
      ...COMPONENT_DEFINITIONS.find((definition) => definition.id === 'AppInput')!,
      editor: {
        fixtureId: 'RuntimeInputFixture',
        schema: [{ defaultValue: 47, key: 'height', label: '运行时高度', maximum: 48, minimum: 32, type: 'number' as const }],
        schemaId: 'runtime-input',
      },
    }

    expect(buildPreviewStyle(runtimeDefinition, {})).toEqual({ '--sd-input-height': '47px' })
  })
})

function alternateValue(field: ComponentField): number | string {
  if (field.type === 'number') return field.defaultValue === field.minimum ? field.maximum! : field.minimum!
  if (field.type === 'color') return '#123456'
  return field.options!.find((option) => option !== field.defaultValue)!
}

function previewVariable(componentId: ComponentId, field: string): `--sd-${string}` {
  return `--sd-${componentId.slice(3).replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()}-${field.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()}`
}

function previewValue(componentId: ComponentId, field: ComponentField, value: number | string): string {
  if (field.type === 'number') return field.key === 'maskOpacity' ? String(Number(value) / 100) : `${value}px`
  if (componentId === 'AppDialog' && field.key === 'width') return { large: '640px', medium: '480px', small: '360px' }[String(value)]!
  if (field.key === 'shadow' || field.key === 'focusShadow') {
    return { light: 'var(--el-box-shadow-light)', medium: 'var(--app-shadow-medium)', none: 'none' }[value]!
  }
  return String(value)
}
