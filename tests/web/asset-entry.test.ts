import { describe, expect, it } from 'vitest'
import { assetEntryActions } from '../../apps/web/src/asset-entry.js'

describe('asset list entry actions', () => {
  it('offers resume before new draft for an editable asset with an unfinished draft', () => {
    const actions = assetEntryActions({
      id: 'asset:@org/ui-vue',
      key: '@org/ui-vue',
      latestDraftId: 'draft:component-work',
      latestPublishedVersion: '0.1.0',
      type: 'base_component',
    })

    expect(actions).toEqual([
      { kind: 'resume', label: '继续编辑' },
      { kind: 'new', label: '新建草稿' },
    ])
  })

  it('does not offer draft actions for a read-only asset', () => {
    expect(assetEntryActions({
      id: 'asset:education-icons',
      key: 'education-icons',
      latestDraftId: null,
      latestPublishedVersion: '0.1.0',
      type: 'icon_map',
    })).toEqual([])
  })
})
