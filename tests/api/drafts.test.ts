import { afterEach, describe, expect, it } from 'vitest'
import { createServer } from '../../apps/api/src/server.js'

const completeThemePayload = {
  buttonHeight: 36,
  colorPrimary: '#1677FF',
  horizontalPadding: 20,
  iconGap: 12,
  radius: 12,
  shadow: 'medium',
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

  it('copies the complete education-light@0.1.0 snapshot into a readable draft', async () => {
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
        buttonHeight: 32,
        colorPrimary: '#409EFF',
        radius: 8,
      },
      revision: 1,
    })
    expect(draftResponse.json().payload).toEqual({
      buttonHeight: 32,
      colorPrimary: '#409EFF',
      radius: 8,
    })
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
    expect(baseResponse.json().payload).toEqual({
      buttonHeight: 32,
      colorPrimary: '#409EFF',
      radius: 8,
    })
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

  it('rejects unknown and out-of-range draft fields', async () => {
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
      payload: { payload: { ...completeThemePayload, horizontalPadding: 25 }, revision: 1 },
    })

    expect(unknownField.statusCode).toBe(422)
    expect(unknownField.json()).toMatchObject({ code: 'DRAFT_PAYLOAD_INVALID' })
    expect(invalidPadding.statusCode).toBe(422)
    expect(invalidPadding.json()).toMatchObject({ code: 'DRAFT_PAYLOAD_INVALID' })
  })

  it('normalizes missing request bodies to validation errors', async () => {
    const server = createTestServer()
    const createResponse = await server.inject({
      method: 'POST',
      url: '/api/v1/assets/asset:education-light/drafts',
    })
    const draftId = await createDraft(server)
    const saveResponse = await server.inject({
      method: 'PATCH',
      url: `/api/v1/drafts/${draftId}`,
    })

    expect(createResponse.statusCode).toBe(422)
    expect(createResponse.json()).toMatchObject({ code: 'BASE_VERSION_REQUIRED' })
    expect(saveResponse.statusCode).toBe(422)
    expect(saveResponse.json()).toMatchObject({ code: 'DRAFT_PAYLOAD_INVALID' })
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
