import { randomUUID } from 'node:crypto'
import type { FastifyInstance } from 'fastify'
import {
  type ThemePackageDependency,
  type ThemePackageDraftPayload,
  type ThemePackageManifest,
  validateThemePackageDraftPayload,
} from '../../../../packages/contracts/src/theme-package.js'
import type { AssetPlatformDatabase } from '../db/schema.js'

type ThemePackageRow = {
  id: string
  theme_key: string
  name: string
  is_base: number
  source_theme_key: string | null
  source_theme_version: string | null
  latest_published_version: string | null
  latest_published_version_id: string | null
  latest_manifest_json: string | null
  latest_draft_id: string | null
  latest_draft_payload_json: string | null
  draft_count: number
  last_updated: string | null
  reference_count: number
}

type ThemePackageVersionRow = {
  id: string
  manifest_json: string
  version: string
}

type ThemePackageDraftRow = {
  draft_id: string
  theme_package_id: string
  theme_key: string
  theme_name: string
  is_base: number
  source_theme_key: string | null
  source_theme_version: string | null
  base_version: string
  base_manifest_json: string
  payload_json: string
  revision: number
  updated_at: string
}

export function registerThemePackageRoutes(server: FastifyInstance, db: AssetPlatformDatabase): void {
  server.get('/api/v1/theme-packages', (request) => {
    const { scope } = request.query as { scope?: string }
    const baseOnly = scope === 'base'
    const rows = db.prepare(`
      SELECT theme_packages.id, theme_packages.theme_key, theme_packages.name, theme_packages.is_base,
        theme_packages.source_theme_key, theme_packages.source_theme_version,
        (
          SELECT version FROM theme_package_versions latest
          WHERE latest.theme_package_id = theme_packages.id AND latest.status = 'published'
          ORDER BY latest.created_at DESC, latest.version DESC LIMIT 1
        ) AS latest_published_version,
        (
          SELECT id FROM theme_package_versions latest
          WHERE latest.theme_package_id = theme_packages.id AND latest.status = 'published'
          ORDER BY latest.created_at DESC, latest.version DESC LIMIT 1
        ) AS latest_published_version_id,
        (
          SELECT manifest_json FROM theme_package_versions latest
          WHERE latest.theme_package_id = theme_packages.id AND latest.status = 'published'
          ORDER BY latest.created_at DESC, latest.version DESC LIMIT 1
        ) AS latest_manifest_json,
        (
          SELECT id FROM theme_package_drafts latest
          WHERE latest.theme_package_id = theme_packages.id
          ORDER BY latest.updated_at DESC, latest.rowid DESC LIMIT 1
        ) AS latest_draft_id,
        (
          SELECT payload_json FROM theme_package_drafts latest
          WHERE latest.theme_package_id = theme_packages.id
          ORDER BY latest.updated_at DESC, latest.rowid DESC LIMIT 1
        ) AS latest_draft_payload_json,
        (SELECT COUNT(*) FROM theme_package_drafts WHERE theme_package_id = theme_packages.id) AS draft_count,
        COALESCE(
          (SELECT MAX(updated_at) FROM theme_package_drafts WHERE theme_package_id = theme_packages.id),
          (SELECT MAX(created_at) FROM theme_package_versions WHERE theme_package_id = theme_packages.id)
        ) AS last_updated,
        (
          SELECT COUNT(*) FROM design_profile_versions
          WHERE design_profile_versions.status = 'published'
            AND EXISTS (
              SELECT 1 FROM theme_package_versions referenced
              WHERE referenced.theme_package_id = theme_packages.id
                AND design_profile_versions.manifest_json LIKE '%' || referenced.id || '%'
            )
        ) AS reference_count
      FROM theme_packages
      ${baseOnly ? 'WHERE theme_packages.is_base = 1' : ''}
      ORDER BY theme_packages.theme_key
    `).all() as ThemePackageRow[]

    return { items: rows.map(toThemePackageSummary) }
  })

  server.post('/api/v1/theme-packages/:themeKey/drafts', (request, reply) => {
    const { themeKey } = request.params as { themeKey: string }
    const themePackage = findThemePackage(db, themeKey)
    if (!themePackage) return reply.code(404).send({ code: 'THEME_PACKAGE_NOT_FOUND', message: 'Theme package not found.' })

    const body = (request.body ?? {}) as Record<string, unknown>
    if (!hasExactFields(body, ['baseVersion'])) return reply.code(422).send(baseVersionRequired())
    const baseVersion = readBaseVersion(body)
    if (!baseVersion) return reply.code(422).send(baseVersionRequired())

    const base = findPublishedVersion(db, themePackage.id, baseVersion)
    if (!base) return reply.code(404).send(publishedBaseNotFound())

    const draftId = createDraft(db, themePackage.id, base, actorId(request.headers['x-actor-id']))
    return reply.code(201).send({ draftId, revision: 1 })
  })

  server.post('/api/v1/theme-packages/:themeKey/copies', (request, reply) => {
    const { themeKey } = request.params as { themeKey: string }
    const source = findThemePackage(db, themeKey)
    if (!source) return reply.code(404).send({ code: 'THEME_PACKAGE_NOT_FOUND', message: 'Theme package not found.' })

    const body = (request.body ?? {}) as Record<string, unknown>
    if (!hasExactFields(body, ['baseVersion', 'key', 'name'])) {
      return reply.code(422).send({
        code: 'THEME_PACKAGE_INVALID',
        message: 'A nonblank name and lowercase hyphenated Theme Key are required.',
      })
    }
    const baseVersion = readBaseVersion(body)
    if (!baseVersion) return reply.code(422).send(baseVersionRequired())
    const sourceVersion = findPublishedVersion(db, source.id, baseVersion)
    if (!sourceVersion) return reply.code(404).send(publishedBaseNotFound())
    const key = body.key
    const name = body.name
    if (typeof key !== 'string' || !/^[a-z][a-z0-9-]*$/.test(key)
      || typeof name !== 'string' || !name.trim()) {
      return reply.code(422).send({
        code: 'THEME_PACKAGE_INVALID',
        message: 'A nonblank name and lowercase hyphenated Theme Key are required.',
      })
    }
    const normalizedName = name.trim()
    const existing = db.prepare('SELECT theme_key FROM theme_packages WHERE theme_key = ? OR name = ? LIMIT 1')
      .get(key, normalizedName) as { theme_key: string } | undefined
    if (existing) {
      const duplicateKey = existing.theme_key === key
      return reply.code(409).send({
        code: duplicateKey ? 'THEME_PACKAGE_KEY_EXISTS' : 'THEME_PACKAGE_NAME_EXISTS',
        message: duplicateKey ? 'Theme Package Key already exists.' : 'Theme Package name already exists.',
      })
    }

    const themeId = `theme-package:${key}`
    const draftId = `theme-package-draft:${randomUUID()}`
    try {
      db.transaction(() => {
        db.prepare(`
          INSERT INTO theme_packages
            (id, theme_key, name, is_base, source_theme_key, source_theme_version)
          VALUES (?, ?, ?, 0, ?, ?)
        `).run(themeId, key, normalizedName, source.theme_key, sourceVersion.version)
        insertDraft(db, draftId, themeId, sourceVersion, actorId(request.headers['x-actor-id']))
      })()
    } catch {
      return reply.code(409).send({ code: 'THEME_PACKAGE_KEY_EXISTS', message: 'Theme Package Key already exists.' })
    }

    return reply.code(201).send({
      themeKey: key,
      draftId,
      revision: 1,
      sourceThemeKey: source.theme_key,
      sourceThemeVersion: sourceVersion.version,
    })
  })

  server.get('/api/v1/theme-package-drafts/:draftId', (request, reply) => {
    const { draftId } = request.params as { draftId: string }
    const draft = findDraft(db, draftId)
    if (!draft) return reply.code(404).send({ code: 'DRAFT_NOT_FOUND', message: 'Draft not found.' })
    return toDraftResponse(draft)
  })

  server.patch('/api/v1/theme-package-drafts/:draftId', (request, reply) => {
    const { draftId } = request.params as { draftId: string }
    const draft = findDraft(db, draftId)
    if (!draft) return reply.code(404).send({ code: 'DRAFT_NOT_FOUND', message: 'Draft not found.' })

    const body = (request.body ?? {}) as { payload?: unknown; revision?: unknown }
    if (!hasExactFields(body, ['revision', 'payload'])
      || !Number.isInteger(body.revision) || !body.payload || Array.isArray(body.payload)) {
      return reply.code(400).send(draftPayloadInvalid('A complete Theme package draft payload and integer revision are required.'))
    }
    const validation = validateThemePackageDraftPayload(body.payload, JSON.parse(draft.base_manifest_json) as ThemePackageManifest)
    if (!validation.valid) {
      return reply.code(400).send({
        ...draftPayloadInvalid('Theme package draft payload is invalid.'),
        details: { fields: validation.errors },
      })
    }

    const saved = db.prepare(`
      UPDATE theme_package_drafts
      SET payload_json = ?, revision = revision + 1, updated_at = CURRENT_TIMESTAMP, updated_by = ?
      WHERE id = ? AND revision = ?
    `).run(
      JSON.stringify(body.payload as ThemePackageDraftPayload),
      actorId(request.headers['x-actor-id']),
      draftId,
      body.revision,
    )
    if (saved.changes === 0) {
      const existing = findDraft(db, draftId)
      if (!existing) return reply.code(404).send({ code: 'DRAFT_NOT_FOUND', message: 'Draft not found.' })
      return reply.code(409).send({
        code: 'DRAFT_REVISION_CONFLICT',
        message: 'The draft has changed. Reload it before saving again.',
        details: { revision: existing.revision },
      })
    }

    return toDraftResponse(findDraft(db, draftId)!)
  })
}

