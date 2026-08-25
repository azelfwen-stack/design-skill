import { createHash } from 'node:crypto'
import type { DesignProfileManifest } from '../../../../packages/contracts/src/profile.js'
import type { ThemePayloadV2 } from '../../../../packages/contracts/src/theme.js'
import {
  type ThemePackageComponentOverrides,
  type ThemePackageDependency,
  type ThemePackageManifest,
  validateThemePackageManifest,
} from '../../../../packages/contracts/src/theme-package.js'
import type { AssetPlatformDatabase } from '../db/schema.js'

type LockedAsset = {
  assetKey: string
  assetVersionId: string
  payload: Record<string, unknown>
  type: 'base_component' | 'icon_map' | 'pattern' | 'theme'
  version: string
}

const legacyBaseComponentAiRules: Record<string, string[]> = {
  AppButton: ['页面不得直接使用 ElButton'],
  AppInput: [],
  AppQueryBar: [],
  AppTable: [],
}

type ProfileVersionRow = {
  created_at: string
  manifest_json: string
  profile_key: string
  version: string
}

type ResolvableProfileManifest = DesignProfileManifest & {
  themePackageVersionId?: string
}

type ThemePackageVersionRow = {
  id: string
  manifest_json: string
  theme_key: string
  version: string
}

type ResolvedProfileLock = {
  assets: LockedAsset[]
  baseComponentOverrides?: ThemePackageComponentOverrides
  themePackageVersionId?: string
}

export type SkillContext = {
  aiRules: string[]
  base: { package: string; version: string }
  components: ComponentMetadata[]
  designProfile: string
  icons: Record<string, unknown>
  patterns: Array<{ id: string; version: string }>
  resolvedAt: string
  theme: { assetKey: string; schemaVersion: number; tokens: ThemePayloadV2 | Record<string, unknown>; version: string }
}

export type DesignProfileLockfile = {
  assets: Array<{ assetKey: string; assetVersionId: string; contentHash: string; version: string }>
  components: ComponentMetadata[]
  contentHash: string
  designProfile: string
  generatedAt: string
  schemaVersion: 1
  themePackageVersionId?: string
}

export type ComponentMetadata = {
  aiRules: string[]
  id: string
  overrides: Record<string, unknown>
  version: string
}

export type LockfileDownload = { content: string; filename: string }

export type ResolutionFailure = { code: string; message: string; statusCode: 404 | 409 }
export type Resolution<T> = { value: T } | { error: ResolutionFailure }

export function resolveSkillContext(db: AssetPlatformDatabase, rawSelector: unknown): Resolution<SkillContext> {
  const resolved = resolveLockedProfile(db, rawSelector)
  if ('error' in resolved) return resolved
  const { designProfile, assets, baseComponentOverrides, publishedAt } = resolved.value
  const base = assets.find((asset) => asset.type === 'base_component')!
  const theme = assets.find((asset) => asset.type === 'theme')!
  const icons = assets.find((asset) => asset.type === 'icon_map')!

  const components = componentMetadata(base, baseComponentOverrides)
  return {
    value: {
      aiRules: components.flatMap((component) => component.aiRules),
      base: { package: base.assetKey, version: base.version },
      components,
      designProfile,
      icons: icons.payload,
      patterns: assets
        .filter((asset) => asset.type === 'pattern')
        .map((asset) => ({ id: asset.assetKey, version: asset.version })),
      resolvedAt: publishedAt,
      theme: {
        assetKey: theme.assetKey,
        schemaVersion: themeSchemaVersion(theme.payload),
        tokens: theme.payload,
        version: theme.version,
      },
    },
  }
}

