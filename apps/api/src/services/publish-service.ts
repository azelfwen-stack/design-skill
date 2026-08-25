import { randomUUID } from 'node:crypto'
import { validateComponentPackagePayload } from '../../../../packages/contracts/src/components.js'
import { validateThemePayload } from '../../../../packages/contracts/src/theme.js'
import {
  type ThemePackageDraftPayload,
  type ThemePackageManifest,
  validateThemePackageDraftPayload,
} from '../../../../packages/contracts/src/theme-package.js'
import type { AssetPlatformDatabase } from '../db/schema.js'

type AssetDraftForPublish = {
  asset_id: string
  asset_key: string
  asset_type: string
  base_version_id: string | null
  base_version: string | null
  draft_id: string
  payload_json: string
}

type ThemePackageDraftForPublish = {
  base_manifest_json: string
  base_version: string
  base_version_id: string
  draft_id: string
  payload_json: string
  theme_key: string
  theme_package_id: string
}

type DraftForPublish =
  | { kind: 'asset'; value: AssetDraftForPublish }
  | { kind: 'theme_package'; value: ThemePackageDraftForPublish }

type PublishedVersion = { version: string }

type PublishFailure = {
  code: string
  details?: Record<string, unknown>
  message: string
  statusCode: number
}

type PublishSuccess = {
  assetId?: string
  assetKey?: string
  manifest?: ThemePackageManifest
  themeKey?: string
  themePackageId?: string
  themePackageVersionId?: string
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

    const highestPublished = draft.kind === 'asset'
      ? getHighestPublishedAssetVersion(db, draft.value.asset_id)
      : getHighestPublishedThemePackageVersion(db, draft.value.theme_package_id)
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

    return draft.kind === 'asset'
      ? publishAssetDraft(db, draft.value, version, actorId)
      : publishThemePackageDraft(db, draft.value, version, actorId)
  })

  return publish()
}

function findDraftForPublish(db: AssetPlatformDatabase, draftId: string): DraftForPublish | undefined {
  const assetDraft = db.prepare(`
    SELECT asset_drafts.id AS draft_id, asset_drafts.asset_id, asset_drafts.base_version_id,
      asset_drafts.payload_json, assets.asset_key, assets.type AS asset_type,
      asset_versions.version AS base_version
    FROM asset_drafts
    JOIN assets ON assets.id = asset_drafts.asset_id
    LEFT JOIN asset_versions
      ON asset_versions.id = asset_drafts.base_version_id
      AND asset_versions.status = 'published'
    WHERE asset_drafts.id = ?
  `).get(draftId) as AssetDraftForPublish | undefined
  if (assetDraft) return { kind: 'asset', value: assetDraft }

  const themePackageDraft = db.prepare(`
    SELECT theme_package_drafts.id AS draft_id, theme_package_drafts.theme_package_id,
      theme_package_drafts.base_version_id, theme_package_drafts.payload_json,
      theme_packages.theme_key, theme_package_versions.version AS base_version,
      theme_package_versions.manifest_json AS base_manifest_json
    FROM theme_package_drafts
    JOIN theme_packages ON theme_packages.id = theme_package_drafts.theme_package_id
    JOIN theme_package_versions
      ON theme_package_versions.id = theme_package_drafts.base_version_id
      AND theme_package_versions.status = 'published'
    WHERE theme_package_drafts.id = ?
  `).get(draftId) as ThemePackageDraftForPublish | undefined
  return themePackageDraft ? { kind: 'theme_package', value: themePackageDraft } : undefined
}

function validateDraft(draft: DraftForPublish): DraftValidationResult {
  if (draft.kind === 'theme_package') return validateThemePackageDraft(draft.value)
  return validateAssetDraft(draft.value)
}

