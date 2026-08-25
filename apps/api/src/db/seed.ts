import type { AssetType, PublishedAssetVersion } from '../../../../packages/contracts/src/asset.js'
import { COMPONENT_DEFINITIONS } from '../../../../packages/contracts/src/components.js'
import { themeDefaults } from '../../../../packages/contracts/src/theme.js'
import type { AssetPlatformDatabase } from './schema.js'

type BaselineAsset = {
  key: string
  type: AssetType
  name: string
  payload: Record<string, unknown>
}

const baselineAssets: BaselineAsset[] = [
  {
    key: '@org/ui-vue',
    type: 'base_component',
    name: '组织 Vue 组件基线',
    payload: {
      components: [
        ...COMPONENT_DEFINITIONS,
      ],
      componentOverrides: {},
      version: '0.1.0',
    },
  },
  {
    key: 'education-light',
    type: 'theme',
    name: '教育管理浅色主题',
    payload: {
      buttonHeight: 32,
      colorPrimary: '#409EFF',
      radius: 8,
    },
  },
  {
    key: 'education-icons',
    type: 'icon_map',
    name: '教育管理图标映射',
    payload: {
      add: 'Plus',
      delete: 'Delete',
      edit: 'Edit',
    },
  },
  {
    key: 'ListPage',
    type: 'pattern',
    name: '列表页模式',
    payload: {
      fixture: 'ListPageFixture',
      uses: ['AppQueryBar', 'AppTable', 'AppButton'],
    },
  },
]

export function seedAssets(db: AssetPlatformDatabase): void {
  const seed = db.transaction(() => {
    for (const asset of baselineAssets) {
      const assetId = `asset:${asset.key}`
      const versionId = `asset-version:${asset.key}:0.1.0`
      db.prepare(`
        INSERT OR IGNORE INTO assets (id, type, asset_key, name)
        VALUES (@id, @type, @key, @name)
      `).run({ id: assetId, ...asset })
      db.prepare(`
        INSERT OR IGNORE INTO asset_versions
          (id, asset_id, version, status, payload_json, base_version_id, created_by)
        VALUES (@id, @assetId, '0.1.0', 'published', @payloadJson, NULL, 'system')
      `).run({
        id: versionId,
        assetId,
        payloadJson: JSON.stringify(asset.payload),
      })
    }
    db.prepare(`
      INSERT OR IGNORE INTO theme_packages
        (id, theme_key, name, is_base, source_theme_key, source_theme_version)
      VALUES ('theme-package:education-admin-base', 'education-admin-base', '教育管理基础主题', 1, NULL, NULL)
    `).run()
    db.prepare(`
      INSERT OR IGNORE INTO theme_package_versions
        (id, theme_package_id, version, status, manifest_json, base_version_id, created_by)
      VALUES ('theme-package-version:education-admin-base:0.1.0', 'theme-package:education-admin-base', '0.1.0', 'published', ?, NULL, 'system')
    `).run(JSON.stringify({
      baseComponent: { assetKey: '@org/ui-vue', version: '0.1.0' },
      baseComponentOverrides: {},
      iconMap: { assetKey: 'education-icons', version: '0.1.0' },
      pagePattern: { assetKey: 'ListPage', version: '0.1.0' },
      theme: themeDefaults,
    }))
  })
  seed()
}

export function countPublishedVersions(db: AssetPlatformDatabase, assetKey: string): number {
  const row = db.prepare(`
    SELECT COUNT(*) AS count
    FROM asset_versions
    JOIN assets ON assets.id = asset_versions.asset_id
    WHERE assets.asset_key = ? AND asset_versions.status = 'published'
  `).get(assetKey) as { count: number }
  return row.count
}

export function getPublishedAssetVersion(
  db: AssetPlatformDatabase,
  assetKey: string,
  version: string,
): PublishedAssetVersion | undefined {
  const row = db.prepare(`
    SELECT asset_versions.id, asset_versions.asset_id, asset_versions.version,
      asset_versions.status, asset_versions.payload_json
    FROM asset_versions
    JOIN assets ON assets.id = asset_versions.asset_id
    WHERE assets.asset_key = ?
      AND asset_versions.version = ?
      AND asset_versions.status = 'published'
  `).get(assetKey, version) as {
    id: string
    asset_id: string
    version: string
    status: 'published'
    payload_json: string
  } | undefined

  if (!row) return undefined
  return {
    id: row.id,
    assetId: row.asset_id,
    version: row.version,
    status: row.status,
    payload: JSON.parse(row.payload_json) as Record<string, unknown>,
  }
}
