import { afterEach, describe, expect, it } from 'vitest'
import { createServer } from '../../apps/api/src/server.js'

describe('theme package routes', () => {
  const servers: ReturnType<typeof createServer>[] = []

  afterEach(async () => {
    await Promise.all(servers.splice(0).map((server) => server.close()))
  })

  function createTestServer() {
    const server = createServer()
    servers.push(server)
    return server
  }

  it('lists only sorted Theme package summary rows', async () => {
    const response = await createTestServer().inject({
      method: 'GET',
      url: '/api/v1/theme-packages?scope=all',
    })

    expect(response.statusCode).toBe(200)
    const items = response.json().items as Array<Record<string, unknown>>
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({
      key: 'education-admin-base',
      name: '教育管理基础主题',
      isBase: true,
      sourceThemeKey: null,
      sourceThemeVersion: null,
      latestPublishedVersion: '0.1.0',
      latestPublishedVersionId: 'theme-package-version:education-admin-base:0.1.0',
      latestDraftId: null,
      draftCount: 0,
      referenceCount: 0,
      baseComponent: { assetKey: '@org/ui-vue', version: '0.1.0' },
      iconMap: { assetKey: 'education-icons', version: '0.1.0' },
      pagePattern: { assetKey: 'ListPage', version: '0.1.0' },
    })
    expect(Object.keys(items[0]).sort()).toEqual([
      'id', 'key', 'name', 'isBase', 'sourceThemeKey', 'sourceThemeVersion',
      'latestPublishedVersion', 'latestPublishedVersionId', 'latestDraftId', 'draftCount', 'lastUpdated',
      'referenceCount', 'baseComponent', 'iconMap', 'pagePattern',
    ].sort())
  })

  it('creates a same-package draft only from an exact published version', async () => {
    const server = createTestServer()
    const created = await server.inject({
      method: 'POST',
      url: '/api/v1/theme-packages/education-admin-base/drafts',
      payload: { baseVersion: '0.1.0' },
    })

    expect(created.statusCode).toBe(201)
    const draft = created.json() as { draftId: string; revision: number }
    expect(draft.revision).toBe(1)

    const read = await server.inject({ method: 'GET', url: `/api/v1/theme-package-drafts/${draft.draftId}` })
    expect(read.statusCode).toBe(200)
    expect(read.json()).toMatchObject({
      draftId: draft.draftId,
      themeKey: 'education-admin-base',
      themeName: '教育管理基础主题',
      baseVersion: '0.1.0',
      revision: 1,
      dependencies: {
        baseComponent: { assetKey: '@org/ui-vue', version: '0.1.0' },
        iconMap: { assetKey: 'education-icons', version: '0.1.0' },
        pagePattern: { assetKey: 'ListPage', version: '0.1.0' },
      },
      payload: {
        baseComponentOverrides: {},
        theme: { schemaVersion: 2 },
      },
    })
  })

  it('rejects latest as a Theme package draft baseline', async () => {
    const response = await createTestServer().inject({
      method: 'POST',
      url: '/api/v1/theme-packages/education-admin-base/drafts',
      payload: { baseVersion: 'latest' },
    })

    expect(response.statusCode).toBe(422)
    expect(response.json()).toMatchObject({ code: 'BASE_VERSION_REQUIRED' })
  })

  it('rejects extra fields when creating a same-package draft', async () => {
    const server = createTestServer()
    const response = await server.inject({
      method: 'POST',
      url: '/api/v1/theme-packages/education-admin-base/drafts',
      payload: { baseVersion: '0.1.0', ignored: true },
    })

    expect(response.statusCode).toBe(422)
    expect(response.json()).toMatchObject({ code: 'BASE_VERSION_REQUIRED' })
    const listed = await server.inject({ method: 'GET', url: '/api/v1/theme-packages' })
    expect(listed.json()).toMatchObject({ items: [expect.objectContaining({ draftCount: 0 })] })
  })

  it('creates a copied Theme package with exact source lineage and empty component overrides', async () => {
    const server = createTestServer()
    const copied = await server.inject({
      method: 'POST',
      url: '/api/v1/theme-packages/education-admin-base/copies',
      payload: { baseVersion: '0.1.0', key: 'teaching-ops', name: '教研运营主题' },
    })

    expect(copied.statusCode).toBe(201)
    const copy = copied.json() as { draftId: string }
    expect(copy).toMatchObject({
      themeKey: 'teaching-ops',
      revision: 1,
      sourceThemeKey: 'education-admin-base',
      sourceThemeVersion: '0.1.0',
    })

    const draft = await server.inject({ method: 'GET', url: `/api/v1/theme-package-drafts/${copy.draftId}` })
    expect(draft.statusCode).toBe(200)
    expect(draft.json()).toMatchObject({
      themeKey: 'teaching-ops',
      themeName: '教研运营主题',
      sourceThemeKey: 'education-admin-base',
      sourceThemeVersion: '0.1.0',
      payload: expect.objectContaining({ baseComponentOverrides: {} }),
    })
  })

  it('rejects extra fields when copying a Theme package', async () => {
    const server = createTestServer()
    const response = await server.inject({
      method: 'POST',
      url: '/api/v1/theme-packages/education-admin-base/copies',
      payload: { baseVersion: '0.1.0', key: 'teaching-ops', name: '教研运营主题', ignored: true },
    })

    expect(response.statusCode).toBe(422)
    expect(response.json()).toMatchObject({ code: 'THEME_PACKAGE_INVALID' })
    const listed = await server.inject({ method: 'GET', url: '/api/v1/theme-packages' })
    expect(listed.json()).toMatchObject({ items: [expect.objectContaining({ key: 'education-admin-base' })] })
    expect(listed.json().items).toHaveLength(1)
  })

  it('rejects a copy name that duplicates an existing name after trimming', async () => {
    const server = createTestServer()
    const first = await server.inject({
      method: 'POST',
      url: '/api/v1/theme-packages/education-admin-base/copies',
      payload: { baseVersion: '0.1.0', key: 'teaching-ops', name: '教研运营主题' },
    })
    expect(first.statusCode).toBe(201)

    const duplicate = await server.inject({
      method: 'POST',
      url: '/api/v1/theme-packages/education-admin-base/copies',
      payload: { baseVersion: '0.1.0', key: 'teaching-ops-backup', name: '  教研运营主题  ' },
    })

    expect(duplicate.statusCode).toBe(409)
    expect(duplicate.json()).toMatchObject({ code: 'THEME_PACKAGE_NAME_EXISTS' })
  })

  it('rejects a payload that changes a locked dependency', async () => {
    const server = createTestServer()
    const created = await server.inject({
      method: 'POST',
      url: '/api/v1/theme-packages/education-admin-base/drafts',
      payload: { baseVersion: '0.1.0' },
    })
    const { draftId } = created.json() as { draftId: string }
    const current = await server.inject({ method: 'GET', url: `/api/v1/theme-package-drafts/${draftId}` })
    const payload = current.json().payload as Record<string, unknown>

    const response = await server.inject({
      method: 'PATCH',
      url: `/api/v1/theme-package-drafts/${draftId}`,
      payload: {
        revision: 1,
        payload: { ...payload, iconMap: { assetKey: 'education-icons', version: '0.2.0' } },
      },
    })

    expect(response.statusCode).toBe(400)
    expect(response.json()).toMatchObject({ code: 'DRAFT_PAYLOAD_INVALID' })
  })

  it('rejects package draft PATCH requests with fields beyond revision and payload', async () => {
    const server = createTestServer()
    const created = await server.inject({
      method: 'POST',
      url: '/api/v1/theme-packages/education-admin-base/drafts',
      payload: { baseVersion: '0.1.0' },
    })
    const { draftId } = created.json() as { draftId: string }
    const current = await server.inject({ method: 'GET', url: `/api/v1/theme-package-drafts/${draftId}` })

    const response = await server.inject({
      method: 'PATCH',
      url: `/api/v1/theme-package-drafts/${draftId}`,
      payload: { revision: 1, payload: current.json().payload, ignored: true },
    })

    expect(response.statusCode).toBe(400)
    expect(response.json()).toMatchObject({ code: 'DRAFT_PAYLOAD_INVALID' })
  })

  it('saves a valid full package draft payload with optimistic revisions', async () => {
    const server = createTestServer()
    const created = await server.inject({
      method: 'POST',
      url: '/api/v1/theme-packages/education-admin-base/drafts',
      payload: { baseVersion: '0.1.0' },
    })
    const { draftId } = created.json() as { draftId: string }
    const current = await server.inject({ method: 'GET', url: `/api/v1/theme-package-drafts/${draftId}` })
    const payload = current.json().payload as {
      baseComponentOverrides: Record<string, Record<string, string | number>>
      theme: { components: { AppButton: { height: number } } }
    }
    const savedPayload = {
      ...payload,
      baseComponentOverrides: { AppButton: { height: 36 } },
      theme: {
        ...payload.theme,
        components: {
          ...payload.theme.components,
          AppButton: { ...payload.theme.components.AppButton, height: 36 },
        },
      },
    }

    const saved = await server.inject({
      method: 'PATCH',
      url: `/api/v1/theme-package-drafts/${draftId}`,
      payload: { revision: 1, payload: savedPayload },
    })
    expect(saved.statusCode).toBe(200)
    expect(saved.json()).toMatchObject({ revision: 2, payload: savedPayload })
    expect(saved.json().baseTheme.components.AppButton.height).toBe(32)
    expect(saved.json().payload.theme.components.AppButton.height).toBe(36)

    const conflict = await server.inject({
      method: 'PATCH',
      url: `/api/v1/theme-package-drafts/${draftId}`,
      payload: { revision: 1, payload: savedPayload },
    })
    expect(conflict.statusCode).toBe(409)
    expect(conflict.json()).toMatchObject({ code: 'DRAFT_REVISION_CONFLICT', details: { revision: 2 } })
  })
})
