import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useEditorStore } from '../../apps/web/src/stores/editor.js'

describe('theme editor store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('updates the local preview before a debounced save runs', () => {
    const editor = useEditorStore()
    editor.setDraft({
      assetId: 'asset:education-light',
      assetKey: 'education-light',
      baseVersion: '0.1.0',
      basePayload: { buttonHeight: 32, colorPrimary: '#409EFF', radius: 8 },
      draftId: 'draft:preview',
      payload: { buttonHeight: 32, colorPrimary: '#409EFF', radius: 8 },
      revision: 1,
      updatedAt: '2026-08-21 00:00:00',
    })

    editor.updateThemePath('components.AppButton.height', 36)

    expect(editor.payload.components.AppButton.height).toBe(36)
    expect(editor.hasUnsavedChanges).toBe(true)
  })

  it('rejects an invalid local field value before it schedules a save', () => {
    const editor = useEditorStore()
    editor.setDraft({
      assetId: 'asset:education-light',
      assetKey: 'education-light',
      baseVersion: '0.1.0',
      basePayload: { buttonHeight: 32, colorPrimary: '#409EFF', radius: 8 },
      draftId: 'draft:preview',
      payload: { buttonHeight: 32, colorPrimary: '#409EFF', radius: 8 },
      revision: 1,
      updatedAt: '2026-08-21 00:00:00',
    })

    editor.updateThemePath('components.AppButton.horizontalPadding', 25)

    expect(editor.payload.components.AppButton.horizontalPadding).toBe(16)
    expect(editor.fieldErrors['components.AppButton.horizontalPadding']).toBeTruthy()
    expect(editor.saveTimer).toBeUndefined()
  })

  it('quarantines the prior draft after a failed navigation so it cannot save it', async () => {
    vi.useFakeTimers()
    const fetchSpy = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      code: 'DRAFT_NOT_FOUND',
      message: 'Draft not found.',
    }), { status: 404 }))
    vi.stubGlobal('fetch', fetchSpy)
    const editor = useEditorStore()
    editor.setDraft({
      assetId: 'asset:education-light',
      assetKey: 'education-light',
      baseVersion: '0.1.0',
      basePayload: { buttonHeight: 32, colorPrimary: '#409EFF', radius: 8 },
      draftId: 'draft:previous',
      payload: { buttonHeight: 32, colorPrimary: '#409EFF', radius: 8 },
      revision: 1,
      updatedAt: '2026-08-21 00:00:00',
    })

    await editor.loadDraft('draft:missing')
    editor.updateThemePath('components.AppButton.height', 36)
    await vi.advanceTimersByTimeAsync(500)

    expect(editor.draftId).toBe('')
    expect(editor.isEditable).toBe(false)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(fetchSpy.mock.calls[0][0]).toBe('/api/v1/drafts/draft%3Amissing')
  })

  it('keeps draft changes relative to the published base after a save snapshot changes', () => {
    const editor = useEditorStore()
    editor.setDraft({
      assetId: 'asset:education-light',
      assetKey: 'education-light',
      baseVersion: '0.1.0',
      basePayload: { buttonHeight: 32, colorPrimary: '#409EFF', radius: 8 },
      draftId: 'draft:preview',
      payload: { buttonHeight: 36, colorPrimary: '#409EFF', radius: 8 },
      revision: 2,
      updatedAt: '2026-08-21 00:00:00',
    })

    expect(editor.draftChangeCount).toBe(1)
    expect(editor.hasUnsavedChanges).toBe(false)
  })
})
