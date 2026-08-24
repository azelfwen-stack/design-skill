import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { ID_INJECTION_KEY } from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { createServer, type ViteDevServer } from 'vite'
import vue from '@vitejs/plugin-vue'
import { cancelAssetReturn, discardAndLeave, requestAssetReturn, saveAndLeave } from '../../apps/web/src/editor-leave.js'
import { COMPONENT_DEFINITIONS } from '../../packages/contracts/src/components.js'

let server: ViteDevServer

beforeAll(async () => {
  server = await createServer({
    appType: 'custom',
    configFile: false,
    plugins: [vue()],
    root: resolve('.'),
    server: { fs: { strict: false }, middlewareMode: true },
  })
})

afterAll(async () => {
  await server?.close()
})

beforeEach(() => {
  setActivePinia(createPinia())
  vi.stubGlobal('window', { location: { hash: '#/editor/theme/draft%3Acomponent-preview' } })
})

describe('component fidelity', () => {
  it('delegates Select rendering to Element Plus without a bespoke dropdown', async () => {
    const source = await readFile(resolve('apps/web/src/ui/AppSelect.vue'), 'utf8')

    expect(source).toContain("import { ElOption, ElSelect } from 'element-plus'")
    expect(source).toContain('<ElSelect')
    expect(source).toContain('<ElOption')
    expect(source).toContain(':teleported="false"')
    expect(source).toContain('popper-class="app-select__popper"')
    expect(source).toContain('--sd-select-height')
    expect(source).toContain('--sd-select-selected-background')
    expect(source).not.toContain('app-select__trigger')
    expect(source).not.toContain('app-select__dropdown')
    expect(source).not.toContain('role="listbox"')
  })

  it('renders a distinct fixed preview for each feedback component', async () => {
    const { default: ComponentPreviewFixture } = await server.ssrLoadModule('/apps/web/src/preview/ComponentPreviewFixture.vue')
    const renderPreview = async (id: 'AppTag' | 'AppAlert' | 'AppEmpty') => {
      const app = createSSRApp(ComponentPreviewFixture, {
        definition: COMPONENT_DEFINITIONS.find((definition) => definition.id === id)!,
        overrides: {},
      })
      app.provide(ID_INJECTION_KEY, { current: 0, prefix: 1024 })
      return renderToString(app)
    }

    const [tag, alert, empty] = await Promise.all([
      renderPreview('AppTag'),
      renderPreview('AppAlert'),
      renderPreview('AppEmpty'),
    ])

    expect(tag).toContain('已发布')
    expect(tag).not.toContain('配置已保存')
    expect(tag).not.toContain('暂无待发布的组件包')
    expect(alert).toContain('配置已保存')
    expect(alert).not.toContain('已发布')
    expect(alert).not.toContain('暂无待发布的组件包')
    expect(empty).toContain('暂无待发布的组件包')
    expect(empty).not.toContain('已发布')
    expect(empty).not.toContain('配置已保存')
  })

  it('marks the return control before the editor heading on the topbar left', async () => {
    const source = await readFile(resolve('apps/web/src/pages/ThemeEditorPage.vue'), 'utf8')
    const returnMarker = source.indexOf('data-return-placement="topbar-left"')

    expect(returnMarker).toBeGreaterThan(-1)
    expect(returnMarker).toBeLessThan(source.indexOf('theme-editor__breadcrumb'))
    expect(returnMarker).toBeLessThan(source.indexOf('theme-editor__top-actions'))
  })

  it('renders the Dialog fixture as an in-place preview rather than a modal overlay', async () => {
    const { default: AppDialog } = await server.ssrLoadModule('/apps/web/src/ui/AppDialog.vue')
    const html = await renderToString(createSSRApp({
      render: () => h(AppDialog, {
        loading: true,
        preview: true,
        title: '发布组件包',
        visible: true,
      }, {
        default: () => '当前配置将生成新的组件包版本。',
      }),
    }))

    expect(html).toContain('app-dialog--preview')
    expect(html).not.toContain('el-overlay')
    expect(html).not.toContain('aria-modal="true"')
    expect(html).toContain('确认发布')
  }, 15_000)

  it('uses the three leave choices without saving discarded work or navigating after a failed save', async () => {
    let hasUnsavedChanges = true
    let confirmOpen = false
    const navigate = vi.fn()
    const saveNow = vi.fn(async () => undefined)
    const discardChanges = vi.fn()

    requestAssetReturn({
      hasUnsavedChanges: () => hasUnsavedChanges,
      navigate,
      openConfirm: () => { confirmOpen = true },
    })
    expect(confirmOpen).toBe(true)
    expect(navigate).not.toHaveBeenCalled()

    await expect(saveAndLeave({ hasUnsavedChanges: () => hasUnsavedChanges, navigate, saveNow })).resolves.toBe(false)
    expect(navigate).not.toHaveBeenCalled()

    discardAndLeave({ discardChanges, navigate })
    expect(discardChanges).toHaveBeenCalledTimes(1)
    expect(saveNow).toHaveBeenCalledTimes(1)
    expect(navigate).toHaveBeenCalledTimes(1)

    hasUnsavedChanges = false
    await expect(saveAndLeave({ hasUnsavedChanges: () => hasUnsavedChanges, navigate, saveNow })).resolves.toBe(true)
    expect(navigate).toHaveBeenCalledTimes(2)

    cancelAssetReturn(() => { confirmOpen = false })
    expect(confirmOpen).toBe(false)
    expect(navigate).toHaveBeenCalledTimes(2)
  })
})
