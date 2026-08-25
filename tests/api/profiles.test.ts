import { afterEach, describe, expect, it } from 'vitest'
import { createServer } from '../../apps/api/src/server.js'

describe('design profile API', () => {
  const servers: Array<ReturnType<typeof createServer>> = []

  afterEach(async () => {
    await Promise.all(servers.splice(0).map((server) => server.close()))
  })

  function createTestServer() {
    const server = createServer()
    servers.push(server)
    return server
  }

  async function publishEducationLight(server: ReturnType<typeof createServer>): Promise<void> {
    const draft = await server.inject({
      method: 'POST',
      url: '/api/v1/assets/asset:education-light/drafts',
      payload: { baseVersion: '0.1.0' },
    })
    const { draftId } = draft.json() as { draftId: string }
    const saved = await server.inject({
      method: 'PATCH',
      url: `/api/v1/drafts/${draftId}`,
      payload: {
        revision: 1,
        payload: {
          schemaVersion: 2,
          tokens: {
            color: {
              brandPrimary: '#1677FF', success: '#67C23A', warning: '#E6A23C', danger: '#F56C6C', info: '#909399',
              textPrimary: '#303133', textRegular: '#606266', textSecondary: '#909399', backgroundPage: '#F5F7FA',
              backgroundSurface: '#FFFFFF', borderDefault: '#DCDFE6',
            },
            spacing: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 },
            radius: { sm: 4, md: 12, lg: 12 },
            shadow: { card: 'medium', raised: 'medium' },
          },
          components: { AppButton: { height: 36, horizontalPadding: 20, iconGap: 12 } },
        },
      },
    })
    expect(saved.statusCode).toBe(200)
    const published = await server.inject({
      method: 'POST',
      url: `/api/v1/drafts/${draftId}/publish`,
      payload: { version: '0.1.1' },
    })
    expect(published.statusCode).toBe(201)
  }

  async function createConfiguredProfile(server: ReturnType<typeof createServer>) {
    await publishEducationLight(server)
    const created = await server.inject({
      method: 'POST',
      url: '/api/v1/profiles',
      payload: { name: '教育管理后台', profileKey: 'edu-admin' },
    })
    expect(created.statusCode).toBe(201)
    const { profileId } = created.json() as { profileId: string }
    const saved = await server.inject({
      method: 'PATCH',
      url: `/api/v1/profiles/${profileId}/draft`,
      payload: {
        baseComponentVersionId: 'asset-version:@org/ui-vue:0.1.0',
        iconMapVersionId: 'asset-version:education-icons:0.1.0',
        patternVersionIds: ['asset-version:ListPage:0.1.0'],
        revision: 1,
        themeVersionId: 'asset-version:education-light:0.1.1',
      },
    })
    expect(saved.statusCode).toBe(200)
    return { profileId, saved }
  }

  it('publishes a profile with exact published asset versions and returns its locked manifest', async () => {
    const server = createTestServer()
    const { profileId, saved } = await createConfiguredProfile(server)

    expect(saved.json()).toMatchObject({
      manifest: {
        assets: [
          { assetKey: '@org/ui-vue', assetVersionId: 'asset-version:@org/ui-vue:0.1.0', version: '0.1.0' },
          { assetKey: 'education-icons', assetVersionId: 'asset-version:education-icons:0.1.0', version: '0.1.0' },
          { assetKey: 'education-light', assetVersionId: 'asset-version:education-light:0.1.1', version: '0.1.1' },
          { assetKey: 'ListPage', assetVersionId: 'asset-version:ListPage:0.1.0', version: '0.1.0' },
        ],
      },
      revision: 2,
    })

    const published = await server.inject({
      method: 'POST',
      url: `/api/v1/profiles/${profileId}/publish`,
      payload: { version: '0.1.0' },
    })

    expect(published.statusCode).toBe(201)
    expect(published.json()).toMatchObject({
      profileId,
      profileKey: 'edu-admin',
      status: 'published',
      version: '0.1.0',
      manifest: {
        assets: expect.arrayContaining([
          expect.objectContaining({ assetKey: 'education-light', version: '0.1.1' }),
        ]),
      },
    })

    const detail = await server.inject({ method: 'GET', url: '/api/v1/profiles/edu-admin/versions/0.1.0' })
    expect(detail.statusCode).toBe(200)
    expect(detail.json()).toMatchObject({ profileKey: 'edu-admin', version: '0.1.0', status: 'published' })
  })

  it('locks one exact published Theme package version and its underlying assets in a Profile', async () => {
    const server = createTestServer()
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
        themePackageVersionId: 'theme-package-version:education-admin-base:0.1.0',
      },
    })

    expect(saved.statusCode).toBe(200)
    expect(saved.json()).toMatchObject({
      manifest: {
        themePackageVersionId: 'theme-package-version:education-admin-base:0.1.0',
        assets: [
          { assetKey: '@org/ui-vue', assetVersionId: 'asset-version:@org/ui-vue:0.1.0', version: '0.1.0' },
          { assetKey: 'education-icons', assetVersionId: 'asset-version:education-icons:0.1.0', version: '0.1.0' },
          { assetKey: 'ListPage', assetVersionId: 'asset-version:ListPage:0.1.0', version: '0.1.0' },
        ],
      },
      revision: 2,
    })

    const published = await server.inject({
      method: 'POST',
      url: `/api/v1/profiles/${profileId}/publish`,
      payload: { version: '0.1.0' },
    })
    const detail = await server.inject({ method: 'GET', url: '/api/v1/profiles/package-profile/versions/0.1.0' })

    expect(published.statusCode).toBe(201)
    expect(detail.statusCode).toBe(200)
    expect((detail.json() as { manifest: unknown }).manifest).toEqual((saved.json() as { manifest: unknown }).manifest)
  })

  it('rejects mixed, missing, extra, latest, draft, and unknown Theme package selections', async () => {
    const server = createTestServer()
    const created = await server.inject({
      method: 'POST',
      url: '/api/v1/profiles',
      payload: { name: '严格选择 Profile', profileKey: 'strict-profile' },
    })
    const { profileId } = created.json() as { profileId: string }
    const draft = await server.inject({
      method: 'POST',
      url: '/api/v1/theme-packages/education-admin-base/drafts',
      payload: { baseVersion: '0.1.0' },
    })
    const { draftId } = draft.json() as { draftId: string }
    const requests = [
      {
        revision: 1,
        themePackageVersionId: 'theme-package-version:education-admin-base:0.1.0',
        baseComponentVersionId: 'asset-version:@org/ui-vue:0.1.0',
        iconMapVersionId: 'asset-version:education-icons:0.1.0',
        patternVersionIds: ['asset-version:ListPage:0.1.0'],
        themeVersionId: 'asset-version:education-light:0.1.0',
      },
      { revision: 1 },
      { revision: 1, themePackageVersionId: 'theme-package-version:education-admin-base:0.1.0', extra: true },
      {
        baseComponentVersionId: 'asset-version:@org/ui-vue:0.1.0',
        iconMapVersionId: 'asset-version:education-icons:0.1.0',
        patternVersionIds: ['asset-version:ListPage:0.1.0'],
        revision: 1,
        themeVersionId: 'asset-version:education-light:0.1.0',
        extra: true,
      },
    ]
    for (const payload of requests) {
      const response = await server.inject({
        method: 'PATCH',
        url: `/api/v1/profiles/${profileId}/draft`,
        payload,
      })
      expect(response.statusCode).toBe(422)
      expect(response.json()).toMatchObject({ code: 'PROFILE_DRAFT_INVALID' })
    }

    for (const themePackageVersionId of ['latest', draftId, 'theme-package-version:education-admin-base:9.9.9']) {
      const response = await server.inject({
        method: 'PATCH',
        url: `/api/v1/profiles/${profileId}/draft`,
        payload: { revision: 1, themePackageVersionId },
      })
      expect(response.statusCode).toBe(422)
      expect(response.json()).toMatchObject({ code: 'THEME_PACKAGE_VERSION_NOT_PUBLISHED' })
    }
  })

  it('rejects draft and missing asset versions when selecting a profile draft', async () => {
    const server = createTestServer()
    const created = await server.inject({
      method: 'POST',
      url: '/api/v1/profiles',
      payload: { name: '教育管理后台', profileKey: 'edu-admin' },
    })
    const { profileId } = created.json() as { profileId: string }

    const response = await server.inject({
      method: 'PATCH',
      url: `/api/v1/profiles/${profileId}/draft`,
      payload: {
        baseComponentVersionId: 'asset-version:@org/ui-vue:0.1.0',
        iconMapVersionId: 'asset-version:education-icons:0.1.0',
        patternVersionIds: ['asset-version:ListPage:missing'],
        revision: 1,
        themeVersionId: 'draft:not-published',
      },
    })

    expect(response.statusCode).toBe(422)
    expect(response.json()).toMatchObject({ code: 'ASSET_VERSION_NOT_PUBLISHED' })
  })

  it('rejects an incompatible @org/ui-vue baseline', async () => {
    const server = createTestServer()
    await publishEducationLight(server)
    const created = await server.inject({
      method: 'POST',
      url: '/api/v1/profiles',
      payload: { name: '教育管理后台', profileKey: 'edu-admin' },
    })
    const { profileId } = created.json() as { profileId: string }

    const response = await server.inject({
      method: 'PATCH',
      url: `/api/v1/profiles/${profileId}/draft`,
      payload: {
        baseComponentVersionId: 'asset-version:education-light:0.1.0',
        iconMapVersionId: 'asset-version:education-icons:0.1.0',
        patternVersionIds: ['asset-version:ListPage:0.1.0'],
        revision: 1,
        themeVersionId: 'asset-version:education-light:0.1.1',
      },
    })

    expect(response.statusCode).toBe(422)
    expect(response.json()).toMatchObject({ code: 'BASELINE_INCOMPATIBLE' })
  })

  it('does not permit a published profile manifest to be patched', async () => {
    const server = createTestServer()
    const { profileId } = await createConfiguredProfile(server)
    const published = await server.inject({
      method: 'POST',
      url: `/api/v1/profiles/${profileId}/publish`,
      payload: { version: '0.1.0' },
    })
    expect(published.statusCode).toBe(201)

    const response = await server.inject({
      method: 'PATCH',
      url: '/api/v1/profiles/edu-admin/versions/0.1.0',
      payload: { manifest: { assets: [] } },
    })

    expect(response.statusCode).toBe(405)
    expect(response.json()).toMatchObject({ code: 'PROFILE_VERSION_IMMUTABLE' })
  })
})
