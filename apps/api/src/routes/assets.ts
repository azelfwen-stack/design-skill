import type { FastifyInstance } from 'fastify'
import { randomUUID } from 'node:crypto'
import { normalizeThemePayload } from '../../../../packages/contracts/src/theme.js'
import type { AssetPlatformDatabase } from '../db/schema.js'

type AssetRow = {
  id: string
  type: string
  asset_key: string
  name: string
  latest_published_version: string | null
  latest_published_version_id: string | null
  last_updated: string | null
  latest_draft_id: string | null
  latest_draft_updated_at: string | null
  reference_count: number
  draft_count: number
}

type PublishedVersionRow = {
  id: string
  payload_json: string
  version: string
}

export function registerAssetRoutes(server: FastifyInstance, db: AssetPlatformDatabase): void {
  server.get('/api/v1/assets', (request) => {
    const query = request.query as { type?: string; status?: string }
    const filters: string[] = []
    const parameters: string[] = []

    if (query.type) {
      filters.push('assets.type = ?')
      parameters.push(query.type)
    }
    if (query.status && query.status !== 'published') {
      return { items: [] }
    }

    const whereClause = filters.length > 0 ? `WHERE ${filters.join(' AND ')}` : ''
    const items = db.prepare(`
      SELECT assets.id, assets.type, assets.asset_key, assets.name,
        (
          SELECT version
          FROM asset_versions
          WHERE asset_versions.asset_id = assets.id
            AND asset_versions.status = 'published'
          ORDER BY asset_versions.created_at DESC, asset_versions.version DESC
          LIMIT 1
        ) AS latest_published_version,
        (
          SELECT id
          FROM asset_versions
          WHERE asset_versions.asset_id = assets.id
            AND asset_versions.status = 'published'
          ORDER BY asset_versions.created_at DESC, asset_versions.version DESC
          LIMIT 1
        ) AS latest_published_version_id,
        (
          SELECT COUNT(*)
          FROM asset_drafts
          WHERE asset_drafts.asset_id = assets.id
        ) AS draft_count,
        (
          SELECT id
          FROM asset_drafts
          WHERE asset_drafts.asset_id = assets.id
          ORDER BY updated_at DESC, rowid DESC
          LIMIT 1
        ) AS latest_draft_id,
        (
          SELECT updated_at
          FROM asset_drafts
          WHERE asset_drafts.asset_id = assets.id
          ORDER BY updated_at DESC, rowid DESC
          LIMIT 1
        ) AS latest_draft_updated_at,
        COALESCE(
          (SELECT MAX(updated_at) FROM asset_drafts WHERE asset_drafts.asset_id = assets.id),
          (SELECT MAX(created_at) FROM asset_versions WHERE asset_versions.asset_id = assets.id)
        ) AS last_updated,
        (
          SELECT COUNT(*)
          FROM design_profile_versions
          WHERE design_profile_versions.status = 'published'
            AND design_profile_versions.manifest_json LIKE '%' || assets.id || '%'
        ) AS reference_count
      FROM assets
      ${whereClause}
      ORDER BY assets.asset_key
    `).all(...parameters) as AssetRow[]

    return {
      items: items.map((asset) => ({
        draftCount: asset.draft_count,
        id: asset.id,
        key: asset.asset_key,
        lastUpdated: asset.last_updated,
        latestDraftId: asset.latest_draft_id,
        latestDraftUpdatedAt: asset.latest_draft_updated_at,
        latestPublishedVersion: asset.latest_published_version,
        latestPublishedVersionId: asset.latest_published_version_id,
        name: asset.name,
        referenceCount: asset.reference_count,
        type: asset.type,
      })),
    }
  })

  server.post('/api/v1/assets/:assetId/drafts', (request, reply) => {
    const { assetId } = request.params as { assetId: string }
    const body = (request.body ?? {}) as { baseVersion?: string }
    const asset = db.prepare('SELECT id, asset_key, type FROM assets WHERE id = ?')
      .get(assetId) as { id: string; asset_key: string; type: string } | undefined

    if (!asset) {
      return reply.code(404).send({ code: 'ASSET_NOT_FOUND', message: 'Asset not found.' })
    }
    if (!isEditableAsset(asset)) {
      return reply.code(422).send({
        code: 'ASSET_NOT_EDITABLE',
        message: 'Only the education-light theme and @org/ui-vue component package can be edited in phase one.',
      })
    }
    if (!body.baseVersion || body.baseVersion === 'latest') {
      return reply.code(422).send({
        code: 'BASE_VERSION_REQUIRED',
        message: 'An exact published base version is required.',
      })
    }

    const baseVersion = db.prepare(`
      SELECT id, version, payload_json
      FROM asset_versions
      WHERE asset_id = ? AND version = ? AND status = 'published'
    `).get(assetId, body.baseVersion) as PublishedVersionRow | undefined

    if (!baseVersion) {
      return reply.code(404).send({
        code: 'PUBLISHED_BASE_VERSION_NOT_FOUND',
        message: 'The requested published base version was not found.',
      })
    }

    const draftId = `draft:${randomUUID()}`
    const draftPayload = asset.asset_key === 'education-light' && asset.type === 'theme'
      ? JSON.stringify(normalizeThemePayload(JSON.parse(baseVersion.payload_json) as unknown))
      : baseVersion.payload_json
    db.prepare(`
      INSERT INTO asset_drafts (id, asset_id, base_version_id, payload_json, updated_by)
      VALUES (?, ?, ?, ?, ?)
    `).run(draftId, assetId, baseVersion.id, draftPayload, actorId(request.headers['x-actor-id']))

    return reply.code(201).send({ draftId, revision: 1 })
  })
}

function isEditableAsset(asset: { asset_key: string; type: string }): boolean {
  return (asset.asset_key === 'education-light' && asset.type === 'theme')
    || (asset.asset_key === '@org/ui-vue' && asset.type === 'base_component')
}

function actorId(actorHeader: string | string[] | undefined): string {
  return typeof actorHeader === 'string' && actorHeader.trim() ? actorHeader : 'demo-admin'
}
