import { describe, expect, it } from 'vitest'
import { COMPONENT_FIXTURE_IDS, buildPreviewStyle } from '../../apps/web/src/preview/component-fixtures.js'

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
    expect(buildPreviewStyle('AppInput', {
      arbitraryCss: 'display: none',
      borderColor: '#123456',
      height: 40,
    })).toEqual({
      '--sd-input-border-color': '#123456',
      '--sd-input-height': '40px',
    })
  })

  it('omits out-of-range values instead of producing arbitrary preview styles', () => {
    expect(buildPreviewStyle('AppTable', {
      headerBackground: '#123456',
      rowHeight: 80,
    })).toEqual({ '--sd-table-header-background': '#123456' })
  })
})
