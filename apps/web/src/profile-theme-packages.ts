import type { ProfileManifest, ThemePackageSummary } from './services/api.js'

type SelectOption = { label: string; value: string }
type LockedSummary = { label: string; value: string }

export function publishedThemePackageOptions(themePackages: ThemePackageSummary[]): SelectOption[] {
  return themePackages.flatMap((themePackage) => (
    themePackage.latestPublishedVersion && themePackage.latestPublishedVersionId
      ? [{
          label: `${themePackage.name} · ${themePackage.key}@${themePackage.latestPublishedVersion}`,
          value: themePackage.latestPublishedVersionId,
        }]
      : []
  ))
}

export function lockedThemePackageSummaries(themePackage: ThemePackageSummary | undefined): LockedSummary[] {
  if (!themePackage?.latestPublishedVersion) return []
  return [
    { label: '全局 Token', value: `${themePackage.key}@${themePackage.latestPublishedVersion}` },
    { label: '基础组件', value: dependencyLabel(themePackage.baseComponent) },
    { label: '图标映射', value: dependencyLabel(themePackage.iconMap) },
    { label: '页面模式', value: dependencyLabel(themePackage.pagePattern) },
  ]
}

export function profileThemeLabel(manifest: ProfileManifest | null, themePackages: ThemePackageSummary[]): string {
  if (manifest?.themePackageVersionId) {
    const selected = themePackages.find((themePackage) => (
      themePackage.latestPublishedVersionId === manifest.themePackageVersionId
    ))
    if (selected?.latestPublishedVersion) return `${selected.key}@${selected.latestPublishedVersion}`

    const packageVersion = /^theme-package-version:([^:]+):(.+)$/.exec(manifest.themePackageVersionId)
    return packageVersion ? `${packageVersion[1]}@${packageVersion[2]}` : manifest.themePackageVersionId
  }
  const legacyTheme = manifest?.assets.find((asset) => asset.assetKey === 'education-light')
  return legacyTheme ? `${legacyTheme.assetKey}@${legacyTheme.version}` : '—'
}

function dependencyLabel(dependency: ThemePackageSummary['baseComponent']): string {
  return dependency ? `${dependency.assetKey}@${dependency.version}` : '未配置'
}
