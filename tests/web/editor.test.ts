import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useEditorStore } from '../../apps/web/src/stores/editor.js'

describe('theme editor store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('updates the local preview before a debounced save runs', () => {
    const editor = useEditorStore()
    editor.setDraft({
      assetId: 'asset:education-light',
      assetKey: 'education-light',
      baseVersion: '0.1.0',
      draftId: 'draft:preview',
      payload: { buttonHeight: 32, colorPrimary: '#409EFF', radius: 8 },
      revision: 1,
      updatedAt: '2026-08-21 00:00:00',
    })

    editor.updateField('buttonHeight', 36)

    expect(editor.payload.buttonHeight).toBe(36)
    expect(editor.hasUnsavedChanges).toBe(true)
  })
})