export function createProfileLockfile(db: AssetPlatformDatabase, rawSelector: unknown): Resolution<LockfileDownload> {
  const resolved = resolveLockedProfile(db, rawSelector)
  if ('error' in resolved) return resolved
  const assets = resolved.value.assets.map((asset) => ({
    assetKey: asset.assetKey,
    assetVersionId: asset.assetVersionId,
    contentHash: hash(asset.payload),
    version: asset.version,
  }))
  const base = resolved.value.assets.find((asset) => asset.type === 'base_component')!
  const lockfile = {
    assets,
    components: componentMetadata(base, resolved.value.baseComponentOverrides),
    designProfile: resolved.value.designProfile,
    generatedAt: resolved.value.publishedAt,
    schemaVersion: 1 as const,
    ...(resolved.value.themePackageVersionId
      ? { themePackageVersionId: resolved.value.themePackageVersionId }
      : {}),
  }
  const content: DesignProfileLockfile = { ...lockfile, contentHash: hash(lockfile) }
  return {
    value: {
      content: JSON.stringify(content, null, 2),
      filename: `${resolved.value.designProfile.replace('@', '-')}.design-profile.lock.json`,
    },
  }
}

function resolveLockedProfile(
  db: AssetPlatformDatabase,
  rawSelector: unknown,
): Resolution<{
  assets: LockedAsset[]
  baseComponentOverrides?: ThemePackageComponentOverrides
  designProfile: string
  publishedAt: string
  themePackageVersionId?: string
}> {
  const selector = parseSelector(rawSelector)
  if ('error' in selector) return selector
  const row = db.prepare(`
    SELECT design_profiles.profile_key, design_profile_versions.version,
      design_profile_versions.manifest_json, design_profile_versions.created_at
    FROM design_profile_versions
    JOIN design_profiles ON design_profiles.id = design_profile_versions.profile_id
    WHERE design_profiles.profile_key = ?
      AND design_profile_versions.version = ?
      AND design_profile_versions.status = 'published'
  `).get(selector.value.profileKey, selector.value.version) as ProfileVersionRow | undefined
  if (!row) {
    return { error: { code: 'PROFILE_VERSION_NOT_FOUND', message: 'Published Profile version not found.', statusCode: 404 } }
  }

  const manifest = parseManifest(row.manifest_json)
  if (!manifest) {
    return { error: { code: 'PROFILE_LOCK_INVALID', message: 'Published Profile manifest is invalid.', statusCode: 409 } }
  }
  const locked = manifest.themePackageVersionId
    ? resolveThemePackageLock(db, manifest, manifest.themePackageVersionId)
    : resolveLegacyLock(db, manifest)
  if (!locked) {
    return { error: { code: 'PROFILE_LOCK_INVALID', message: 'Published Profile must reference exact required asset versions.', statusCode: 409 } }
  }
  return {
    value: {
      assets: locked.assets,
      ...(locked.baseComponentOverrides
        ? { baseComponentOverrides: locked.baseComponentOverrides }
        : {}),
      designProfile: `${row.profile_key}@${row.version}`,
      publishedAt: toIsoDate(row.created_at),
      ...(locked.themePackageVersionId ? { themePackageVersionId: locked.themePackageVersionId } : {}),
    },
  }
}

function parseSelector(rawSelector: unknown): Resolution<{ profileKey: string; version: string }> {
  if (typeof rawSelector !== 'string') return { error: selectorFailure() }
  const match = rawSelector.match(/^([a-z][a-z0-9-]*)@(0\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*))$/)
  if (!match) return { error: selectorFailure() }
  return { value: { profileKey: match[1], version: match[2] } }
}

function selectorFailure(): ResolutionFailure {
  return {
    code: 'DESIGN_PROFILE_VERSION_REQUIRED',
    message: 'designProfile must use an exact published key@0.x.y version, never latest.',
    statusCode: 409,
  }
}

function parseManifest(value: string): ResolvableProfileManifest | undefined {
  try {
    const manifest = JSON.parse(value) as ResolvableProfileManifest
    return Array.isArray(manifest.assets)
      && (manifest.themePackageVersionId === undefined || typeof manifest.themePackageVersionId === 'string')
      ? manifest
      : undefined
  } catch {
    return undefined
  }
}