function toThemePackageSummary(row: ThemePackageRow) {
  const packagePayload = JSON.parse(row.latest_manifest_json ?? row.latest_draft_payload_json ?? 'null') as ThemePackageManifest | null
  return {
    id: row.id,
    key: row.theme_key,
    name: row.name,
    isBase: row.is_base === 1,
    sourceThemeKey: row.source_theme_key,
    sourceThemeVersion: row.source_theme_version,
    latestPublishedVersion: row.latest_published_version,
    latestPublishedVersionId: row.latest_published_version_id,
    latestDraftId: row.latest_draft_id,
    draftCount: row.draft_count,
    lastUpdated: row.last_updated,
    referenceCount: row.reference_count,
    baseComponent: packagePayload?.baseComponent ?? null,
    iconMap: packagePayload?.iconMap ?? null,
    pagePattern: packagePayload?.pagePattern ?? null,
  }
}

function findThemePackage(db: AssetPlatformDatabase, themeKey: string): Pick<ThemePackageRow, 'id' | 'theme_key'> | undefined {
  return db.prepare('SELECT id, theme_key FROM theme_packages WHERE theme_key = ?')
    .get(themeKey) as Pick<ThemePackageRow, 'id' | 'theme_key'> | undefined
}

function findPublishedVersion(
  db: AssetPlatformDatabase,
  themePackageId: string,
  version: string,
): ThemePackageVersionRow | undefined {
  return db.prepare(`
    SELECT id, manifest_json, version FROM theme_package_versions
    WHERE theme_package_id = ? AND version = ? AND status = 'published'
  `).get(themePackageId, version) as ThemePackageVersionRow | undefined
}

