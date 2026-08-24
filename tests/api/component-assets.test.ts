import { afterEach, describe, expect, it } from 'vitest'
import { createServer } from '../../apps/api/src/server.js'

describe('component asset API', () => {
  const servers: Array<ReturnType<typeof createServer>> = []

  afterEach(async () => {
    await Promise.all(servers.splice(0).map((server) => server.close()))
  })

  function createTestServer() {
    const server = createServer()
    servers.push(server)
    return server
  }

  it('returns the nine component definitions used by the editor', async () => {
    const response = await createTestServer().inject({
      method: 'GET',
      url: '/api/v1/component-schemas',
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({
      components: expect.arrayContaining([
        expect.objectContaining({ id: 'AppInput', editor: expect.objectContaining({ schema: expect.any(Array) }) }),
        expect.objectContaining({ id: 'AppDialog', editor: expect.objectContaining({ fixtureId: expect.any(String) }) }),
        expect.objectContaining({ id: 'AppEmpty', editor: null }),
      ]),
    })
  })

  it('rejects unknown component fields and out-of-range override values', async () => {
    const server = createTestServer()
    const created = await server.inject({
      method: 'POST',
      url: '/api/v1/assets/asset:@org%2Fui-vue/drafts',
      payload: { baseVersion: '0.1.0' },
    })

    expect(created.statusCode).toBe(201)
    const { draftId } = created.json() as { draftId: string }
    const response = await server.inject({
      method: 'PATCH',
      url: `/api/v1/drafts/${draftId}`,
      payload: {
        payload: { componentOverrides: { AppInput: { arbitraryCss: 'x', height: 999 } } },
        revision: 1,
      },
    })

    expect(response.statusCode).toBe(400)
    expect(response.json()).toMatchObject({ code: 'COMPONENT_OVERRIDE_INVALID' })
  })

  it('rejects a non-object component draft payload with a structured client error', async () => {
    const server = createTestServer()
    const created = await server.inject({
      method: 'POST',
      url: '/api/v1/assets/asset:@org%2Fui-vue/drafts',
      payload: { baseVersion: '0.1.0' },
    })
    const { draftId } = created.json() as { draftId: string }

    const response = await server.inject({
      method: 'PATCH',
      url: `/api/v1/drafts/${draftId}`,
      payload: { payload: 'x', revision: 1 },
    })

    expect(response.statusCode).toBe(400)
    expect(response.json()).toMatchObject({ code: 'COMPONENT_OVERRIDE_INVALID' })
  })

  it('publishes a component override without modifying its published baseline', async () => {
    const server = createTestServer()
    const created = await server.inject({
      method: 'POST',
      url: '/api/v1/assets/asset:@org%2Fui-vue/drafts',
      payload: { baseVersion: '0.1.0' },
    })
    const { draftId } = created.json() as { draftId: string }
    const saved = await server.inject({
      method: 'PATCH',
      url: `/api/v1/drafts/${draftId}`,
      payload: { payload: { componentOverrides: { AppTable: { rowHeight: 48 } } }, revision: 1 },
    })

    expect(saved.statusCode).toBe(200)
    const validation = await server.inject({ method: 'POST', url: `/api/v1/drafts/${draftId}/validate` })
    const published = await server.inject({
      method: 'POST',
      url: `/api/v1/drafts/${draftId}/publish`,
      payload: { version: '0.1.1' },
    })

    expect(validation.json()).toEqual({ valid: true })
    expect(published.statusCode).toBe(201)
    expect(published.json()).toMatchObject({ assetKey: '@org/ui-vue', version: '0.1.1' })

    const baseDraft = await server.inject({
      method: 'POST',
      url: '/api/v1/assets/asset:@org%2Fui-vue/drafts',
      payload: { baseVersion: '0.1.0' },
    })
    const baseDraftId = (baseDraft.json() as { draftId: string }).draftId
    const base = await server.inject({ method: 'GET', url: `/api/v1/drafts/${baseDraftId}` })

    expect(base.json()).toMatchObject({ payload: { componentOverrides: {} } })
  })
})