function resolveLegacyLock(
  db: AssetPlatformDatabase,
  manifest: DesignProfileManifest,
): ResolvedProfileLock | undefined {
  const assets = manifest.assets.map((lock) => getLockedAsset(db, lock))
  if (assets.some((asset) => !asset) || !hasRequiredAssets(assets as LockedAsset[])) return undefined
  return { assets: assets as LockedAsset[] }
}

function resolveThemePackageLock(
  db: AssetPlatformDatabase,
  profileManifest: ResolvableProfileManifest,
  themePackageVersionId: string,
): ResolvedProfileLock | undefined {
  const row = db.prepare(`
    SELECT theme_package_versions.id, theme_package_versions.version,
      theme_package_versions.manifest_json, theme_packages.theme_key
    FROM theme_package_versions
    JOIN theme_packages ON theme_packages.id = theme_package_versions.theme_package_id
    WHERE theme_package_versions.id = ? AND theme_package_versions.status = 'published'
  `).get(themePackageVersionId) as ThemePackageVersionRow | undefined
  if (!row) return undefined
  const packageManifest = parseThemePackageManifest(row.manifest_json)
  if (!packageManifest) return undefined

  const dependencies = [
    getLockedDependency(db, packageManifest.baseComponent, 'base_component'),
    getLockedDependency(db, packageManifest.iconMap, 'icon_map'),
    getLockedDependency(db, packageManifest.pagePattern, 'pattern'),
  ]
  if (dependencies.some((asset) => !asset)) return undefined
  const [base, icons, pattern] = dependencies as LockedAsset[]
  if (base.assetKey !== '@org/ui-vue' || !matchesProfileLocks(profileManifest, [base, icons, pattern])) return undefined

  const theme: LockedAsset = {
    assetKey: row.theme_key,
    assetVersionId: row.id,
    payload: packageManifest.theme,
    type: 'theme',
    version: row.version,
  }
  return {
    assets: [base, icons, theme, pattern],
    baseComponentOverrides: packageManifest.baseComponentOverrides ?? {},
    themePackageVersionId: row.id,
  }
}

function parseThemePackageManifest(value: string): ThemePackageManifest | undefined {
  try {
    const manifest = JSON.parse(value) as unknown
    return validateThemePackageManifest(manifest).valid ? manifest as ThemePackageManifest : undefined
  } catch {
    return undefined
  }
}

function getLockedDependency(
  db: AssetPlatformDatabase,
  dependency: ThemePackageDependency,
  type: LockedAsset['type'],
): LockedAsset | undefined {
  const row = db.prepare(`
    SELECT assets.asset_key, assets.type, asset_versions.id, asset_versions.version, asset_versions.payload_json
    FROM asset_versions
    JOIN assets ON assets.id = asset_versions.asset_id
    WHERE assets.asset_key = ? AND asset_versions.version = ?
      AND assets.type = ? AND asset_versions.status = 'published'
  `).get(dependency.assetKey, dependency.version, type) as {
    asset_key: string
    id: string
    payload_json: string
    type: LockedAsset['type']
    version: string
  } | undefined
  if (!row) return undefined
  try {
    return {
      assetKey: row.asset_key,
      assetVersionId: row.id,
      payload: JSON.parse(row.payload_json) as Record<string, unknown>,
      type: row.type,
      version: row.version,
    }
  } catch {
    return undefined
  }
}

function matchesProfileLocks(manifest: DesignProfileManifest, dependencies: LockedAsset[]): boolean {
  return manifest.assets.length === dependencies.length
    && dependencies.every((dependency) => manifest.assets.some((lock) => (
      lock.assetKey === dependency.assetKey
      && lock.assetVersionId === dependency.assetVersionId
      && lock.version === dependency.version
    )))
}

