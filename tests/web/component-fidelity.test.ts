import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createPinia, setActivePinia } from 'pinia'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { resolve } from 'node:path'
import { createServer, type ViteDevServer } from 'vite'
import vue from '@vitejs/plugin-vue'
import { cancelAssetReturn, discardAndLeave, requestAssetReturn, saveAndLeave } from '../../apps/web/src/editor-leave.js'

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
  it('renders one controlled Select dropdown surface for the open preview', async () => {
    const { default: AppSelect } = await server.ssrLoadModule('/apps/web/src/ui/AppSelect.vue')
    const html = await renderToString(createSSRApp(AppSelect, {
      modelValue: 'research',
      open: true,
      options: [
        { label: '教研组', value: 'research' },
        { label: '课程组', value: 'course' },
      ],
    }))

    expect(html.match(/role="listbox"/g)).toHaveLength(1)
    expect(html).toContain('app-select__trigger')
    expect(html).toContain('aria-selected="true"')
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
