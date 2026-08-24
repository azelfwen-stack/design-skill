import { randomUUID } from 'node:crypto'
import { validateComponentPackagePayload } from '../../../../packages/contracts/src/components.js'
import { validateThemePayload } from '../../../../packages/contracts/src/theme.js'
import type { AssetPlatformDatabase } from '../db/schema.js'

type DraftForPublish = {
  asset_id: string
  asset_key: string
  asset_type: string
  base_version_id: string | null
  base_version: string | null
  draft_id: string
  payload_json: string
}

type PublishedVersion = { version: string }

type PublishFailure = {
  code: string
  details?: Record<string, unknown>
  message: string
  statusCode: number
}

type PublishSuccess = {
  assetId: string
  assetKey: string
  version: string
}

export type DraftValidationResult =
  | { valid: true }
  | { valid: false; error: PublishFailure }

export type PublishResult =
  | { published: PublishSuccess }
  | { error: PublishFailure }

export function validateDraftForPublish(
  db: AssetPlatformDatabase,
  draftId: string,
): DraftValidationResult {
  const draft = findDraftForPublish(db, draftId)
  if (!draft) return { valid: false, error: draftNotFound() }
  return validateDraft(draft)
}

export function publishDraft(
  db: AssetPlatformDatabase,
  draftId: string,
  version: unknown,
  actorId: string,
): PublishResult {
  const publish = db.transaction((): PublishResult => {
    const draft = findDraftForPublish(db, draftId)
    if (!draft) return { error: draftNotFound() }

    const validation = validateDraft(draft)
    if (!validation.valid) return { error: validation.error }

    if (typeof version !== 'string' || !isThemeVersion(version)) {
      return {
        error: {
          code: 'VERSION_INVALID',
          message: 'Version must use the 0.x.y format.',
          statusCode: 422,
        },
      }
    }

    const highestPublished = getHighestPublishedVersion(db, draft.asset_id)
    if (highestPublished && compareThemeVersions(version, highestPublished.version) <= 0) {
      return {
        error: {
          code: 'VERSION_NOT_GREATER',
          message: `Version must be greater than the latest published version ${highestPublished.version}.`,
          details: { latestVersion: highestPublished.version },
          statusCode: 409,
        },
      }
    }

    const versionId = `asset-version:${draft.asset_key}:${version}`
    db.prepare(`
      INSERT INTO asset_versions
        (id, asset_id, version, status, payload_json, base_version_id, created_by)
      VALUES (?, ?, ?, 'published', ?, ?, ?)
    `).run(versionId, draft.asset_id, version, draft.payload_json, draft.base_version_id, actorId)

    db.prepare(`
      INSERT INTO audit_logs (id, actor_id, action, target_type, target_id, detail_json)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      `audit:${randomUUID()}`,
      actorId,
      'asset_version.published',
      'asset_version',
      versionId,
      JSON.stringify({ assetId: draft.asset_id, baseVersion: draft.base_version, version }),
    )

    return { published: { assetId: draft.asset_id, assetKey: draft.asset_key, version } }
  })

  return publish()
}

function findDraftForPublish(db: AssetPlatformDatabase, draftId: string): DraftForPublish | undefined {
  return db.prepare(`
    SELECT asset_drafts.id AS draft_id, asset_drafts.asset_id, asset_drafts.base_version_id,
      asset_drafts.payload_json, assets.asset_key, assets.type AS asset_type,
      asset_versions.version AS base_version
    FROM asset_drafts
    JOIN assets ON assets.id = asset_drafts.asset_id
    LEFT JOIN asset_versions
      ON asset_versions.id = asset_drafts.base_version_id
      AND asset_versions.status = 'published'
    WHERE asset_drafts.id = ?
  `).get(draftId) as DraftForPublish | undefined
}

function validateDraft(draft: DraftForPublish): DraftValidationResult {
  if (!draft.base_version_id || !draft.base_version) {
    return {
      valid: false,
      error: {
        code: 'BASE_VERSION_REQUIRED',
        message: 'An exact published base version is required before publishing.',
        statusCode: 422,
      },
    }
  }
  if (draft.asset_type === 'base_component' && draft.asset_key === '@org/ui-vue') {
    const payload = parsePayload(draft.payload_json)
    const errors = payload ? validateComponentPackagePayload({ componentOverrides: payload.componentOverrides }) : ['payload is invalid.']
    if (errors.length > 0) {
      return {
        valid: false,
        error: {
          code: 'COMPONENT_OVERRIDE_INVALID',
          message: 'Component overrides must use declared editable schema fields and ranges.',
          details: { errors },
          statusCode: 422,
        },
      }
    }
    return { valid: true }
  }
  if (draft.asset_type !== 'theme' || draft.asset_key !== 'education-light') {
    return {
      valid: false,
      error: {
        code: 'ASSET_NOT_EDITABLE',
        message: 'Only the education-light theme can be published in phase one.',
        statusCode: 422,
      },
    }
  }

  const tokenValidation = validateThemePayload(parsePayload(draft.payload_json))
  if (!tokenValidation.valid) {
    return {
      valid: false,
      error: {
        code: 'DRAFT_PAYLOAD_INVALID',
        message: 'Draft payload contains unsupported or invalid Theme values.',
        details: { fields: tokenValidation.errors },
        statusCode: 422,
      },
    }
  }
  return { valid: true }
}

function parsePayload(value: string): Record<string, unknown> | undefined {
  try {
    const payload = JSON.parse(value) as unknown
    return payload && typeof payload === 'object' && !Array.isArray(payload)
      ? payload as Record<string, unknown>
      : undefined
  } catch {
    return undefined
  }
}

function getHighestPublishedVersion(db: AssetPlatformDatabase, assetId: string): PublishedVersion | undefined {
  const versions = db.prepare(`
    SELECT version FROM asset_versions
    WHERE asset_id = ? AND status = 'published'
  `).all(assetId) as PublishedVersion[]
  return versions.reduce<PublishedVersion | undefined>((highest, candidate) => {
    return !highest || compareThemeVersions(candidate.version, highest.version) > 0 ? candidate : highest
  }, undefined)
}

function isThemeVersion(version: string): boolean {
  return /^0\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)
}

function compareThemeVersions(left: string, right: string): number {
  const [leftMinor, leftPatch] = left.split('.').slice(1).map(Number)
  const [rightMinor, rightPatch] = right.split('.').slice(1).map(Number)
  return leftMinor - rightMinor || leftPatch - rightPatch
}

function draftNotFound(): PublishFailure {
  return { code: 'DRAFT_NOT_FOUND', message: 'Draft not found.', statusCode: 404 }
}