function createDraft(
  db: AssetPlatformDatabase,
  themePackageId: string,
  base: ThemePackageVersionRow,
  actor: string,
): string {
  const draftId = `theme-package-draft:${randomUUID()}`
  insertDraft(db, draftId, themePackageId, base, actor)
  return draftId
}

function insertDraft(
  db: AssetPlatformDatabase,
  draftId: string,
  themePackageId: string,
  base: ThemePackageVersionRow,
  actor: string,
): void {
  const manifest = JSON.parse(base.manifest_json) as ThemePackageManifest
  const payload: ThemePackageDraftPayload = {
    ...manifest,
    baseComponentOverrides: manifest.baseComponentOverrides ?? {},
  }
  db.prepare(`
    INSERT INTO theme_package_drafts (id, theme_package_id, base_version_id, payload_json, updated_by)
    VALUES (?, ?, ?, ?, ?)
  `).run(draftId, themePackageId, base.id, JSON.stringify(payload), actor)
}

function findDraft(db: AssetPlatformDatabase, draftId: string): ThemePackageDraftRow | undefined {
  return db.prepare(`
    SELECT theme_package_drafts.id AS draft_id, theme_package_drafts.theme_package_id,
      theme_packages.theme_key, theme_packages.name AS theme_name, theme_packages.is_base,
      theme_packages.source_theme_key, theme_packages.source_theme_version,
      theme_package_versions.version AS base_version,
      theme_package_versions.manifest_json AS base_manifest_json,
      theme_package_drafts.payload_json, theme_package_drafts.revision, theme_package_drafts.updated_at
    FROM theme_package_drafts
    JOIN theme_packages ON theme_packages.id = theme_package_drafts.theme_package_id
    JOIN theme_package_versions ON theme_package_versions.id = theme_package_drafts.base_version_id
    WHERE theme_package_drafts.id = ?
  `).get(draftId) as ThemePackageDraftRow | undefined
}

