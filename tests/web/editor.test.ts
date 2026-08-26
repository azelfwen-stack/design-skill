import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { COMPONENT_DEFINITIONS } from '../../packages/contracts/src/components.js'
import { validateDraft } from '../../apps/web/src/services/api.js'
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

  it('loads a Theme package draft as one workspace with editable Theme and component overrides', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      baseVersion: '0.1.0',
      baseTheme: { buttonHeight: 32, colorPrimary: '#409EFF', radius: 8 },
      dependencies: {
        baseComponent: { assetKey: '@org/ui-vue', version: '0.1.0' },
        iconMap: { assetKey: 'education-icons', version: '0.1.0' },
        pagePattern: { assetKey: 'ListPage', version: '0.1.0' },
      },
      draftId: 'theme-package-draft:copy',
      isBase: false,
      payload: {
        baseComponent: { assetKey: '@org/ui-vue', version: '0.1.0' },
        baseComponentOverrides: { AppButton: { height: 36 } },
        iconMap: { assetKey: 'education-icons', version: '0.1.0' },
        pagePattern: { assetKey: 'ListPage', version: '0.1.0' },
        theme: { buttonHeight: 36, colorPrimary: '#409EFF', radius: 8 },
      },
      revision: 1,
      sourceThemeKey: 'education-admin-base',
      sourceThemeVersion: '0.1.0',
      themeKey: 'teaching-ops',
      themeName: '教研运营主题',
      updatedAt: '2026-08-25 10:00:00',
    })))
    vi.stubGlobal('fetch', fetchSpy)
    const editor = useEditorStore()

    await editor.loadDraft('theme-package-draft:copy')

    expect(fetchSpy.mock.calls[0][0]).toBe('/api/v1/theme-package-drafts/theme-package-draft%3Acopy')
    expect((editor as unknown as { isThemePackageDraft: boolean }).isThemePackageDraft).toBe(true)
    expect((editor as unknown as { themeName: string }).themeName).toBe('教研运营主题')
    expect(editor.payload.components.AppButton.height).toBe(36)
    expect(editor.componentOverrides.AppButton).toEqual({ height: 36 })
    expect(editor.draftChangeCount).toBe(1)
    expect(editor.hasUnsavedChanges).toBe(false)
    expect((editor as unknown as { dependencies: { iconMap: unknown; pagePattern: unknown } }).dependencies).toMatchObject({
      iconMap: { assetKey: 'education-icons', version: '0.1.0' },
      pagePattern: { assetKey: 'ListPage', version: '0.1.0' },
    })
  })

  it('debounces a component override into the complete Theme package payload without changing locked dependencies', async () => {
    vi.useFakeTimers()
    const packageDraft = {
      baseVersion: '0.1.0',
      baseTheme: { buttonHeight: 32, colorPrimary: '#409EFF', radius: 8 },
      dependencies: {
        baseComponent: { assetKey: '@org/ui-vue', version: '0.1.0' },
        iconMap: { assetKey: 'education-icons', version: '0.1.0' },
        pagePattern: { assetKey: 'ListPage', version: '0.1.0' },
      },
      draftId: 'theme-package-draft:save',
      isBase: false,
      payload: {
        baseComponent: { assetKey: '@org/ui-vue', version: '0.1.0' },
        baseComponentOverrides: {},
        iconMap: { assetKey: 'education-icons', version: '0.1.0' },
        pagePattern: { assetKey: 'ListPage', version: '0.1.0' },
        theme: { buttonHeight: 32, colorPrimary: '#409EFF', radius: 8 },
      },
      revision: 1,
      sourceThemeKey: 'education-admin-base',
      sourceThemeVersion: '0.1.0',
      themeKey: 'teaching-ops',
      themeName: '教研运营主题',
      themePackageId: 'theme-package:teaching-ops',
      updatedAt: '2026-08-25 10:00:00',
    }
    const fetchSpy = vi.fn(async (path: string, options?: RequestInit) => {
      if (path === '/api/v1/theme-schema') {
        return new Response(JSON.stringify({ schemaVersion: 2, sections: [] }))
      }
      if (options?.method === 'PATCH') {
        const body = JSON.parse(String(options.body)) as { payload: typeof packageDraft.payload; revision: number }
        return new Response(JSON.stringify({ ...packageDraft, payload: body.payload, revision: 2 }))
      }
      return new Response(JSON.stringify(packageDraft))
    })
    vi.stubGlobal('fetch', fetchSpy)
    const editor = useEditorStore()
    await editor.loadDraft(packageDraft.draftId)
    editor.componentSchemas = [...COMPONENT_DEFINITIONS]
    editor.selectedComponentId = 'AppButton'

    editor.updateComponentOverride('AppButton', 'height', 40)
    await vi.advanceTimersByTimeAsync(500)

    const saveCall = fetchSpy.mock.calls.find((call) => call[0] === '/api/v1/theme-package-drafts/theme-package-draft%3Asave'
      && call[1]?.method === 'PATCH')
    expect(saveCall).toBeDefined()
    const saved = JSON.parse(String(saveCall?.[1]?.body)) as { payload: typeof packageDraft.payload }
    expect(saved.payload).toMatchObject({
      baseComponent: { assetKey: '@org/ui-vue', version: '0.1.0' },
      baseComponentOverrides: { AppButton: { height: 40 } },
      iconMap: { assetKey: 'education-icons', version: '0.1.0' },
      pagePattern: { assetKey: 'ListPage', version: '0.1.0' },
    })
    expect(editor.hasUnsavedChanges).toBe(false)
  })

  it('does not declare a JSON content type for the empty draft validation request', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(new Response(JSON.stringify({ valid: true })))
    vi.stubGlobal('fetch', fetchSpy)

    await validateDraft('theme-package-draft:publish')

    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/v1/drafts/theme-package-draft%3Apublish/validate',
      expect.objectContaining({
        headers: { 'x-actor-id': 'demo-admin' },
        method: 'POST',
      }),
    )
  })
})
