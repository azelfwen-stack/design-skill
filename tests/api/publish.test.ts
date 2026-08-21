import Fastify from 'fastify'
import { afterEach, describe, expect, it } from 'vitest'
import { createDatabase, type AssetPlatformDatabase } from '../../apps/api/src/db/schema.js'
import { seedAssets } from '../../apps/api/src/db/seed.js'
import { registerAssetRoutes } from '../../apps/api/src/routes/assets.js'
import { registerDraftRoutes } from '../../apps/api/src/routes/drafts.js'

const completeThemePayload = {
  buttonHeight: 36,
  colorPrimary: '#1677FF',
  horizontalPadding: 20,
  iconGap: 12,
  radius: 12,
  shadow: 'medium',
}

describe('theme draft publishing API', () => {
  const servers: Array<{ db: AssetPlatformDatabase; server: ReturnType<typeof Fastify> }> = []

  afterEach(async () => {
    await Promise.all(servers.splice(0).map(({ server }) => server.close()))
  })

  function createTestServer() {
    const db = createDatabase(':memory:')
    seedAssets(db)
    const server = Fastify()
    registerAssetRoutes(server, db)
    registerDraftRoutes(server, db)
    server.addHook('onClose', () => db.close())
    const testServer = { db, server }
    servers.push(testServer)
    return testServer
  }

  async function createDraft(server: ReturnType<typeof Fastify>): Promise<string> {
    const response = await server.inject({
      method: 'POST',
      url: '/api/v1/assets/asset:education-light/drafts',
      payload: { baseVersion: '0.1.0' },
    })
    return (response.json() as { draftId: string }).draftId
  }

  async function saveCompletePayload(server: ReturnType<typeof Fastify>, draftId: string): Promise<void> {
    const response = await server.inject({
      method: 'PATCH',
      url: `/api/v1/drafts/${draftId}`,
      payload: { payload: completeThemePayload, revision: 1 },
    })
    expect(response.statusCode).toBe(200)
  }

  it('rejects invalid Theme color and height during validation', async () => {
    const { db, server } = createTestServer()
    const draftId = await createDraft(server)
    db.prepare('UPDATE asset_drafts SET payload_json = ? WHERE id = ?').run(JSON.stringify({
      ...completeThemePayload,
      buttonHeight: 30,
      colorPrimary: '#blue',
    }), draftId)

    const response = await server.inject({ method: 'POST', url: `/api/v1/drafts/${draftId}/validate` })

    expect(response.statusCode).toBe(422)
    expect(response.json()).toMatchObject({
      code: 'DRAFT_PAYLOAD_INVALID',
      details: { fields: { buttonHeight: expect.any(String), colorPrimary: expect.any(String) } },
    })
  })

  it('rejects publishing a draft without an exact published baseline', async () => {
    const { db, server } = createTestServer()
    db.prepare(`
      INSERT INTO asset_drafts (id, asset_id, base_version_id, payload_json, updated_by)
      VALUES (?, ?, NULL, ?, ?)
    `).run('draft:no-baseline', 'asset:education-light', JSON.stringify(completeThemePayload), 'demo-admin')

    const response = await server.inject({
      method: 'POST',
      url: '/api/v1/drafts/draft:no-baseline/publish',
      payload: { version: '0.1.1' },
    })

    expect(response.statusCode).toBe(422)
    expect(response.json()).toMatchObject({ code: 'BASE_VERSION_REQUIRED' })
  })

  it('rejects malformed, duplicate, and non-incremented publish versions', async () => {
    const { server } = createTestServer()
    const draftId = await createDraft(server)
    await saveCompletePayload(server, draftId)

    const malformed = await server.inject({
      method: 'POST', url: `/api/v1/drafts/${draftId}/publish`, payload: { version: '1.0.0' },
    })
    const duplicate = await server.inject({
      method: 'POST', url: `/api/v1/drafts/${draftId}/publish`, payload: { version: '0.1.0' },
    })
    const lower = await server.inject({
      method: 'POST', url: `/api/v1/drafts/${draftId}/publish`, payload: { version: '0.0.9' },
    })

    expect(malformed.statusCode).toBe(422)
    expect(malformed.json()).toMatchObject({ code: 'VERSION_INVALID' })
    expect(duplicate.statusCode).toBe(409)
    expect(duplicate.json()).toMatchObject({ code: 'VERSION_NOT_GREATER' })
    expect(lower.statusCode).toBe(409)
    expect(lower.json()).toMatchObject({ code: 'VERSION_NOT_GREATER' })
  })

  it('publishes a validated new version without changing the old snapshot and records an audit log', async () => {
    const { db, server } = createTestServer()
    const draftId = await createDraft(server)
    await saveCompletePayload(server, draftId)

    const validation = await server.inject({ method: 'POST', url: `/api/v1/drafts/${draftId}/validate` })
    const published = await server.inject({
      method: 'POST', url: `/api/v1/drafts/${draftId}/publish`, payload: { version: '0.1.1' },
    })

    expect(validation.statusCode).toBe(200)
    expect(validation.json()).toEqual({ valid: true })
    expect(published.statusCode).toBe(201)
    expect(published.json()).toMatchObject({ version: '0.1.1' })

    const versions = db.prepare(`
      SELECT version, payload_json FROM asset_versions
      WHERE asset_id = 'asset:education-light'
      ORDER BY version
    `).all() as Array<{ payload_json: string; version: string }>
    expect(versions).toEqual([
      { version: '0.1.0', payload_json: JSON.stringify({ buttonHeight: 32, colorPrimary: '#409EFF', radius: 8 }) },
      { version: '0.1.1', payload_json: JSON.stringify(completeThemePayload) },
    ])
    expect(db.prepare(`SELECT action, target_type, target_id FROM audit_logs`).all()).toEqual([
      { action: 'asset_version.published', target_type: 'asset_version', target_id: 'asset-version:education-light:0.1.1' },
    ])
  })
})
