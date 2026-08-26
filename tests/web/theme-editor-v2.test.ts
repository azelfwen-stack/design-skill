import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { createSSRApp } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { ID_INJECTION_KEY, ZINDEX_INJECTION_KEY } from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createServer, type ViteDevServer } from 'vite'
import vue from '@vitejs/plugin-vue'
import { COMPONENT_DEFINITIONS } from '../../packages/contracts/src/components.js'
import { themeDefaults } from '../../packages/contracts/src/theme.js'
import { useEditorStore } from '../../apps/web/src/stores/editor.js'

let server: ViteDevServer

const themeSchemaResponse = {
  schemaVersion: 2 as const,
  sections: [
    { id: 'colors', label: '颜色', fields: [{ path: 'tokens.color.brandPrimary', label: '品牌主色', type: 'color', constraints: '#RRGGBB', impacts: ['AppButton'] }] },
    { id: 'spacing', label: '间距', fields: [{ path: 'tokens.spacing.sm', label: '小间距', type: 'number', constraints: '非负整数', impacts: ['AppInput'] }] },
    { id: 'shape', label: '形状', fields: [{ path: 'tokens.radius.md', label: '中圆角', type: 'number', constraints: '0–24 的整数', impacts: ['AppButton'] }] },
    { id: 'componentDefaults', label: '组件默认值', fields: [{ path: 'components.AppButton.height', label: 'AppButton 高度', type: 'select', constraints: '32 | 36 | 40', impacts: ['AppButton'] }] },
  ],
}

describe('Theme editor v2', () => {
  beforeAll(async () => {
    server = await createServer({
      appType: 'custom',
      configFile: false,
      plugins: [vue()],
      root: resolve('.'),
      server: { fs: { strict: false }, hmr: false, middlewareMode: true },
    })
  })

  afterAll(async () => {
    await server?.close()
  })

  beforeEach(() => {
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('loads the API Theme Schema and selects colors by default for a theme draft', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(themeSchemaResponse))))
    const store = useEditorStore()
    const loadThemeSchema = (store as unknown as { loadThemeSchema?: () => Promise<void> }).loadThemeSchema

    expect(loadThemeSchema).toBeTypeOf('function')
    if (!loadThemeSchema) return
    await loadThemeSchema.call(store)

    expect(store.themeSchema.sections.map((section) => section.id)).toEqual(['colors', 'spacing', 'shape', 'componentDefaults'])
    expect(store.selectedThemeSection).toBe('colors')
  })

  it('updates a valid nested Theme path immutably and rejects paths outside the Theme payload', () => {
    const store = useEditorStore()
    store.setDraft({
      assetId: 'asset:education-light',
      assetKey: 'education-light',
      basePayload: themeDefaults,
      baseVersion: '0.1.0',
      draftId: 'draft:theme-v2',
      payload: themeDefaults,
      revision: 1,
      updatedAt: '2026-08-24 00:00:00',
    })
    const priorTokens = store.payload.tokens
    const updateThemePath = (store as unknown as { updateThemePath?: (path: string, value: unknown) => void }).updateThemePath

    expect(updateThemePath).toBeTypeOf('function')
    if (!updateThemePath) return
    updateThemePath.call(store, 'tokens.color.brandPrimary', '#1677FF')
    updateThemePath.call(store, 'tokens.color.unknown', '#000000')

    expect(store.payload.tokens).not.toBe(priorTokens)
    expect(store.payload.tokens.color.brandPrimary).toBe('#1677FF')
    expect(store.payload.tokens.color).not.toHaveProperty('unknown')
    expect(store.themeChangeEntries).toEqual([
      { path: 'tokens.color.brandPrimary', from: '#409EFF', to: '#1677FF' },
    ])
  })

  it('converts only v2 Theme payload paths into stable Theme CSS variables', async () => {
    const themeStyle = await import('../../apps/web/src/theme/theme-style.js').catch(() => undefined)
    const convert = themeStyle?.toThemeCssVariables

    expect(convert).toBeTypeOf('function')
    if (!convert) return
    const variables = convert(themeDefaults)

    expect(variables).toMatchObject({
      '--theme-color-brand-primary': '#409EFF',
      '--theme-spacing-sm': '8px',
      '--theme-radius-md': '8px',
      '--theme-shadow-card': 'var(--el-box-shadow-light)',
      '--theme-component-app-button-height': '32px',
    })
    expect(Object.keys(variables)).toEqual(expect.arrayContaining([
      '--theme-component-app-button-horizontal-padding',
      '--theme-component-app-button-icon-gap',
    ]))
    expect(Object.keys(variables).every((key) => key.startsWith('--theme-'))).toBe(true)
  })

  it('renders actual Theme navigation and an API-driven inspector without Button defaults in colors', async () => {
    const source = await readFile(resolve('apps/web/src/pages/ThemeEditorPage.vue'), 'utf8')

    expect(source).toContain("selectThemeSection('colors')")
    expect(source).toContain('组件默认值')
    expect(source).toContain('selectedThemeSection.fields')
    expect(source).not.toContain('主按钮背景色<SdColorField')
  })

  it('renders all four package workspace groups with their second-level items before any root navigation click', async () => {
    const html = await renderPackageEditor('components')
    const navigation = html.match(/<nav[^>]*aria-label="资产树"[^>]*>[\s\S]*?<\/nav>/)?.[0] ?? ''

    for (const label of ['全局 Token', '基础组件', '图标映射', '页面模式']) {
      expect(navigation).toContain(label)
    }
    for (const label of ['颜色', '间距', '形状', '组件默认值', '按钮', '输入框', 'education-icons@0.1.0', 'ListPage@0.1.0']) {
      expect(navigation).toContain(label)
    }
    expect(navigation).toMatch(/class="sd-tree-item is-active"[^>]*>[\s\S]*?基础组件[\s\S]*?<\/button>/)
    expect(navigation).toMatch(/class="sd-tree-item is-active"[^>]*>[\s\S]*?按钮[\s\S]*?<\/button>/)
  })
})

