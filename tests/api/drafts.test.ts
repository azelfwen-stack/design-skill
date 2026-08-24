import { afterEach, describe, expect, it } from 'vitest'
import { createServer } from '../../apps/api/src/server.js'

const completeThemePayload = {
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
}

describe('asset drafts API', () => {
  const servers: ReturnType<typeof createServer>[] = []

  afterEach(async () => {
    await Promise.all(servers.splice(0).map((server) => server.close()))
  })

  function createTestServer() {
    const server = createServer()
    servers.push(server)
    return server
  }

  it('lists the education-light theme asset', async () => {
    const response = await createTestServer().inject({
      method: 'GET',
      url: '/api/v1/assets?type=theme',
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({
      items: [{
        id: 'asset:education-light',
        key: 'education-light',
        latestPublishedVersion: '0.1.0',
        type: 'theme',
      }],
    })
  })

  it('includes the most recently updated draft in asset list metadata', async () => {
    const server = createTestServer()
    const firstDraftId = await createDraft(server)
    const secondDraftId = await createDraft(server)

    const response = await server.inject({
      method: 'GET',
      url: '/api/v1/assets?type=theme',
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({
      items: [expect.objectContaining({
        draftCount: 2,
        latestDraftId: secondDraftId,
        latestDraftUpdatedAt: expect.any(String),
      })],
    })
    expect(response.json().items[0].latestDraftId).not.toBe(firstDraftId)
  })

  it('creates and reads a v2 draft while retaining the immutable legacy base payload', async () => {
    const server = createTestServer()
    const createResponse = await server.inject({
      method: 'POST',
      url: '/api/v1/assets/asset:education-light/drafts',
      payload: { baseVersion: '0.1.0' },
    })

    expect(createResponse.statusCode).toBe(201)
    const created = createResponse.json() as { draftId: string; revision: number }
    expect(created.revision).toBe(1)

    const draftResponse = await server.inject({
      method: 'GET',
      url: `/api/v1/drafts/${created.draftId}`,
    })

    expect(draftResponse.statusCode).toBe(200)
    expect(draftResponse.json()).toMatchObject({
      assetId: 'asset:education-light',
      baseVersion: '0.1.0',
      basePayload: {
        buttonHeight: 32,
        colorPrimary: '#409EFF',
        radius: 8,
      },
      payload: {
        schemaVersion: 2,
        tokens: { color: { brandPrimary: '#409EFF' }, radius: { md: 8 } },
        components: { AppButton: { height: 32 } },
      },
      revision: 1,
    })
    expect(draftResponse.json().payload).toMatchObject({ schemaVersion: 2 })
  })

  it('saves a valid complete draft payload without changing its published base', async () => {
    const server = createTestServer()
    const draftId = await createDraft(server)

    const response = await server.inject({
      method: 'PATCH',
      url: `/api/v1/drafts/${draftId}`,
      payload: {
        payload: completeThemePayload,
        revision: 1,
      },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({
      payload: completeThemePayload,
      revision: 2,
    })

    const baseDraft = await createDraft(server)
    const baseResponse = await server.inject({ method: 'GET', url: `/api/v1/drafts/${baseDraft}` })
    expect(baseResponse.json().payload).toMatchObject({ schemaVersion: 2 })
  })

  it('rejects a stale draft revision with a conflict code', async () => {
    const server = createTestServer()
    const draftId = await createDraft(server)
    const payload = completeThemePayload

    await server.inject({
      method: 'PATCH',
      url: `/api/v1/drafts/${draftId}`,
      payload: { payload, revision: 1 },
    })
    const staleResponse = await server.inject({
      method: 'PATCH',
      url: `/api/v1/drafts/${draftId}`,
      payload: { payload, revision: 1 },
    })

    expect(staleResponse.statusCode).toBe(409)
    expect(staleResponse.json()).toMatchObject({ code: 'DRAFT_REVISION_CONFLICT' })
  })

  it('rejects latest as a draft baseline', async () => {
    const response = await createTestServer().inject({
      method: 'POST',
      url: '/api/v1/assets/asset:education-light/drafts',
      payload: { baseVersion: 'latest' },
    })

    expect(response.statusCode).toBe(422)
    expect(response.json()).toMatchObject({ code: 'BASE_VERSION_REQUIRED' })
  })

  it('rejects legacy, partial, unknown, and out-of-range Theme payloads', async () => {
    const server = createTestServer()
    const draftId = await createDraft(server)

    const unknownField = await server.inject({
      method: 'PATCH',
      url: `/api/v1/drafts/${draftId}`,
      payload: { payload: { ...completeThemePayload, freeCss: 'body {}' }, revision: 1 },
    })
    const invalidPadding = await server.inject({
      method: 'PATCH',
      url: `/api/v1/drafts/${draftId}`,
      payload: {
        payload: {
          ...completeThemePayload,
          components: { AppButton: { ...completeThemePayload.components.AppButton, horizontalPadding: 25 } },
        },
        revision: 1,
      },
    })
    const partial = await server.inject({
      method: 'PATCH',
      url: `/api/v1/drafts/${draftId}`,
      payload: { payload: { schemaVersion: 2 }, revision: 1 },
    })
    const legacy = await server.inject({
      method: 'PATCH',
      url: `/api/v1/drafts/${draftId}`,
      payload: { payload: { buttonHeight: 36, colorPrimary: '#1677FF' }, revision: 1 },
    })

    expect(unknownField.statusCode).toBe(400)
    expect(unknownField.json()).toMatchObject({ code: 'DRAFT_PAYLOAD_INVALID' })
    expect(invalidPadding.statusCode).toBe(400)
    expect(invalidPadding.json()).toMatchObject({ code: 'DRAFT_PAYLOAD_INVALID' })
    expect(partial.statusCode).toBe(400)
    expect(partial.json()).toMatchObject({ code: 'DRAFT_PAYLOAD_INVALID' })
    expect(legacy.statusCode).toBe(400)
    expect(legacy.json()).toMatchObject({ code: 'DRAFT_PAYLOAD_INVALID' })
  })

  it('returns the Theme validation contract for missing, null, array, and malformed payloads', async () => {
    const server = createTestServer()
    const createResponse = await server.inject({
      method: 'POST',
      url: '/api/v1/assets/asset:education-light/drafts',
    })
    const draftId = await createDraft(server)
    const missingPayload = await server.inject({
      method: 'PATCH',
      url: `/api/v1/drafts/${draftId}`,
    })
    const nullPayload = await server.inject({
      method: 'PATCH',
      url: `/api/v1/drafts/${draftId}`,
      payload: { payload: null, revision: 1 },
    })
    const arrayPayload = await server.inject({
      method: 'PATCH',
      url: `/api/v1/drafts/${draftId}`,
      payload: { payload: [], revision: 1 },
    })
    const malformedPayload = await server.inject({
      method: 'PATCH',
      url: `/api/v1/drafts/${draftId}`,
      payload: { payload: 'not-an-object', revision: 1 },
    })

    expect(createResponse.statusCode).toBe(422)
    expect(createResponse.json()).toMatchObject({ code: 'BASE_VERSION_REQUIRED' })
    for (const response of [missingPayload, nullPayload, arrayPayload, malformedPayload]) {
      expect(response.statusCode).toBe(400)
      expect(response.json()).toMatchObject({ code: 'DRAFT_PAYLOAD_INVALID' })
    }
  })

  it('keeps component draft request-shape failures at the existing generic 422 status', async () => {
    const server = createTestServer()
    const created = await server.inject({
      method: 'POST',
      url: '/api/v1/assets/asset:@org%2Fui-vue/drafts',
      payload: { baseVersion: '0.1.0' },
    })
    const { draftId } = created.json() as { draftId: string }

    const response = await server.inject({ method: 'PATCH', url: `/api/v1/drafts/${draftId}` })

    expect(response.statusCode).toBe(422)
    expect(response.json()).toMatchObject({ code: 'DRAFT_PAYLOAD_INVALID' })
  })

  async function createDraft(server: ReturnType<typeof createServer>): Promise<string> {
    const response = await server.inject({
      method: 'POST',
      url: '/api/v1/assets/asset:education-light/drafts',
      payload: { baseVersion: '0.1.0' },
    })
    return (response.json() as { draftId: string }).draftId
  }
})
