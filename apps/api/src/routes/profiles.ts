import { randomUUID } from 'node:crypto'
import type { FastifyInstance } from 'fastify'
import type { DesignProfileManifest } from '../../../../packages/contracts/src/profile.js'
import type { AssetPlatformDatabase } from '../db/schema.js'
import {
  resolveProfileManifest,
  type ProfileAssetSelection,
  type ProfileSelection,
  type ProfileThemePackageSelection,
} from '../services/profile-resolver.js'

type ProfileRow = { id: string; name: string; profile_key: string }
type ProfileDraftRow = { manifest_json: string; revision: number; updated_at: string }
type ProfileVersionRow = { created_at: string; id: string; manifest_json: string; name: string; profile_id: string; profile_key: string; version: string }

export function registerProfileRoutes(server: FastifyInstance, db: AssetPlatformDatabase): void {
  server.get('/api/v1/profiles', () => {
    const rows = db.prepare(`
      SELECT design_profiles.id, design_profiles.name, design_profiles.profile_key,
        design_profile_versions.version, design_profile_versions.created_at, design_profile_versions.manifest_json
      FROM design_profiles
      LEFT JOIN design_profile_versions ON design_profile_versions.id = (
        SELECT id FROM design_profile_versions latest
        WHERE latest.profile_id = design_profiles.id AND latest.status = 'published'
        ORDER BY latest.created_at DESC, latest.version DESC LIMIT 1
      )
      ORDER BY design_profiles.profile_key
    `).all() as Array<ProfileRow & { created_at: string | null; manifest_json: string | null; version: string | null }>
    return {
      items: rows.map((row) => ({
        id: row.id,
        manifest: row.manifest_json ? JSON.parse(row.manifest_json) as DesignProfileManifest : null,
        name: row.name,
        profileKey: row.profile_key,
        status: row.version ? 'published' : 'draft',
        updatedAt: row.created_at,
        version: row.version,
      })),
    }
  })

  server.post('/api/v1/profiles', (request, reply) => {
    const body = (request.body ?? {}) as { name?: unknown; profileKey?: unknown }
    if (typeof body.name !== 'string' || !body.name.trim() || typeof body.profileKey !== 'string' || !/^[a-z][a-z0-9-]*$/.test(body.profileKey)) {
      return reply.code(422).send({ code: 'PROFILE_INVALID', message: 'A name and lowercase hyphenated Profile Key are required.' })
    }
    const name = body.name.trim()
    const profileKey = body.profileKey
    const profileId = `profile:${profileKey}`
    try {
      db.transaction(() => {
        db.prepare('INSERT INTO design_profiles (id, profile_key, name) VALUES (?, ?, ?)')
          .run(profileId, profileKey, name)
        db.prepare(`
          INSERT INTO design_profile_drafts (profile_id, manifest_json, updated_by)
          VALUES (?, ?, ?)
        `).run(profileId, JSON.stringify({ assets: [] }), actorId(request.headers['x-actor-id']))
      })()
    } catch {
      return reply.code(409).send({ code: 'PROFILE_KEY_EXISTS', message: 'Profile Key already exists.' })
    }
    return reply.code(201).send({ profileId, profileKey, revision: 1 })
  })

  server.get('/api/v1/profiles/:profileId/draft', (request, reply) => {
    const profile = findProfile(db, (request.params as { profileId: string }).profileId)
    if (!profile) return reply.code(404).send({ code: 'PROFILE_NOT_FOUND', message: 'Profile not found.' })
    const draft = findDraft(db, profile.id)!
    return draftResponse(profile, draft)
  })

  server.patch('/api/v1/profiles/:profileId/draft', (request, reply) => {
    const profile = findProfile(db, (request.params as { profileId: string }).profileId)
    if (!profile) return reply.code(404).send({ code: 'PROFILE_NOT_FOUND', message: 'Profile not found.' })
    const parsed = parseSelection(request.body)
    if (!parsed) {
      return reply.code(422).send({ code: 'PROFILE_DRAFT_INVALID', message: 'A complete Profile asset selection and revision are required.' })
    }
    const resolution = resolveProfileManifest(db, parsed.selection)
    if (!resolution.valid) return reply.code(422).send(resolution.error)
    const updated = db.prepare(`
      UPDATE design_profile_drafts
      SET manifest_json = ?, revision = revision + 1, updated_at = CURRENT_TIMESTAMP, updated_by = ?
      WHERE profile_id = ? AND revision = ?
    `).run(JSON.stringify(resolution.manifest), actorId(request.headers['x-actor-id']), profile.id, parsed.revision)
    if (updated.changes === 0) {
      const draft = findDraft(db, profile.id)!
      return reply.code(409).send({
        code: 'PROFILE_DRAFT_REVISION_CONFLICT',
        details: { revision: draft.revision },
        message: 'The Profile draft has changed. Reload it before saving again.',
      })
    }
    return draftResponse(profile, findDraft(db, profile.id)!)
  })

  server.post('/api/v1/profiles/:profileId/publish', (request, reply) => {
    const profile = findProfile(db, (request.params as { profileId: string }).profileId)
    if (!profile) return reply.code(404).send({ code: 'PROFILE_NOT_FOUND', message: 'Profile not found.' })
    const body = (request.body ?? {}) as { version?: unknown }
    const version = body.version
    if (typeof version !== 'string' || !isVersion(version)) {
      return reply.code(422).send({ code: 'VERSION_INVALID', message: 'Version must use the 0.x.y format.' })
    }
    const draft = findDraft(db, profile.id)!
    const manifest = JSON.parse(draft.manifest_json) as DesignProfileManifest
    if (!manifest.assets.length) {
      return reply.code(422).send({ code: 'PROFILE_DRAFT_INVALID', message: 'Select published asset versions before publishing.' })
    }
    const highest = db.prepare('SELECT version FROM design_profile_versions WHERE profile_id = ? AND status = \'published\'')
      .all(profile.id) as Array<{ version: string }>
    if (highest.some((candidate) => compareVersions(version, candidate.version) <= 0)) {
      return reply.code(409).send({ code: 'VERSION_NOT_GREATER', message: 'Version must be greater than the latest published version.' })
    }
    const versionId = `profile-version:${profile.profile_key}:${version}`
    db.transaction(() => {
      db.prepare(`
        INSERT INTO design_profile_versions (id, profile_id, version, status, manifest_json)
        VALUES (?, ?, ?, 'published', ?)
      `).run(versionId, profile.id, version, draft.manifest_json)
      db.prepare(`
        INSERT INTO audit_logs (id, actor_id, action, target_type, target_id, detail_json)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        `audit:${randomUUID()}`,
        actorId(request.headers['x-actor-id']),
        'design_profile_version.published',
        'design_profile_version',
        versionId,
        JSON.stringify({ profileId: profile.id, version }),
      )
    })()
    return reply.code(201).send({
      manifest,
      profileId: profile.id,
      profileKey: profile.profile_key,
      status: 'published',
      version,
    })
  })

  server.get('/api/v1/profiles/:profileKey/versions/:version', (request, reply) => {
    const { profileKey, version } = request.params as { profileKey: string; version: string }
    const row = db.prepare(`
      SELECT design_profile_versions.id, design_profile_versions.profile_id, design_profile_versions.version,
        design_profile_versions.created_at, design_profile_versions.manifest_json,
        design_profiles.profile_key, design_profiles.name
      FROM design_profile_versions
      JOIN design_profiles ON design_profiles.id = design_profile_versions.profile_id
      WHERE design_profiles.profile_key = ? AND design_profile_versions.version = ?
        AND design_profile_versions.status = 'published'
    `).get(profileKey, version) as ProfileVersionRow | undefined
    if (!row) return reply.code(404).send({ code: 'PROFILE_VERSION_NOT_FOUND', message: 'Published Profile version not found.' })
    return versionResponse(row)
  })

  server.patch('/api/v1/profiles/:profileKey/versions/:version', (_request, reply) => {
    return reply.code(405).send({ code: 'PROFILE_VERSION_IMMUTABLE', message: 'Published Profile manifests are immutable.' })
  })
}

function findProfile(db: AssetPlatformDatabase, profileId: string): ProfileRow | undefined {
  return db.prepare('SELECT id, name, profile_key FROM design_profiles WHERE id = ?').get(profileId) as ProfileRow | undefined
}

function findDraft(db: AssetPlatformDatabase, profileId: string): ProfileDraftRow | undefined {
  return db.prepare('SELECT manifest_json, revision, updated_at FROM design_profile_drafts WHERE profile_id = ?')
    .get(profileId) as ProfileDraftRow | undefined
}

function draftResponse(profile: ProfileRow, draft: ProfileDraftRow) {
  return {
    manifest: JSON.parse(draft.manifest_json) as DesignProfileManifest,
    profileId: profile.id,
    profileKey: profile.profile_key,
    revision: draft.revision,
    updatedAt: draft.updated_at,
  }
}

function versionResponse(row: ProfileVersionRow) {
  return {
    createdAt: row.created_at,
    manifest: JSON.parse(row.manifest_json) as DesignProfileManifest,
    name: row.name,
    profileId: row.profile_id,
    profileKey: row.profile_key,
    status: 'published',
    version: row.version,
  }
}

function parseSelection(body: unknown): { revision: number; selection: ProfileSelection } | undefined {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return undefined
  const values = body as Record<string, unknown>
  if (typeof values.revision !== 'number' || !Number.isInteger(values.revision)) return undefined

  if (hasExactFields(values, ['revision', 'themePackageVersionId'])) {
    if (typeof values.themePackageVersionId !== 'string') return undefined
    const selection: ProfileThemePackageSelection = { themePackageVersionId: values.themePackageVersionId }
    return { revision: values.revision, selection }
  }
  if (!hasExactFields(values, [
    'baseComponentVersionId',
    'iconMapVersionId',
    'patternVersionIds',
    'revision',
    'themeVersionId',
  ])) return undefined
  if (typeof values.baseComponentVersionId !== 'string'
    || typeof values.iconMapVersionId !== 'string'
    || typeof values.themeVersionId !== 'string'
    || !Array.isArray(values.patternVersionIds)
    || values.patternVersionIds.length === 0
    || !values.patternVersionIds.every((id) => typeof id === 'string')) return undefined
  const selection: ProfileAssetSelection = {
    baseComponentVersionId: values.baseComponentVersionId,
    iconMapVersionId: values.iconMapVersionId,
    patternVersionIds: values.patternVersionIds as string[],
    themeVersionId: values.themeVersionId,
  }
  return { revision: values.revision, selection }
}

function hasExactFields(body: Record<string, unknown>, fields: readonly string[]): boolean {
  return Object.keys(body).length === fields.length
    && fields.every((field) => Object.prototype.hasOwnProperty.call(body, field))
}

function isVersion(version: string): boolean {
  return /^0\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)
}

function compareVersions(left: string, right: string): number {
  const [leftMinor, leftPatch] = left.split('.').slice(1).map(Number)
  const [rightMinor, rightPatch] = right.split('.').slice(1).map(Number)
  return leftMinor - rightMinor || leftPatch - rightPatch
}

function actorId(actorHeader: string | string[] | undefined): string {
  return typeof actorHeader === 'string' && actorHeader.trim() ? actorHeader : 'demo-admin'
}