function getLockedAsset(
  db: AssetPlatformDatabase,
  lock: DesignProfileManifest['assets'][number],
): LockedAsset | undefined {
  const row = db.prepare(`
    SELECT assets.asset_key, assets.type, asset_versions.id, asset_versions.version, asset_versions.payload_json
    FROM asset_versions
    JOIN assets ON assets.id = asset_versions.asset_id
    WHERE asset_versions.id = ?
      AND assets.asset_key = ?
      AND asset_versions.version = ?
      AND asset_versions.status = 'published'
  `).get(lock.assetVersionId, lock.assetKey, lock.version) as {
    asset_key: string
    id: string
    payload_json: string
    type: LockedAsset['type']
    version: string
  } | undefined
  if (!row) return undefined
  try {
    return {
      assetKey: row.asset_key,
      assetVersionId: row.id,
      payload: JSON.parse(row.payload_json) as Record<string, unknown>,
      type: row.type,
      version: row.version,
    }
  } catch {
    return undefined
  }
}

function hasRequiredAssets(assets: LockedAsset[]): boolean {
  return assets.filter((asset) => asset.type === 'base_component').length === 1
    && assets.filter((asset) => asset.type === 'theme').length === 1
    && assets.filter((asset) => asset.type === 'icon_map').length === 1
    && assets.filter((asset) => asset.type === 'pattern').length > 0
}

function componentMetadata(
  base: LockedAsset,
  packageOverrides: ThemePackageComponentOverrides = {},
): ComponentMetadata[] {
  const components = base.payload.components
  if (!Array.isArray(components)) return []
  const overrides = mergeComponentOverrides(
    isRecord(base.payload.componentOverrides) ? base.payload.componentOverrides : {},
    packageOverrides,
  )
  if (base.assetKey === '@org/ui-vue' && base.version === '0.1.0' && components.every((component) => typeof component === 'string')) {
    return components.flatMap((id) => legacyBaseComponentAiRules[id]
      ? [{
          aiRules: legacyBaseComponentAiRules[id],
          id,
          overrides: isRecord(overrides[id]) ? overrides[id] : {},
          version: base.version,
        }]
      : [])
  }
  return components.flatMap((component) => {
    if (!component || typeof component !== 'object') return []
    const metadata = component as { aiRules?: unknown; editor?: unknown; id?: unknown }
    if (typeof metadata.id !== 'string') return []
    const componentOverrides = overrides[metadata.id]
    return [{
      aiRules: Array.isArray(metadata.aiRules) && metadata.aiRules.every((rule) => typeof rule === 'string')
        ? metadata.aiRules
        : [],
      id: metadata.id,
      overrides: isRecord(metadata.editor) && isRecord(componentOverrides) ? componentOverrides : {},
      version: base.version,
    }]
  })
}

function mergeComponentOverrides(
  baseOverrides: Record<string, unknown>,
  packageOverrides: ThemePackageComponentOverrides,
): Record<string, Record<string, unknown>> {
  const merged: Record<string, Record<string, unknown>> = {}
  for (const componentId of new Set([...Object.keys(baseOverrides), ...Object.keys(packageOverrides)])) {
    const baseFields = baseOverrides[componentId]
    merged[componentId] = {
      ...(isRecord(baseFields) ? baseFields : {}),
      ...(packageOverrides[componentId] ?? {}),
    }
  }
  return merged
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function themeSchemaVersion(payload: Record<string, unknown>): number {
  return payload.schemaVersion === 2 ? 2 : 1
}

function toIsoDate(value: string): string {
  return `${value.replace(' ', 'T')}Z`
}

function hash(value: unknown): string {
  return `sha256:${createHash('sha256').update(stableJson(value)).digest('hex')}`
}

function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`
  if (value && typeof value === 'object') {
    const object = value as Record<string, unknown>
    return `{${Object.keys(object).sort().map((key) => `${JSON.stringify(key)}:${stableJson(object[key])}`).join(',')}}`
  }
  return JSON.stringify(value)
}
