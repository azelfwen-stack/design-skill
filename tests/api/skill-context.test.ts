import { afterEach, describe, expect, it } from 'vitest'
import { createServer } from '../../apps/api/src/server.js'

describe('skill context API', () => {
  const servers: Array<ReturnType<typeof createServer>> = []

  afterEach(async () => {
    await Promise.all(servers.splice(0).map((server) => server.close()))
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
    expect(response.json()).toEqual({
      aiRules: [],
      base: { assetKey: '@org/ui-vue', version: '0.1.0' },
      components: ['AppButton', 'AppInput', 'AppTable', 'AppQueryBar'],
      designProfile: 'edu-admin@0.1.0',
      icons: { add: 'Plus', delete: 'Delete', edit: 'Edit' },
      patterns: [{
        assetKey: 'ListPage',
        payload: { fixture: 'ListPageFixture', uses: ['AppQueryBar', 'AppTable', 'AppButton'] },
        version: '0.1.0',
      }],
      theme: {
        assetKey: 'education-light',
        tokens: { buttonHeight: 32, colorPrimary: '#409EFF', radius: 8 },
        version: '0.1.0',
      },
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
      designProfile: 'edu-admin@0.1.0',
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
