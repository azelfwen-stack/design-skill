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
    expect(countPublishedVersions(db, 'education-icons')).toBe(1)
    expect(countPublishedVersions(db, 'ListPage')).toBe(1)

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