async function renderPackageEditor(selectedWorkspaceSection: 'components' | 'icons' | 'patterns' | 'tokens'): Promise<string> {
  const { default: ThemeEditorPage } = await server.ssrLoadModule('/apps/web/src/pages/ThemeEditorPage.vue')
  const { useEditorStore: useViteEditorStore } = await server.ssrLoadModule('/apps/web/src/stores/editor.ts')
  const pinia = createPinia()
  const store = useViteEditorStore(pinia)

  store.setThemePackageDraft({
    baseVersion: '0.1.0',
    baseTheme: themeDefaults,
    dependencies: {
      baseComponent: { assetKey: '@org/ui-vue', version: '0.1.0' },
      iconMap: { assetKey: 'education-icons', version: '0.1.0' },
      pagePattern: { assetKey: 'ListPage', version: '0.1.0' },
    },
    draftId: 'theme-package-draft:navigation',
    isBase: false,
    payload: {
      baseComponent: { assetKey: '@org/ui-vue', version: '0.1.0' },
      baseComponentOverrides: {},
      iconMap: { assetKey: 'education-icons', version: '0.1.0' },
      pagePattern: { assetKey: 'ListPage', version: '0.1.0' },
      theme: themeDefaults,
    },
    revision: 1,
    sourceThemeKey: 'education-admin-base',
    sourceThemeVersion: '0.1.0',
    themeKey: 'teaching-ops',
    themeName: '教研运营主题',
    updatedAt: '2026-08-26 10:00:00',
  })
  store.componentSchemas = [...COMPONENT_DEFINITIONS]
  store.themeSchema = themeSchemaResponse
  store.selectedComponentId = 'AppButton'
  store.selectedWorkspaceSection = selectedWorkspaceSection

  const app = createSSRApp(ThemeEditorPage, { draftId: store.draftId })
  app.use(pinia)
  app.provide(ID_INJECTION_KEY, { current: 0, prefix: 1024 })
  app.provide(ZINDEX_INJECTION_KEY, { current: 0 })
  return renderToString(app)
}
