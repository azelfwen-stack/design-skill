import { type ThemePayloadV2, validateThemePayload } from './theme.js'

export type ThemePackageDependency = { assetKey: string; version: string }
export type ThemePackageComponentOverrides = Record<string, Record<string, string | number>>

export type ThemePackageManifest = {
  baseComponent: ThemePackageDependency
  baseComponentOverrides: ThemePackageComponentOverrides
  iconMap: ThemePackageDependency
  pagePattern: ThemePackageDependency
  theme: ThemePayloadV2
}

export type ThemePackageDraftPayload = ThemePackageManifest

export type ThemePackageSourceMetadata = {
  source_theme_key?: string
  source_theme_version?: string
}

export type ThemePackageValidation = { valid: boolean; errors: Record<string, string> }

const dependencyRoots = ['baseComponent', 'iconMap', 'pagePattern'] as const
const manifestRoots = [...dependencyRoots, 'theme'] as const
const draftRoots = [...manifestRoots, 'baseComponentOverrides'] as const
const exactVersion = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/

export function validateThemePackageManifest(manifest: unknown): ThemePackageValidation {
  const errors: Record<string, string> = {}
  if (!isRecord(manifest)) return { valid: false, errors: { manifest: 'Theme package manifest 必须是对象。' } }

  validateManifest(manifest, draftRoots, manifestRoots, errors)
  if (Object.prototype.hasOwnProperty.call(manifest, 'baseComponentOverrides')) {
    validateOverrides(manifest.baseComponentOverrides, errors)
  }
  return result(errors)
}

export function validateThemePackageDraftPayload(
  payload: unknown,
  lockedManifest?: unknown,
): ThemePackageValidation {
  const errors: Record<string, string> = {}
  if (!isRecord(payload)) return { valid: false, errors: { payload: 'Theme package 草稿必须是对象。' } }

  validateManifest(payload, draftRoots, draftRoots, errors)
  validateOverrides(payload.baseComponentOverrides, errors)
  if (lockedManifest !== undefined) validateLockedDependencies(payload, lockedManifest, errors)
  return result(errors)
}

export function validateThemePackageSource(
  source: unknown,
  isCopy: boolean,
): ThemePackageValidation {
  const errors: Record<string, string> = {}
  if (source === undefined) {
    if (isCopy) errors.source_theme_key = '主题副本必须记录来源主题。'
    return result(errors)
  }
  if (!isRecord(source)) return { valid: false, errors: { source: '主题来源必须是对象。' } }

  checkExactFields(source, ['source_theme_key', 'source_theme_version'], '', errors)
  const key = source.source_theme_key
  const version = source.source_theme_version
  if (!isCopy && (key !== undefined || version !== undefined)) errors.source = '只有主题副本可以记录来源主题。'
  if (isCopy && (typeof key !== 'string' || key.trim() === '')) errors.source_theme_key = '主题副本必须记录来源主题。'
  if (isCopy && (typeof version !== 'string' || !exactVersion.test(version))) errors.source_theme_version = '来源主题版本必须为精确版本。'
  return result(errors)
}

function validateManifest(
  manifest: Record<string, unknown>,
  allowedRoots: readonly string[],
  requiredRoots: readonly string[],
  errors: Record<string, string>,
): void {
  checkExactFields(manifest, allowedRoots, '', errors, requiredRoots)
  for (const root of dependencyRoots) validateDependency(manifest[root], root, errors)

  const themeValidation = validateThemePayload(manifest.theme)
  for (const [path, message] of Object.entries(themeValidation.errors)) errors[`theme.${path}`] = message
}

function validateDependency(value: unknown, root: string, errors: Record<string, string>): void {
  if (!isRecord(value)) {
    errors[root] = '依赖必须是对象。'
    return
  }
  checkExactFields(value, ['assetKey', 'version'], root, errors)
  if (typeof value.assetKey !== 'string' || value.assetKey.trim() === '') errors[`${root}.assetKey`] = '依赖资产 Key 必须为非空字符串。'
  if (typeof value.version !== 'string' || !exactVersion.test(value.version)) errors[`${root}.version`] = '依赖必须锁定精确版本。'
}

function validateOverrides(value: unknown, errors: Record<string, string>): void {
  if (!isRecord(value)) {
    errors.baseComponentOverrides = '基础组件覆写必须是对象。'
    return
  }
  for (const [component, fields] of Object.entries(value)) {
    if (!isRecord(fields)) {
      errors[`baseComponentOverrides.${component}`] = '组件覆写必须是对象。'
      continue
    }
    for (const [field, fieldValue] of Object.entries(fields)) {
      if (typeof fieldValue !== 'string' && (typeof fieldValue !== 'number' || !Number.isFinite(fieldValue))) {
        errors[`baseComponentOverrides.${component}.${field}`] = '组件覆写值必须是字符串或有限数字。'
      }
    }
  }
}

function validateLockedDependencies(
  payload: Record<string, unknown>,
  lockedManifest: unknown,
  errors: Record<string, string>,
): void {
  if (!isRecord(lockedManifest)) {
    errors.lockedManifest = '锁定的主题版本必须是对象。'
    return
  }
  for (const root of dependencyRoots) {
    if (!sameDependency(payload[root], lockedManifest[root])) errors[root] = '草稿不能修改锁定的依赖版本。'
  }
}

function sameDependency(left: unknown, right: unknown): boolean {
  return isRecord(left)
    && isRecord(right)
    && left.assetKey === right.assetKey
    && left.version === right.version
}

function checkExactFields(
  record: Record<string, unknown>,
  allowed: readonly string[],
  path: string,
  errors: Record<string, string>,
  required: readonly string[] = allowed,
): void {
  for (const key of Object.keys(record)) if (!allowed.includes(key)) errors[path ? `${path}.${key}` : key] = '不支持该字段。'
  for (const key of required) if (!Object.prototype.hasOwnProperty.call(record, key)) errors[path ? `${path}.${key}` : key] = '缺少必填字段。'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function result(errors: Record<string, string>): ThemePackageValidation {
  return { valid: Object.keys(errors).length === 0, errors }
}
