import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { ID_INJECTION_KEY, ZINDEX_INJECTION_KEY } from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { createServer, type ViteDevServer } from 'vite'
import vue from '@vitejs/plugin-vue'
import { cancelAssetReturn, discardAndLeave, requestAssetReturn, saveAndLeave } from '../../apps/web/src/editor-leave.js'
import { COMPONENT_DEFINITIONS } from '../../packages/contracts/src/components.js'
import type { ComponentDefinition, ComponentEditor, ComponentField, EditableComponentId } from '../../packages/contracts/src/components.js'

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
  it.each(editableComponentDefinitions)('renders every $id schema override and the wrapper consumes each scoped variable', async (definition) => {
    const html = await renderPreview(definition, Object.fromEntries(
      definition.editor.schema.map((field) => [field.key, alternateValue(field)]),
    ))
    const wrapperSource = await readFile(resolve(wrapperFor(definition.id)), 'utf8')

    for (const field of definition.editor.schema) {
      const variable = previewVariable(definition.id, field.key)
      expect(html).toContain(`${variable}:`)
      expect(wrapperSource).toContain(`var(${variable},`)
    }
  })

  it('renders every non-default Button override and resolves disabled colors without a custom-property cycle', async () => {
    const definition = editableComponentDefinitions.find((candidate) => candidate.id === 'AppButton')!
    const html = await renderPreview(definition, Object.fromEntries(
      definition.editor.schema.map((field) => [field.key, alternateValue(field)]),
    ))
    const source = await readFile(resolve('apps/web/src/ui/AppButton.vue'), 'utf8')

    expect(html).toContain('--sd-button-disabled-color:#123456')
    expect(html).toContain('is-disabled')
    expect(source).toContain('--el-button-disabled-bg-color: var(--sd-button-disabled-color, var(--theme-color-info, var(--el-color-primary-light-5)))')
    expect(source).toContain('--el-button-disabled-border-color: var(--sd-button-disabled-color, var(--theme-color-info, var(--el-color-primary-light-5)))')
  })

  it('attaches Button preview variables to the actual Element Plus button root', async () => {
    const source = await readFile(resolve('apps/web/src/ui/AppButton.vue'), 'utf8')

    expect(source).toContain('<ElButton class="app-button"')
    expect(source).toContain('.app-button.el-button')
    expect(source).toContain('.app-button.el-button--primary')
  })

  it('maps the legacy Button theme input to Theme variables without defeating component overrides', async () => {
    const { default: AppButton } = await server.ssrLoadModule('/apps/web/src/ui/AppButton.vue')
    const html = await renderToString(createSSRApp({
      render: () => h(AppButton, {
        theme: { buttonHeight: 40, colorPrimary: '#1677FF', horizontalPadding: 20, iconGap: 12, radius: 10, shadow: 'medium' },
        type: 'primary',
      }, { default: () => '确认' }),
    }))

    expect(html).toContain('--theme-color-brand-primary:#1677FF')
    expect(html).toContain('--theme-component-app-button-height:40px')
    expect(html).toContain('--theme-radius-md:10px')
    expect(html).not.toMatch(/(?:^|;)height:40px(?:;|\")/)
    expect(html).not.toMatch(/(?:^|;)border-radius:10px(?:;|\")/)
  })

  it('places component overrides ahead of global Theme token fallbacks in every Theme wrapper', async () => {
    const expectations = [
      ['AppButton', '--sd-button-primary-color', '--theme-color-brand-primary'],
      ['AppInput', '--sd-input-border-color', '--theme-color-border-default'],
      ['AppSelect', '--sd-select-border-color', '--theme-color-border-default'],
      ['AppTable', '--sd-table-border-color', '--theme-color-border-default'],
      ['AppDialog', '--sd-dialog-radius', '--theme-radius-md'],
    ] as const

    for (const [wrapper, override, theme] of expectations) {
      const source = await readFile(resolve(`apps/web/src/ui/${wrapper}.vue`), 'utf8')
      expect(source).toContain(`var(${override}, var(${theme},`)
    }
  })

  it('gives the non-preview Element Dialog the same direct Theme surface fallback', async () => {
    const source = await readFile(resolve('apps/web/src/ui/AppDialog.vue'), 'utf8')

    expect(source).toContain(':deep(.app-dialog) { background: var(--sd-dialog-background, var(--theme-color-background-surface, var(--app-surface)))')
    expect(source).toContain('border: 1px solid var(--sd-dialog-border-color, var(--theme-color-border-default, var(--el-border-color)))')
  })

  it('renders a striped Table row separately from the hovered row', async () => {
    const definition = editableComponentDefinitions.find((candidate) => candidate.id === 'AppTable')!
    const html = await renderPreview(definition, { hoverBackground: '#123456', stripeBackground: '#654321' })
    const source = await readFile(resolve('apps/web/src/ui/AppTable.vue'), 'utf8')

    const firstTableRows = html.match(/<tbody[^>]*>[\s\S]*?<\/tbody>/g)?.[0].match(/<tr[^>]*>/g)

    expect(html.match(/<tbody[^>]*>/g)).toHaveLength(2)
    expect(firstTableRows).toHaveLength(3)
    expect(firstTableRows?.[0]).toContain('app-table__row--hover')
    expect(source).toContain('tbody tr:nth-child(even) { background: var(--sd-table-stripe-background, var(--theme-color-background-page, transparent)); }')
    expect(source).toContain('.app-table__row--hover { background: var(--sd-table-hover-background, var(--theme-color-background-page, var(--app-selected-bg))) !important; }')
  })

  it('opens one real Element Plus Select popper for the Select preview', async () => {
    const fixtureSource = await readFile(resolve('apps/web/src/preview/ComponentPreviewFixture.vue'), 'utf8')
    const selectSource = await readFile(resolve('apps/web/src/ui/AppSelect.vue'), 'utf8')

    expect(fixtureSource).toContain('<AppSelect open model-value="research" :options="options" />')
    expect(selectSource).toContain('open?: boolean')
    expect(selectSource).toContain('ref="selectRef"')
    expect(selectSource).toContain(':automatic-dropdown="open"')
    expect(selectSource).toContain('selectRef.value?.focus()')
  })

  it('renders the Dialog preview backdrop with the configured mask opacity without a modal overlay', async () => {
    const definition = editableComponentDefinitions.find((candidate) => candidate.id === 'AppDialog')!
    const html = await renderPreview(definition, { maskOpacity: 80 })
    const source = await readFile(resolve('apps/web/src/ui/AppDialog.vue'), 'utf8')

    expect(html).toContain('app-dialog__preview-backdrop')
    expect(html).not.toContain('el-overlay')
    expect(source).toContain('background-color: rgb(0 0 0 / var(--sd-dialog-mask-opacity, .5))')
    expect(source).toContain('pointer-events: none')
  })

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

const editableComponentDefinitions = COMPONENT_DEFINITIONS.filter(
  (definition): definition is ComponentDefinition & { editor: ComponentEditor; id: EditableComponentId } => definition.editor !== null,
)

function alternateValue(field: ComponentField): number | string {
  if (field.type === 'number') return field.defaultValue === field.minimum ? field.maximum! : field.minimum!
  if (field.type === 'color') return '#123456'
  return field.options!.find((option) => option !== field.defaultValue)!
}

function previewVariable(componentId: EditableComponentId, field: string): string {
  return `--sd-${toKebab(componentId.slice(3))}-${toKebab(field)}`
}

function toKebab(value: string): string {
  return value.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()
}

function wrapperFor(componentId: EditableComponentId): string {
  return `apps/web/src/ui/${componentId}.vue`
}

async function renderPreview(definition: ComponentDefinition, overrides: Record<string, number | string>): Promise<string> {
  const { default: ComponentPreviewFixture } = await server.ssrLoadModule('/apps/web/src/preview/ComponentPreviewFixture.vue')
  const app = createSSRApp(ComponentPreviewFixture, { definition, overrides })
  app.provide(ID_INJECTION_KEY, { current: 0, prefix: 1024 })
  app.provide(ZINDEX_INJECTION_KEY, { current: 0 })
  return renderToString(app)
}
