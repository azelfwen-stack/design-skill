import { afterEach, describe, expect, it } from 'vitest'
import { createServer } from '../../apps/api/src/server.js'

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

  it('copies education-light@0.1.0 into a readable draft snapshot', async () => {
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
      payload: {
        buttonHeight: 32,
        colorPrimary: '#409EFF',
        radius: 8,
      },
      revision: 1,
    })
  })

  it('saves a draft payload and increments its revision', async () => {
    const server = createTestServer()
    const draftId = await createDraft(server)

    const response = await server.inject({
      method: 'PATCH',
      url: `/api/v1/drafts/${draftId}`,
      payload: {
        payload: { buttonHeight: 36, colorPrimary: '#1677FF', radius: 12 },
        revision: 1,
      },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({
      payload: { buttonHeight: 36, colorPrimary: '#1677FF', radius: 12 },
      revision: 2,
    })
  })

  it('rejects a stale draft revision with a conflict code', async () => {
    const server = createTestServer()
    const draftId = await createDraft(server)
    const payload = { buttonHeight: 36, colorPrimary: '#1677FF', radius: 12 }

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

  async function createDraft(server: ReturnType<typeof createServer>): Promise<string> {
    const response = await server.inject({
      method: 'POST',
      url: '/api/v1/assets/asset:education-light/drafts',
      payload: { baseVersion: '0.1.0' },
    })
    return (response.json() as { draftId: string }).draftId
  }
})
