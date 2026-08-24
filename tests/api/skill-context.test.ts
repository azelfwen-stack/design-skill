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

  async function publishEducationProfile(server: ReturnType<typeof createServer>) {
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
        baseComponentVersionId: 'asset-version:@org/ui-vue:0.1.0',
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

  it('resolves only the exact assets locked by a published Profile version', async () => {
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
        { aiRules: ['页面不得直接使用 ElButton'], id: 'AppButton', version: '0.1.0' },
        { aiRules: [], id: 'AppInput', version: '0.1.0' },
        { aiRules: [], id: 'AppSelect', version: '0.1.0' },
        { aiRules: [], id: 'AppForm', version: '0.1.0' },
        { aiRules: [], id: 'AppTable', version: '0.1.0' },
        { aiRules: [], id: 'AppDialog', version: '0.1.0' },
        { aiRules: [], id: 'AppTag', version: '0.1.0' },
        { aiRules: [], id: 'AppAlert', version: '0.1.0' },
        { aiRules: [], id: 'AppEmpty', version: '0.1.0' },
      ]),
      designProfile: 'edu-admin@0.1.0',
      icons: { add: 'Plus', delete: 'Delete', edit: 'Edit' },
      patterns: [{ id: 'ListPage', version: '0.1.0' }],
      theme: {
        assetKey: 'education-light',
        tokens: { buttonHeight: 32, colorPrimary: '#409EFF', radius: 8 },
        version: '0.1.0',
      },
    })
    expect(response.json()).toMatchObject({ resolvedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.*Z$/) })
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
