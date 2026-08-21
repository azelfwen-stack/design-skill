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

  it('keeps exactly one published version for each baseline asset when seeded twice', () => {
    const directory = mkdtempSync(join(tmpdir(), 'asset-platform-seed-'))
    temporaryDirectories.push(directory)
    const db = createDatabase(join(directory, 'asset-platform.db'))

    seedAssets(db)
    seedAssets(db)

    expect(countPublishedVersions(db, 'education-light')).toBe(1)
    expect(getPublishedAssetVersion(db, 'education-light', '0.1.0')).toMatchObject({
      status: 'published',
    })
    expect(countPublishedVersions(db, '@org/ui-vue')).toBe(1)

    db.close()
  })
})