function validateAssetDraft(draft: AssetDraftForPublish): DraftValidationResult {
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

function validateThemePackageDraft(draft: ThemePackageDraftForPublish): DraftValidationResult {
  const payload = parsePayload(draft.payload_json)
  const baseManifest = parsePayload(draft.base_manifest_json)
  const validation = validateThemePackageDraftPayload(payload, baseManifest)
  if (!validation.valid || !payload) {
    return {
      valid: false,
      error: {
        code: 'DRAFT_PAYLOAD_INVALID',
        message: 'Theme package draft payload is invalid.',
        details: { fields: validation.errors },
        statusCode: 422,
      },
    }
  }
  const componentErrors = validateComponentPackagePayload({
    componentOverrides: payload.baseComponentOverrides,
  })
  if (componentErrors.length > 0) {
    return {
      valid: false,
      error: {
        code: 'COMPONENT_OVERRIDE_INVALID',
        message: 'Component overrides must use declared editable schema fields and ranges.',
        details: { errors: componentErrors },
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

function getHighestPublishedAssetVersion(db: AssetPlatformDatabase, assetId: string): PublishedVersion | undefined {
  const versions = db.prepare(`
    SELECT version FROM asset_versions
    WHERE asset_id = ? AND status = 'published'
  `).all(assetId) as PublishedVersion[]
  return versions.reduce<PublishedVersion | undefined>((highest, candidate) => {
    return !highest || compareThemeVersions(candidate.version, highest.version) > 0 ? candidate : highest
  }, undefined)
}

function getHighestPublishedThemePackageVersion(
  db: AssetPlatformDatabase,
  themePackageId: string,
): PublishedVersion | undefined {
  const versions = db.prepare(`
    SELECT version FROM theme_package_versions
    WHERE theme_package_id = ? AND status = 'published'
  `).all(themePackageId) as PublishedVersion[]
  return highestVersion(versions)
}

function highestVersion(versions: PublishedVersion[]): PublishedVersion | undefined {
  return versions.reduce<PublishedVersion | undefined>((highest, candidate) => {
    return !highest || compareThemeVersions(candidate.version, highest.version) > 0 ? candidate : highest
  }, undefined)
}

function publishAssetDraft(
  db: AssetPlatformDatabase,
  draft: AssetDraftForPublish,
  version: string,
  actorId: string,
): PublishResult {
  const versionId = `asset-version:${draft.asset_key}:${version}`
  db.prepare(`
    INSERT INTO asset_versions
      (id, asset_id, version, status, payload_json, base_version_id, created_by)
    VALUES (?, ?, ?, 'published', ?, ?, ?)
  `).run(versionId, draft.asset_id, version, draft.payload_json, draft.base_version_id, actorId)
  writeAuditLog(db, actorId, 'asset_version.published', 'asset_version', versionId, {
    assetId: draft.asset_id,
    baseVersion: draft.base_version,
    version,
  })
  return { published: { assetId: draft.asset_id, assetKey: draft.asset_key, version } }
}

function publishThemePackageDraft(
  db: AssetPlatformDatabase,
  draft: ThemePackageDraftForPublish,
  version: string,
  actorId: string,
): PublishResult {
  const payload = JSON.parse(draft.payload_json) as ThemePackageDraftPayload
  const manifest: ThemePackageManifest = {
    baseComponent: payload.baseComponent,
    baseComponentOverrides: payload.baseComponentOverrides,
    iconMap: payload.iconMap,
    pagePattern: payload.pagePattern,
    theme: payload.theme,
  }
  const versionId = `theme-package-version:${draft.theme_key}:${version}`
  db.prepare(`
    INSERT INTO theme_package_versions
      (id, theme_package_id, version, status, manifest_json, base_version_id, created_by)
    VALUES (?, ?, ?, 'published', ?, ?, ?)
  `).run(versionId, draft.theme_package_id, version, JSON.stringify(manifest), draft.base_version_id, actorId)
  writeAuditLog(db, actorId, 'theme_package_version.published', 'theme_package_version', versionId, {
    baseVersion: draft.base_version,
    themePackageId: draft.theme_package_id,
    version,
  })
  return {
    published: {
      manifest,
      themeKey: draft.theme_key,
      themePackageId: draft.theme_package_id,
      themePackageVersionId: versionId,
      version,
    },
  }
}

function writeAuditLog(
  db: AssetPlatformDatabase,
  actorId: string,
  action: string,
  targetType: string,
  targetId: string,
  detail: Record<string, unknown>,
): void {
  db.prepare(`
    INSERT INTO audit_logs (id, actor_id, action, target_type, target_id, detail_json)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(`audit:${randomUUID()}`, actorId, action, targetType, targetId, JSON.stringify(detail))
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
