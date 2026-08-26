import { afterEach, describe, expect, it, vi } from 'vitest'
import * as apiModule from '../../apps/web/src/services/api.js'

type ThemePackageFixture = {
  baseComponent: { assetKey: string; version: string } | null
  draftCount: number
  iconMap: { assetKey: string; version: string } | null
  id: string
  isBase: boolean
  key: string
  lastUpdated: string | null
  latestDraftId: string | null
  latestPublishedVersion: string | null
  latestPublishedVersionId: string | null
  name: string
  pagePattern: { assetKey: string; version: string } | null
  referenceCount: number
  sourceThemeKey: string | null
  sourceThemeVersion: string | null
}

type ProfileThemePackageModule = {
  lockedThemePackageSummaries?: (themePackage: ThemePackageFixture | undefined) => Array<{ label: string; value: string }>
  profileThemeLabel?: (
    manifest: { assets: Array<{ assetKey: string; assetVersionId: string; version: string }>; themePackageVersionId?: string } | null,
    themePackages: ThemePackageFixture[],
  ) => string
  publishedThemePackageOptions?: (themePackages: ThemePackageFixture[]) => Array<{ label: string; value: string }>
}

type ProfileApi = {
  listThemePackages?: (scope?: 'all' | 'base') => Promise<ThemePackageFixture[]>
  saveProfileDraft?: (
    profileId: string,
    revision: number,
    selection: { themePackageVersionId: string },
  ) => Promise<unknown>
}

const api = apiModule as ProfileApi
const profileThemePackages = await import('../../apps/web/src/profile-theme-packages.js')
  .catch(() => ({})) as ProfileThemePackageModule

const publishedPackage: ThemePackageFixture = {
  baseComponent: { assetKey: '@org/ui-vue', version: '0.1.0' },
  draftCount: 0,
  iconMap: { assetKey: 'education-icons', version: '0.1.0' },
  id: 'theme-package:education-admin-base',
  isBase: true,
  key: 'education-admin-base',
  lastUpdated: '2026-08-25 10:00:00',
  latestDraftId: null,
  latestPublishedVersion: '0.1.0',
  latestPublishedVersionId: 'theme-package-version:education-admin-base:0.1.0',
  name: '教育管理基础主题',
  pagePattern: { assetKey: 'ListPage', version: '0.1.0' },
  referenceCount: 0,
  sourceThemeKey: null,
  sourceThemeVersion: null,
}

describe('Profile Theme package selection', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('loads published Theme package summaries and presents only exact published versions', async () => {
    const draftOnlyPackage = {
      ...publishedPackage,
      id: 'theme-package:draft-only',
      key: 'draft-only',
      latestPublishedVersion: null,
      latestPublishedVersionId: null,
      name: '仅草稿主题',
    }
    const fetchSpy = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      items: [publishedPackage, draftOnlyPackage],
    })))
    vi.stubGlobal('fetch', fetchSpy)

    expect(api.listThemePackages).toBeTypeOf('function')
    expect(profileThemePackages.publishedThemePackageOptions).toBeTypeOf('function')
    if (!api.listThemePackages || !profileThemePackages.publishedThemePackageOptions) return

    const items = await api.listThemePackages('all')
    expect(profileThemePackages.publishedThemePackageOptions(items)).toEqual([{
      label: '教育管理基础主题 · education-admin-base@0.1.0',
      value: 'theme-package-version:education-admin-base:0.1.0',
    }])
  })

  it('submits only the exact Theme package version through the Profile draft contract', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      manifest: { assets: [], themePackageVersionId: publishedPackage.latestPublishedVersionId },
      profileId: 'profile:edu-admin',
      profileKey: 'edu-admin',
      revision: 2,
      updatedAt: '2026-08-25 10:00:00',
    })))
    vi.stubGlobal('fetch', fetchSpy)

    expect(api.saveProfileDraft).toBeTypeOf('function')
    if (!api.saveProfileDraft) return

    await api.saveProfileDraft('profile:edu-admin', 1, {
      themePackageVersionId: 'theme-package-version:education-admin-base:0.1.0',
    })
    expect(fetchSpy).toHaveBeenCalledWith('/api/v1/profiles/profile%3Aedu-admin/draft', expect.objectContaining({
      body: JSON.stringify({
        themePackageVersionId: 'theme-package-version:education-admin-base:0.1.0',
        revision: 1,
      }),
      method: 'PATCH',
    }))
  })

  it('shows the four dependencies locked by the selected Theme package', () => {
    expect(profileThemePackages.lockedThemePackageSummaries).toBeTypeOf('function')
    if (!profileThemePackages.lockedThemePackageSummaries) return

    expect(profileThemePackages.lockedThemePackageSummaries(publishedPackage)).toEqual([
      { label: '全局 Token', value: 'education-admin-base@0.1.0' },
      { label: '基础组件', value: '@org/ui-vue@0.1.0' },
      { label: '图标映射', value: 'education-icons@0.1.0' },
      { label: '页面模式', value: 'ListPage@0.1.0' },
    ])
  })

  it('keeps legacy Profile theme labels readable while labeling package Profiles exactly', () => {
    expect(profileThemePackages.profileThemeLabel).toBeTypeOf('function')
    if (!profileThemePackages.profileThemeLabel) return

    expect(profileThemePackages.profileThemeLabel({
      assets: [{
        assetKey: 'education-light',
        assetVersionId: 'asset-version:education-light:0.1.1',
        version: '0.1.1',
      }],
    }, [publishedPackage])).toBe('education-light@0.1.1')
    expect(profileThemePackages.profileThemeLabel({
      assets: [],
      themePackageVersionId: 'theme-package-version:education-admin-base:0.1.0',
    }, [publishedPackage])).toBe('education-admin-base@0.1.0')
  })
})
