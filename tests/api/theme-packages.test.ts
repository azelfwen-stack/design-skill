import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createDatabase } from '../../apps/api/src/db/schema.js'
import { seedAssets } from '../../apps/api/src/db/seed.js'
import { themeDefaults } from '../../packages/contracts/src/theme.js'

type ThemePackageContract = {
  validateThemePackageDraftPayload: (payload: unknown, lockedManifest?: unknown) => { valid: boolean; errors: Record<string, string> }
  validateThemePackageManifest: (manifest: unknown) => { valid: boolean; errors: Record<string, string> }
}

const themePackageContract = await import('../../packages/contracts/src/theme-package.js')
  .catch((): Partial<ThemePackageContract> => ({}))

const legacyBaseManifest = {
  baseComponent: { assetKey: '@org/ui-vue', version: '0.1.0' },
  iconMap: { assetKey: 'education-icons', version: '0.1.0' },
  pagePattern: { assetKey: 'ListPage', version: '0.1.0' },
  theme: themeDefaults,
}

const baseManifest = {
  ...legacyBaseManifest,
  baseComponentOverrides: {},
}

describe('Theme package contracts', () => {
  it('accepts legacy and override-preserving manifests and rejects malformed dependency roots', () => {
    expect(themePackageContract.validateThemePackageManifest).toBeTypeOf('function')
    if (!themePackageContract.validateThemePackageManifest) return

    expect(themePackageContract.validateThemePackageManifest(baseManifest)).toEqual({ valid: true, errors: {} })
    expect(themePackageContract.validateThemePackageManifest(legacyBaseManifest)).toEqual({ valid: true, errors: {} })
    expect(themePackageContract.validateThemePackageManifest({
      ...baseManifest,
      iconMap: { assetKey: 'education-icons', version: 'latest' },
      unexpected: true,
    })).toMatchObject({
      valid: false,
      errors: expect.objectContaining({ 'iconMap.version': expect.any(String), unexpected: expect.any(String) }),
    })
    expect(themePackageContract.validateThemePackageManifest({
      baseComponent: baseManifest.baseComponent,
      iconMap: baseManifest.iconMap,
      theme: { ...themeDefaults, schemaVersion: 1 },
    })).toMatchObject({
      valid: false,
      errors: expect.objectContaining({ pagePattern: expect.any(String), 'theme.schemaVersion': expect.any(String) }),
    })
  })

  it('rejects draft attempts to mutate their locked dependencies', () => {
    expect(themePackageContract.validateThemePackageDraftPayload).toBeTypeOf('function')
    if (!themePackageContract.validateThemePackageDraftPayload) return

    const draft = {
      ...baseManifest,
      baseComponentOverrides: { AppButton: { height: 36, color: '#1677FF' } },
    }
    expect(themePackageContract.validateThemePackageDraftPayload(draft, baseManifest)).toEqual({ valid: true, errors: {} })
    expect(themePackageContract.validateThemePackageDraftPayload({
      ...draft,
      pagePattern: { assetKey: 'ListPage', version: '0.2.0' },
    }, baseManifest)).toMatchObject({
      valid: false,
      errors: expect.objectContaining({ pagePattern: expect.any(String) }),
    })
  })
})

describe('Theme package persistence', () => {
  const temporaryDirectories: string[] = []

  afterEach(() => {
    for (const directory of temporaryDirectories.splice(0)) {
      rmSync(directory, { force: true, recursive: true })
    }
  })

  it('seeds one immutable base Theme package with exact four-part dependencies', () => {
    const directory = mkdtempSync(join(tmpdir(), 'theme-package-'))
    temporaryDirectories.push(directory)
    const db = createDatabase(join(directory, 'asset-platform.db'))
    try {
      seedAssets(db)
      seedAssets(db)

      const row = db.prepare(`
        SELECT theme_package_versions.id, theme_package_versions.manifest_json
        FROM theme_package_versions
        JOIN theme_packages ON theme_packages.id = theme_package_versions.theme_package_id
        WHERE theme_packages.theme_key = ? AND theme_package_versions.version = ?
      `).get('education-admin-base', '0.1.0') as { id: string; manifest_json: string } | undefined

      expect(row).toBeDefined()
      expect(JSON.parse(row!.manifest_json)).toEqual(baseManifest)
      expect(() => db.prepare('UPDATE theme_package_versions SET manifest_json = ? WHERE id = ?')
        .run('{"changed":true}', row!.id)).toThrow(/immutable/)
      expect(() => db.prepare('DELETE FROM theme_package_versions WHERE id = ?')
        .run(row!.id)).toThrow(/immutable/)
    } finally {
      db.close()
    }
  })
})
