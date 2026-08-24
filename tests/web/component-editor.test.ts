import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { COMPONENT_DEFINITIONS } from '../../packages/contracts/src/components.js'
import { useEditorStore } from '../../apps/web/src/stores/editor.js'

describe('schema-driven component editor store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      components: COMPONENT_DEFINITIONS,
    }), { status: 200 })))
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('updates only the selected AppTable override', async () => {
    const store = useEditorStore()
    store.setDraft(componentDraft())

    await store.loadComponentSchemas()
    store.selectComponent('AppTable')
    store.updateComponentOverride('AppTable', 'rowHeight', 48)

    expect(store.selectedComponentId).toBe('AppTable')
    expect(store.draft.payload.componentOverrides).toMatchObject({ AppTable: { rowHeight: 48 } })
    expect(store.draft.payload.componentOverrides).not.toHaveProperty('AppButton')
  })

  it('exposes the fetched schemas to the component inspector', async () => {
    const store = useEditorStore()

    await store.loadComponentSchemas()

    expect(store.schemas).toContainEqual(expect.objectContaining({ id: 'AppInput' }))
  })

  it('rejects a key that is absent from the fetched component schema', async () => {
    const store = useEditorStore()
    store.setDraft(componentDraft())

    await store.loadComponentSchemas()
    store.selectComponent('AppTable')
    store.updateComponentOverride('AppTable', 'arbitraryCss', 'display: none')

    expect(store.draft.payload.componentOverrides).toEqual({})
    expect(store.componentFieldError).toContain('不支持')
  })

  it('keeps fixed feedback entries read-only', async () => {
    const store = useEditorStore()
    store.setDraft(componentDraft())

    await store.loadComponentSchemas()
    store.selectComponent('AppAlert')
    store.updateComponentOverride('AppAlert', 'color', '#123456')

    expect(store.selectedComponentId).toBe('AppAlert')
    expect(store.draft.payload.componentOverrides).toEqual({})
  })
})

function componentDraft() {
  return {
    assetId: 'asset:@org/ui-vue',
    assetKey: '@org/ui-vue',
    basePayload: { componentOverrides: {} },
    baseVersion: '0.1.0',
    draftId: 'draft:component-preview',
    payload: { componentOverrides: {} },
    revision: 1,
    updatedAt: '2026-08-24 00:00:00',
  }
}
