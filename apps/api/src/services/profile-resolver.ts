import type { DesignProfileManifest } from '../../../../packages/contracts/src/profile.js'
import {
  type ThemePackageDependency,
  type ThemePackageManifest,
  validateThemePackageManifest,
} from '../../../../packages/contracts/src/theme-package.js'
import type { AssetPlatformDatabase } from '../db/schema.js'

export type ProfileAssetSelection = {
  baseComponentVersionId: string
  iconMapVersionId: string
  patternVersionIds: string[]
  themeVersionId: string
}

export type ProfileThemePackageSelection = {
  themePackageVersionId: string
}

export type ProfileSelection = ProfileAssetSelection | ProfileThemePackageSelection

type PackageProfileManifest = DesignProfileManifest & {
  themePackageVersionId: string
}

type AssetVersionRow = {
  asset_key: string
  id: string
  type: string
  version: string
}

type ThemePackageVersionRow = {
  id: string
  manifest_json: string
}

export type ProfileResolution =
  | { manifest: DesignProfileManifest; valid: true }
  | { valid: false; error: { code: string; message: string } }

export function resolveProfileManifest(
  db: AssetPlatformDatabase,
  selection: ProfileSelection,
): ProfileResolution {
  if ('themePackageVersionId' in selection) return resolveThemePackageProfile(db, selection)
  return resolveLegacyProfile(db, selection)
}

function resolveLegacyProfile(
  db: AssetPlatformDatabase,
  selection: ProfileAssetSelection,
): ProfileResolution {
  const versionIds = [
    selection.baseComponentVersionId,
    selection.iconMapVersionId,
    selection.themeVersionId,
    ...selection.patternVersionIds,
  ]
  if (!versionIds.every((id) => typeof id === 'string' && id.trim()) || new Set(versionIds).size !== versionIds.length) {
    return { valid: false, error: invalidPublishedAssetVersion() }
  }

  const rows = versionIds.map((id) => db.prepare(`
    SELECT asset_versions.id, asset_versions.version, assets.asset_key, assets.type
    FROM asset_versions
    JOIN assets ON assets.id = asset_versions.asset_id
    WHERE asset_versions.id = ? AND asset_versions.status = 'published'
  `).get(id) as AssetVersionRow | undefined)
  if (rows.some((row) => !row)) return { valid: false, error: invalidPublishedAssetVersion() }

  const [base, icons, theme, ...patterns] = rows as AssetVersionRow[]
  if (base.type !== 'base_component' || base.asset_key !== '@org/ui-vue') {
    return {
      valid: false,
      error: {
        code: 'BASELINE_INCOMPATIBLE',
        message: 'Profiles must use a published @org/ui-vue component package.',
      },
    }
  }
  if (theme.type !== 'theme' || icons.type !== 'icon_map' || patterns.some((pattern) => pattern.type !== 'pattern')) {
    return { valid: false, error: invalidPublishedAssetVersion() }
  }

  return {
    valid: true,
    manifest: {
      assets: [base, icons, theme, ...patterns].map((asset) => ({
        assetKey: asset.asset_key,
        assetVersionId: asset.id,
        version: asset.version,
      })),
    },
  }
}

function resolveThemePackageProfile(
  db: AssetPlatformDatabase,
  selection: ProfileThemePackageSelection,
): ProfileResolution {
  if (!selection.themePackageVersionId.trim() || selection.themePackageVersionId === 'latest') {
    return { valid: false, error: themePackageVersionNotPublished() }
  }
  const row = db.prepare(`
    SELECT id, manifest_json FROM theme_package_versions
    WHERE id = ? AND status = 'published'
  `).get(selection.themePackageVersionId) as ThemePackageVersionRow | undefined
  if (!row) return { valid: false, error: themePackageVersionNotPublished() }

  const manifest = parseThemePackageManifest(row.manifest_json)
  if (!manifest) {
    return {
      valid: false,
      error: {
        code: 'THEME_PACKAGE_VERSION_INVALID',
        message: 'Published Theme package manifest is invalid.',
      },
    }
  }
  const dependencies = [
    findDependency(db, manifest.baseComponent, 'base_component'),
    findDependency(db, manifest.iconMap, 'icon_map'),
    findDependency(db, manifest.pagePattern, 'pattern'),
  ]
  if (dependencies.some((dependency) => !dependency)) {
    return { valid: false, error: invalidPublishedAssetVersion() }
  }
  const [base, icons, pattern] = dependencies as AssetVersionRow[]
  if (base.asset_key !== '@org/ui-vue') {
    return {
      valid: false,
      error: {
        code: 'BASELINE_INCOMPATIBLE',
        message: 'Profiles must use a published @org/ui-vue component package.',
      },
    }
  }

  const profileManifest: PackageProfileManifest = {
    assets: [base, icons, pattern].map((asset) => ({
      assetKey: asset.asset_key,
      assetVersionId: asset.id,
      version: asset.version,
    })),
    themePackageVersionId: row.id,
  }
  return { valid: true, manifest: profileManifest }
}

function findDependency(
  db: AssetPlatformDatabase,
  dependency: ThemePackageDependency,
  type: AssetVersionRow['type'],
): AssetVersionRow | undefined {
  return db.prepare(`
    SELECT asset_versions.id, asset_versions.version, assets.asset_key, assets.type
    FROM asset_versions
    JOIN assets ON assets.id = asset_versions.asset_id
    WHERE assets.asset_key = ? AND asset_versions.version = ?
      AND assets.type = ? AND asset_versions.status = 'published'
  `).get(dependency.assetKey, dependency.version, type) as AssetVersionRow | undefined
}

function parseThemePackageManifest(value: string): ThemePackageManifest | undefined {
  try {
    const manifest = JSON.parse(value) as unknown
    return validateThemePackageManifest(manifest).valid ? manifest as ThemePackageManifest : undefined
  } catch {
    return undefined
  }
}

function invalidPublishedAssetVersion() {
  return {
    code: 'ASSET_VERSION_NOT_PUBLISHED',
    message: 'Profiles can only reference exact published asset versions.',
  }
}

function themePackageVersionNotPublished() {
  return {
    code: 'THEME_PACKAGE_VERSION_NOT_PUBLISHED',
    message: 'Profiles can only reference an exact published Theme package version.',
  }
}
