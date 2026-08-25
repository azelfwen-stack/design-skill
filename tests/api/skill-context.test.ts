import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createDatabase } from '../../apps/api/src/db/schema.js'
import { createServer } from '../../apps/api/src/server.js'

describe('skill context API', () => {
  const servers: Array<ReturnType<typeof createServer>> = []
  const temporaryDirectories: string[] = []

  afterEach(async () => {
    await Promise.all(servers.splice(0).map((server) => server.close()))
    for (const directory of temporaryDirectories.splice(0)) rmSync(directory, { force: true, recursive: true })
  })

  function createTestServer() {
    const server = createServer()
    servers.push(server)
    return server
  }

  async function publishComponentPackage(server: ReturnType<typeof createServer>) {
    const draft = await server.inject({
      method: 'POST',
      url: '/api/v1/assets/asset:@org%2Fui-vue/drafts',
      payload: { baseVersion: '0.1.0' },
    })
    expect(draft.statusCode).toBe(201)
    const { draftId } = draft.json() as { draftId: string }
    const saved = await server.inject({
      method: 'PATCH',
      url: `/api/v1/drafts/${draftId}`,
      payload: { payload: { componentOverrides: { AppTable: { rowHeight: 48 } } }, revision: 1 },
    })
    expect(saved.statusCode).toBe(200)
    const published = await server.inject({
      method: 'POST',
      url: `/api/v1/drafts/${draftId}/publish`,
      payload: { version: '0.1.1' },
    })
    expect(published.statusCode).toBe(201)
  }

  async function publishEducationProfile(server: ReturnType<typeof createServer>, componentVersion = '0.1.0') {
    const created = await server.inject({
      method: 'POST',
      url: '/api/v1/profiles',
      payload: { name: '教育管理后台', profileKey: 'edu-admin' },
    })
    const { profileId } = created.json() as { profileId: string }
    const saved = await server.inject({
      method: 'PATCH',
      url: `/api/v1/profiles/${profileId}/draft`,
      payload: {
        baseComponentVersionId: `asset-version:@org/ui-vue:${componentVersion}`,
        iconMapVersionId: 'asset-version:education-icons:0.1.0',
        patternVersionIds: ['asset-version:ListPage:0.1.0'],
        revision: 1,
        themeVersionId: 'asset-version:education-light:0.1.0',
      },
    })
    expect(saved.statusCode).toBe(200)
    const published = await server.inject({
      method: 'POST',
      url: `/api/v1/profiles/${profileId}/publish`,
      payload: { version: '0.1.0' },
    })
    expect(published.statusCode).toBe(201)
  }

  async function publishThemePackageProfile(
    server: ReturnType<typeof createServer>,
    themePackageVersionId = 'theme-package-version:education-admin-base:0.1.0',
  ) {
    const created = await server.inject({
      method: 'POST',
      url: '/api/v1/profiles',
      payload: { name: '主题组合包 Profile', profileKey: 'package-profile' },
    })
    const { profileId } = created.json() as { profileId: string }
    const saved = await server.inject({
      method: 'PATCH',
      url: `/api/v1/profiles/${profileId}/draft`,
      payload: {
        revision: 1,
        themePackageVersionId,
      },
    })
    expect(saved.statusCode).toBe(200)
    const published = await server.inject({
      method: 'POST',
      url: `/api/v1/profiles/${profileId}/publish`,
      payload: { version: '0.1.0' },
    })
    expect(published.statusCode).toBe(201)
  }

  async function publishThemePackageWithTableOverride(server: ReturnType<typeof createServer>): Promise<string> {
    const created = await server.inject({
      method: 'POST',
      url: '/api/v1/theme-packages/education-admin-base/drafts',
      payload: { baseVersion: '0.1.0' },
    })
    expect(created.statusCode).toBe(201)
    const { draftId } = created.json() as { draftId: string }
    const draft = await server.inject({ method: 'GET', url: `/api/v1/theme-package-drafts/${draftId}` })
    const { payload } = draft.json() as { payload: Record<string, unknown> }
    const saved = await server.inject({
      method: 'PATCH',
      url: `/api/v1/theme-package-drafts/${draftId}`,
      payload: {
        payload: { ...payload, baseComponentOverrides: { AppTable: { rowHeight: 48 } } },
        revision: 1,
      },
    })
    expect(saved.statusCode).toBe(200)
    const published = await server.inject({
      method: 'POST',
      url: `/api/v1/drafts/${draftId}/publish`,
      payload: { version: '0.1.1' },
    })
    expect(published.statusCode).toBe(201)
    expect(published.json()).toMatchObject({
      manifest: { baseComponentOverrides: { AppTable: { rowHeight: 48 } } },
      themePackageVersionId: 'theme-package-version:education-admin-base:0.1.1',
    })
    return 'theme-package-version:education-admin-base:0.1.1'
  }

  async function publishV2Theme(server: ReturnType<typeof createServer>) {
    const draft = await server.inject({
      method: 'POST',
      url: '/api/v1/assets/asset:education-light/drafts',
      payload: { baseVersion: '0.1.0' },
    })
    expect(draft.statusCode).toBe(201)
    const { draftId } = draft.json() as { draftId: string }
    const saved = await server.inject({
      method: 'PATCH',
      url: `/api/v1/drafts/${draftId}`,
      payload: {
        payload: {
          schemaVersion: 2,
          tokens: {
            color: {
              brandPrimary: '#1677FF', success: '#67C23A', warning: '#E6A23C', danger: '#F56C6C', info: '#909399',
              textPrimary: '#303133', textRegular: '#606266', textSecondary: '#909399', backgroundPage: '#F5F7FA',
              backgroundSurface: '#FFFFFF', borderDefault: '#DCDFE6',
            },
            spacing: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 },
            radius: { sm: 4, md: 8, lg: 12 },
            shadow: { card: 'light', raised: 'medium' },
          },
          components: { AppButton: { height: 36, horizontalPadding: 20, iconGap: 12 } },
        },
        revision: 1,
      },
    })
    expect(saved.statusCode).toBe(200)
    const published = await server.inject({
      method: 'POST',
      url: `/api/v1/drafts/${draftId}/publish`,
      payload: { version: '0.2.0' },
    })
    expect(published.statusCode).toBe(201)
  }

  it('resolves all component metadata from the Profile-locked component package', async () => {
    const server = createTestServer()
    await publishEducationProfile(server)

    const response = await server.inject({
      method: 'GET',
      url: '/api/v1/skill-context?designProfile=edu-admin@0.1.0',
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({
      aiRules: ['页面不得直接使用 ElButton'],
      base: { package: '@org/ui-vue', version: '0.1.0' },
      components: expect.arrayContaining([
        { aiRules: ['页面不得直接使用 ElButton'], id: 'AppButton', overrides: {}, version: '0.1.0' },
        { aiRules: [], id: 'AppInput', overrides: {}, version: '0.1.0' },
        { aiRules: [], id: 'AppSelect', overrides: {}, version: '0.1.0' },
        { aiRules: [], id: 'AppForm', overrides: {}, version: '0.1.0' },
        { aiRules: [], id: 'AppTable', overrides: {}, version: '0.1.0' },
        { aiRules: [], id: 'AppDialog', overrides: {}, version: '0.1.0' },
        { aiRules: [], id: 'AppTag', overrides: {}, version: '0.1.0' },
        { aiRules: [], id: 'AppAlert', overrides: {}, version: '0.1.0' },
        { aiRules: [], id: 'AppEmpty', overrides: {}, version: '0.1.0' },
      ]),
      designProfile: 'edu-admin@0.1.0',
      icons: { add: 'Plus', delete: 'Delete', edit: 'Edit' },
      patterns: [{ id: 'ListPage', version: '0.1.0' }],
      theme: {
        assetKey: 'education-light',
        schemaVersion: 1,
        tokens: { buttonHeight: 32, colorPrimary: '#409EFF', radius: 8 },
        version: '0.1.0',
      },
    })
    expect(response.json()).toMatchObject({ resolvedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.*Z$/) })
    expect((response.json() as { components: unknown[] }).components).toHaveLength(9)
  })

  it('returns the exact locked v2 Theme payload and schema version without changing the legacy Theme', async () => {
    const server = createTestServer()
    await publishV2Theme(server)
    const created = await server.inject({
      method: 'POST',
      url: '/api/v1/profiles',
      payload: { name: 'v2 教育管理后台', profileKey: 'edu-admin-v2' },
    })
    const { profileId } = created.json() as { profileId: string }
    const saved = await server.inject({
      method: 'PATCH',
      url: `/api/v1/profiles/${profileId}/draft`,
      payload: {
        baseComponentVersionId: 'asset-version:@org/ui-vue:0.1.0',
        iconMapVersionId: 'asset-version:education-icons:0.1.0',
        patternVersionIds: ['asset-version:ListPage:0.1.0'],
        revision: 1,
        themeVersionId: 'asset-version:education-light:0.2.0',
      },
    })
    expect(saved.statusCode).toBe(200)
    const published = await server.inject({
      method: 'POST',
      url: `/api/v1/profiles/${profileId}/publish`,
      payload: { version: '0.1.0' },
    })
    expect(published.statusCode).toBe(201)

    const response = await server.inject({
      method: 'GET',
      url: '/api/v1/skill-context?designProfile=edu-admin-v2@0.1.0',
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({
      theme: {
        assetKey: 'education-light',
        schemaVersion: 2,
        tokens: {
          schemaVersion: 2,
          tokens: { color: { brandPrimary: '#1677FF' } },
          components: { AppButton: { height: 36, horizontalPadding: 20, iconGap: 12 } },
        },
        version: '0.2.0',
      },
    })
  })

  it('keeps component overrides and metadata tied to the exact published package locked by a Profile', async () => {
    const server = createTestServer()
    await publishComponentPackage(server)
    await publishEducationProfile(server, '0.1.1')

    const context = await server.inject({
      method: 'GET',
      url: '/api/v1/skill-context?designProfile=edu-admin@0.1.0',
    })
    const lockfile = await server.inject({
      method: 'POST',
      url: '/api/v1/skill-context/lockfile',
      payload: { designProfile: 'edu-admin@0.1.0' },
    })

    expect(context.statusCode).toBe(200)
    expect(context.json()).toMatchObject({
      base: { package: '@org/ui-vue', version: '0.1.1' },
      components: expect.arrayContaining([
        { aiRules: [], id: 'AppTable', overrides: { rowHeight: 48 }, version: '0.1.1' },
        { aiRules: [], id: 'AppTag', overrides: {}, version: '0.1.1' },
        { aiRules: [], id: 'AppAlert', overrides: {}, version: '0.1.1' },
        { aiRules: [], id: 'AppEmpty', overrides: {}, version: '0.1.1' },
      ]),
    })
    expect(lockfile.statusCode).toBe(200)
    expect(JSON.parse((lockfile.json() as { content: string }).content)).toMatchObject({
      components: expect.arrayContaining([
        { aiRules: [], id: 'AppTable', overrides: { rowHeight: 48 }, version: '0.1.1' },
        { aiRules: [], id: 'AppTag', overrides: {}, version: '0.1.1' },
      ]),
    })
  })

  it('resolves a Theme package Profile to exact Skill Context and lockfile dependencies', async () => {
    const server = createTestServer()
    const themePackageVersionId = await publishThemePackageWithTableOverride(server)
    await publishThemePackageProfile(server, themePackageVersionId)

    const context = await server.inject({
      method: 'GET',
      url: '/api/v1/skill-context?designProfile=package-profile@0.1.0',
    })
    const lockfile = await server.inject({
      method: 'POST',
      url: '/api/v1/skill-context/lockfile',
      payload: { designProfile: 'package-profile@0.1.0' },
    })

    expect(context.statusCode).toBe(200)
    expect(context.json()).toMatchObject({
      base: { package: '@org/ui-vue', version: '0.1.0' },
      components: expect.arrayContaining([
        expect.objectContaining({ id: 'AppTable', overrides: { rowHeight: 48 }, version: '0.1.0' }),
      ]),
      icons: { add: 'Plus', delete: 'Delete', edit: 'Edit' },
      patterns: [{ id: 'ListPage', version: '0.1.0' }],
      theme: {
        assetKey: 'education-admin-base',
        schemaVersion: 2,
        tokens: { schemaVersion: 2 },
        version: '0.1.1',
      },
    })
    expect(lockfile.statusCode).toBe(200)
    expect(JSON.parse((lockfile.json() as { content: string }).content)).toMatchObject({
      themePackageVersionId: 'theme-package-version:education-admin-base:0.1.1',
      components: expect.arrayContaining([
        expect.objectContaining({ id: 'AppTable', overrides: { rowHeight: 48 }, version: '0.1.0' }),
      ]),
      assets: [
        expect.objectContaining({ assetKey: '@org/ui-vue', assetVersionId: 'asset-version:@org/ui-vue:0.1.0', version: '0.1.0' }),
        expect.objectContaining({ assetKey: 'education-icons', assetVersionId: 'asset-version:education-icons:0.1.0', version: '0.1.0' }),
        expect.objectContaining({ assetKey: 'education-admin-base', assetVersionId: 'theme-package-version:education-admin-base:0.1.1', version: '0.1.1' }),
        expect.objectContaining({ assetKey: 'ListPage', assetVersionId: 'asset-version:ListPage:0.1.0', version: '0.1.0' }),
      ],
    })
  })

  it('rejects mutable or missing Profile version selectors and does not resolve unknown profiles', async () => {
    const server = createTestServer()
    await publishEducationProfile(server)

    const latest = await server.inject({ method: 'GET', url: '/api/v1/skill-context?designProfile=edu-admin@latest' })
    const missingVersion = await server.inject({ method: 'GET', url: '/api/v1/skill-context?designProfile=edu-admin' })
    const missingProfile = await server.inject({ method: 'GET', url: '/api/v1/skill-context?designProfile=missing@0.1.0' })

    expect(latest.statusCode).toBe(409)
    expect(missingVersion.statusCode).toBe(409)
    expect(missingProfile.statusCode).toBe(404)
  })

  it('normalizes the legacy persisted base component snapshot without changing its locked version', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'asset-platform-legacy-skill-context-'))
    temporaryDirectories.push(directory)
    const databasePath = join(directory, 'asset-platform.db')
    const database = createDatabase(databasePath)
    database.prepare(`
      INSERT INTO assets (id, type, asset_key, name)
      VALUES ('asset:@org/ui-vue', 'base_component', '@org/ui-vue', '组织 Vue 组件基线')
    `).run()
    database.prepare(`
      INSERT INTO asset_versions (id, asset_id, version, status, payload_json, base_version_id, created_by)
      VALUES (?, 'asset:@org/ui-vue', '0.1.0', 'published', ?, NULL, 'system')
    `).run(
      'asset-version:@org/ui-vue:0.1.0',
      JSON.stringify({ components: ['AppButton', 'AppInput', 'AppTable', 'AppQueryBar'], version: '0.1.0' }),
    )
    database.close()

    const server = createServer(databasePath)
    servers.push(server)
    await publishEducationProfile(server)

    const response = await server.inject({
      method: 'GET',
      url: '/api/v1/skill-context?designProfile=edu-admin@0.1.0',
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({
      aiRules: ['页面不得直接使用 ElButton'],
      base: { package: '@org/ui-vue', version: '0.1.0' },
      components: [
        { aiRules: ['页面不得直接使用 ElButton'], id: 'AppButton', version: '0.1.0' },
        { aiRules: [], id: 'AppInput', version: '0.1.0' },
        { aiRules: [], id: 'AppTable', version: '0.1.0' },
        { aiRules: [], id: 'AppQueryBar', version: '0.1.0' },
      ],
    })

    const themePackageVersionId = await publishThemePackageWithTableOverride(server)
    await publishThemePackageProfile(server, themePackageVersionId)
    const packageContext = await server.inject({
      method: 'GET',
      url: '/api/v1/skill-context?designProfile=package-profile@0.1.0',
    })
    expect(packageContext.statusCode).toBe(200)
    expect(packageContext.json()).toMatchObject({
      base: { package: '@org/ui-vue', version: '0.1.0' },
      components: expect.arrayContaining([
        { aiRules: [], id: 'AppTable', overrides: { rowHeight: 48 }, version: '0.1.0' },
      ]),
    })

    const storedDatabase = createDatabase(databasePath)
    expect(storedDatabase.prepare('SELECT version, payload_json FROM asset_versions WHERE id = ?')
      .get('asset-version:@org/ui-vue:0.1.0')).toMatchObject({
        payload_json: JSON.stringify({ components: ['AppButton', 'AppInput', 'AppTable', 'AppQueryBar'], version: '0.1.0' }),
        version: '0.1.0',
      })
    storedDatabase.close()
  })

  it('creates a stable lockfile with exact asset versions', async () => {
    const server = createTestServer()
    await publishEducationProfile(server)

    const first = await server.inject({
      method: 'POST',
      url: '/api/v1/skill-context/lockfile',
      payload: { designProfile: 'edu-admin@0.1.0' },
    })
    const second = await server.inject({
      method: 'POST',
      url: '/api/v1/skill-context/lockfile',
      payload: { designProfile: 'edu-admin@0.1.0' },
    })

    expect(first.statusCode).toBe(200)
    expect(second.statusCode).toBe(200)
    expect(first.json()).toEqual(second.json())
    expect(first.json()).toMatchObject({
      content: expect.any(String),
      filename: 'edu-admin-0.1.0.design-profile.lock.json',
    })
    const content = JSON.parse((first.json() as { content: string }).content) as Record<string, unknown>
    expect(content).toMatchObject({
      designProfile: 'edu-admin@0.1.0',
      generatedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.*Z$/),
      assets: expect.arrayContaining([
        expect.objectContaining({ assetKey: '@org/ui-vue', version: '0.1.0' }),
        expect.objectContaining({ assetKey: 'education-light', version: '0.1.0' }),
        expect.objectContaining({ assetKey: 'education-icons', version: '0.1.0' }),
        expect.objectContaining({ assetKey: 'ListPage', version: '0.1.0' }),
      ]),
      contentHash: expect.stringMatching(/^sha256:[a-f0-9]{64}$/),
    })
  })
})
