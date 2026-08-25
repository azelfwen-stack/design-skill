import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createDatabase } from '../../apps/api/src/db/schema.js'
import {
  countPublishedVersions,
  getPublishedAssetVersion,
  seedAssets,
} from '../../apps/api/src/db/seed.js'

describe('baseline asset seed', () => {
  const temporaryDirectories: string[] = []

  afterEach(() => {
    for (const directory of temporaryDirectories.splice(0)) {
      rmSync(directory, { force: true, recursive: true })
    }
  })

  it('keeps exactly one published version for each required baseline asset when seeded twice', () => {
    const directory = mkdtempSync(join(tmpdir(), 'asset-platform-seed-'))
    temporaryDirectories.push(directory)
    const db = createDatabase(join(directory, 'asset-platform.db'))

    seedAssets(db)
    seedAssets(db)

    expect(countPublishedVersions(db, 'education-light')).toBe(1)
    expect(getPublishedAssetVersion(db, 'education-light', '0.1.0')).toMatchObject({
      payload: {
        buttonHeight: 32,
        colorPrimary: '#409EFF',
        radius: 8,
      },
      status: 'published',
    })
    expect(countPublishedVersions(db, '@org/ui-vue')).toBe(1)
    expect(getPublishedAssetVersion(db, '@org/ui-vue', '0.1.0')?.payload.components).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'AppButton', editor: expect.any(Object) }),
      expect.objectContaining({ id: 'AppInput', editor: expect.any(Object) }),
      expect.objectContaining({ id: 'AppSelect', editor: expect.any(Object) }),
      expect.objectContaining({ id: 'AppForm', editor: expect.any(Object) }),
      expect.objectContaining({ id: 'AppTable', editor: expect.any(Object) }),
      expect.objectContaining({ id: 'AppDialog', editor: expect.any(Object) }),
      expect.objectContaining({ id: 'AppTag', editor: null }),
      expect.objectContaining({ id: 'AppAlert', editor: null }),
      expect.objectContaining({ id: 'AppEmpty', editor: null }),
    ]))
    expect(countPublishedVersions(db, 'education-icons')).toBe(1)
    expect(countPublishedVersions(db, 'ListPage')).toBe(1)
    expect(db.prepare('SELECT COUNT(*) AS count FROM theme_packages WHERE theme_key = ?')
      .get('education-admin-base')).toEqual({ count: 1 })

    db.close()
  })

  it('does not rewrite a pre-existing published component snapshot during seeding', () => {
    const directory = mkdtempSync(join(tmpdir(), 'asset-platform-legacy-component-'))
    temporaryDirectories.push(directory)
    const db = createDatabase(join(directory, 'asset-platform.db'))
    const payload = { components: ['AppButton', 'AppInput', 'AppTable', 'AppQueryBar'], version: '0.1.0' }

    db.prepare(`
      INSERT INTO assets (id, type, asset_key, name)
      VALUES ('asset:@org/ui-vue', 'base_component', '@org/ui-vue', '组织 Vue 组件基线')
    `).run()
    db.prepare(`
      INSERT INTO asset_versions (id, asset_id, version, status, payload_json, base_version_id, created_by)
      VALUES ('asset-version:@org/ui-vue:0.1.0', 'asset:@org/ui-vue', '0.1.0', 'published', ?, NULL, 'system')
    `).run(JSON.stringify(payload))

    seedAssets(db)

    expect(getPublishedAssetVersion(db, '@org/ui-vue', '0.1.0')?.payload).toEqual(payload)
    db.close()
  })

  it('rejects updates and deletes of published asset versions', () => {
    const directory = mkdtempSync(join(tmpdir(), 'asset-platform-immutable-asset-'))
    temporaryDirectories.push(directory)
    const db = createDatabase(join(directory, 'asset-platform.db'))
    try {
      seedAssets(db)
      const assetVersionId = getPublishedAssetVersion(db, 'education-light', '0.1.0')!.id

      expect(() => db.prepare('UPDATE asset_versions SET payload_json = ? WHERE id = ?')
        .run('{"colorPrimary":"#000000"}', assetVersionId)).toThrow(/immutable/)
      expect(() => db.prepare('DELETE FROM asset_versions WHERE id = ?')
        .run(assetVersionId)).toThrow(/immutable/)
    } finally {
      db.close()
    }
  })

  it('rejects updates and deletes of published design profile versions', () => {
    const directory = mkdtempSync(join(tmpdir(), 'asset-platform-immutable-profile-'))
    temporaryDirectories.push(directory)
    const db = createDatabase(join(directory, 'asset-platform.db'))
    try {
      db.prepare('INSERT INTO design_profiles (id, profile_key, name) VALUES (?, ?, ?)')
        .run('profile:edu-admin', 'edu-admin', '教育管理后台')
      db.prepare(`
        INSERT INTO design_profile_versions (id, profile_id, version, status, manifest_json)
        VALUES (?, ?, ?, 'published', ?)
      `).run('profile-version:edu-admin:0.1.0', 'profile:edu-admin', '0.1.0', '{"assets":[]}')

      expect(() => db.prepare('UPDATE design_profile_versions SET manifest_json = ? WHERE id = ?')
        .run('{"assets":["changed"]}', 'profile-version:edu-admin:0.1.0')).toThrow(/immutable/)
      expect(() => db.prepare('DELETE FROM design_profile_versions WHERE id = ?')
        .run('profile-version:edu-admin:0.1.0')).toThrow(/immutable/)
    } finally {
      db.close()
    }
  })
})