function toDraftResponse(draft: ThemePackageDraftRow) {
  const baseManifest = JSON.parse(draft.base_manifest_json) as ThemePackageManifest
  const payload = JSON.parse(draft.payload_json) as ThemePackageDraftPayload
  return {
    baseTheme: baseManifest.theme,
    draftId: draft.draft_id,
    themePackageId: draft.theme_package_id,
    themeKey: draft.theme_key,
    themeName: draft.theme_name,
    isBase: draft.is_base === 1,
    sourceThemeKey: draft.source_theme_key,
    sourceThemeVersion: draft.source_theme_version,
    baseVersion: draft.base_version,
    payload,
    revision: draft.revision,
    updatedAt: draft.updated_at,
    dependencies: dependenciesFromPayload(payload),
  }
}

function dependenciesFromPayload(payload: ThemePackageDraftPayload): Record<'baseComponent' | 'iconMap' | 'pagePattern', ThemePackageDependency> {
  return {
    baseComponent: payload.baseComponent,
    iconMap: payload.iconMap,
    pagePattern: payload.pagePattern,
  }
}

function readBaseVersion(body: unknown): string | undefined {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return undefined
  const value = (body as { baseVersion?: unknown }).baseVersion
  return typeof value === 'string' && value && value !== 'latest' ? value : undefined
}

function baseVersionRequired() {
  return { code: 'BASE_VERSION_REQUIRED', message: 'An exact published base version is required.' }
}

function publishedBaseNotFound() {
  return { code: 'PUBLISHED_BASE_VERSION_NOT_FOUND', message: 'The requested published base version was not found.' }
}

function draftPayloadInvalid(message: string) {
  return { code: 'DRAFT_PAYLOAD_INVALID', message }
}

function hasExactFields(body: Record<string, unknown>, fields: readonly string[]): boolean {
  return Object.keys(body).length === fields.length
    && fields.every((field) => Object.prototype.hasOwnProperty.call(body, field))
}

function actorId(actorHeader: string | string[] | undefined): string {
  return typeof actorHeader === 'string' && actorHeader.trim() ? actorHeader : 'demo-admin'
}
