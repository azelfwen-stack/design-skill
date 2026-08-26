import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as apiModule from '../../apps/web/src/services/api.js'
import * as editorModule from '../../apps/web/src/stores/editor.js'

type ThemePackageApi = {
  copyThemePackage?: (themeKey: string, input: { baseVersion: string; key: string; name: string }) => Promise<unknown>
  createThemePackageDraft?: (themeKey: string, baseVersion: string) => Promise<unknown>
  listThemePackages?: (scope?: 'all' | 'base') => Promise<unknown[]>
}

const api = apiModule as ThemePackageApi

describe('Theme package library client', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('loads Theme package summaries from the scoped Theme library endpoint', async () => {
    const responseItems = [{
      baseComponent: { assetKey: '@org/ui-vue', version: '0.1.0' },
      draftCount: 0,
      id: 'theme-package:education-admin-base',
      isBase: true,
      key: 'education-admin-base',
      lastUpdated: '2026-08-25 10:00:00',
      latestDraftId: null,
      latestPublishedVersion: '0.1.0',
      latestPublishedVersionId: 'theme-package-version:education-admin-base:0.1.0',
      name: '教育管理基础主题',
      referenceCount: 1,
      sourceThemeKey: null,
      sourceThemeVersion: null,
    }]
    const fetchSpy = vi.fn().mockResolvedValue(new Response(JSON.stringify({ items: responseItems })))
    vi.stubGlobal('fetch', fetchSpy)

    expect(api.listThemePackages).toBeTypeOf('function')
    if (!api.listThemePackages) return

    await expect(api.listThemePackages('base')).resolves.toEqual(responseItems)
    expect(fetchSpy).toHaveBeenCalledWith('/api/v1/theme-packages?scope=base', expect.any(Object))
  })

  it('creates a same-theme version draft from an exact published version', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(new Response(JSON.stringify({ draftId: 'draft:next', revision: 1 }), { status: 201 }))
    vi.stubGlobal('fetch', fetchSpy)

    expect(api.createThemePackageDraft).toBeTypeOf('function')
    if (!api.createThemePackageDraft) return

    await api.createThemePackageDraft('education-admin-base', '0.1.0')
    expect(fetchSpy).toHaveBeenCalledWith('/api/v1/theme-packages/education-admin-base/drafts', expect.objectContaining({
      body: JSON.stringify({ baseVersion: '0.1.0' }),
      method: 'POST',
    }))
  })

  it('creates a Theme copy with an exact source version, key and name', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      draftId: 'draft:copy',
      revision: 1,
      sourceThemeKey: 'education-admin-base',
      sourceThemeVersion: '0.1.0',
      themeKey: 'teaching-ops',
    }), { status: 201 }))
    vi.stubGlobal('fetch', fetchSpy)

    expect(api.copyThemePackage).toBeTypeOf('function')
    if (!api.copyThemePackage) return

    await api.copyThemePackage('education-admin-base', {
      baseVersion: '0.1.0',
      key: 'teaching-ops',
      name: '教研运营主题',
    })
    expect(fetchSpy).toHaveBeenCalledWith('/api/v1/theme-packages/education-admin-base/copies', expect.objectContaining({
      body: JSON.stringify({ baseVersion: '0.1.0', key: 'teaching-ops', name: '教研运营主题' }),
      method: 'POST',
    }))
  })

  it('defines the exact four Theme workspace sections and locks dependency sections read-only', () => {
    const sections = (editorModule as { themeWorkspaceSections?: unknown }).themeWorkspaceSections

    expect(sections).toEqual([
      { id: 'tokens', label: '全局 Token', readOnly: false },
      { id: 'components', label: '基础组件', readOnly: false },
      { id: 'icons', label: '图标映射', readOnly: true },
      { id: 'patterns', label: '页面模式', readOnly: true },
    ])
  })

  it('wires the asset route to the Theme package library instead of independent asset types', async () => {
    const source = await readFile(resolve('apps/web/src/pages/AssetsPage.vue'), 'utf8')

    expect(source).toContain('listThemePackages')
    expect(source).toContain('ThemePackageCreateDialog')
    expect(source).toContain('全部主题')
    expect(source).toContain('基础主题')
    expect(source).not.toContain('我的主题')
    expect(source).not.toContain("selectedScope.value !== 'mine'")
    expect(source).not.toContain('listAssets')
    expect(source).not.toContain('selectedType')
    expect(source).toContain('@click="navigateToProfileCreate"')
    expect(source).not.toContain('@click="window.location.hash')
  })

  it('wires every package draft to the four workspace sections and read-only dependency cards', async () => {
    const source = await readFile(resolve('apps/web/src/pages/ThemeEditorPage.vue'), 'utf8')

    expect(source).toContain('themeWorkspaceSections')
    expect(source).toContain('section in themeWorkspaceSections')
    expect(source).toContain('editor.themeName')
    expect(source).toContain('editor.baseVersion')
    expect(source).toContain('只读')
    expect(source).toContain('editor.dependencies.iconMap')
    expect(source).toContain('editor.dependencies.pagePattern')
  })
})
