import type { DesignProfileManifest } from '../../../../packages/contracts/src/profile.js'
import type { AssetPlatformDatabase } from '../db/schema.js'

export type ProfileAssetSelection = {
  baseComponentVersionId: string
  iconMapVersionId: string
  patternVersionIds: string[]
  themeVersionId: string
}

type AssetVersionRow = {
  asset_key: string
  id: string
  type: string
  version: string
}

export type ProfileResolution =
  | { manifest: DesignProfileManifest; valid: true }
  | { valid: false; error: { code: string; message: string } }

export function resolveProfileManifest(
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
  if (base.type !== 'base_component' || base.asset_key !== '@org/ui-vue' || base.version !== '0.1.0') {
    return {
      valid: false,
      error: {
        code: 'BASELINE_INCOMPATIBLE',
        message: 'Profiles must use the compatible @org/ui-vue@0.1.0 baseline.',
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

function invalidPublishedAssetVersion() {
  return {
    code: 'ASSET_VERSION_NOT_PUBLISHED',
    message: 'Profiles can only reference exact published asset versions.',
  }
}
