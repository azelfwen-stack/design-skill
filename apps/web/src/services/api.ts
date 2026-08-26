import type { ComponentDefinition } from '../../../../packages/contracts/src/components.js'
import type {
  ThemePackageDependency,
  ThemePackageDraftPayload,
} from '../../../../packages/contracts/src/theme-package.js'
import type { ThemePayloadV2, ThemeSchema, ThemeSectionId } from '../../../../packages/contracts/src/theme.js'

export type ThemeSchemaSection = { id: ThemeSectionId } & ThemeSchema[ThemeSectionId]

export type ThemeSchemaResponse = {
  schemaVersion: 2
  sections: ThemeSchemaSection[]
}

export type ThemeDraftResponse = {
  assetId: string
  assetKey: string
  basePayload: Record<string, unknown>
  baseVersion: string
  draftId: string
  payload: Record<string, unknown>
  revision: number
  updatedAt: string
}

export type ComponentSchemasResponse = {
  components: ComponentDefinition[]
}

export type AssetSummary = {
  draftCount: number
  id: string
  key: string
  lastUpdated: string | null
  latestDraftId: string | null
  latestDraftUpdatedAt: string | null
  latestPublishedVersion: string | null
  latestPublishedVersionId: string | null
  name: string
  referenceCount: number
  type: string
}

export type ThemePackageSummary = {
  baseComponent: ThemePackageDependency | null
  draftCount: number
  iconMap: ThemePackageDependency | null
  id: string
  isBase: boolean
  key: string
  lastUpdated: string | null
  latestDraftId: string | null
  latestPublishedVersion: string | null
  latestPublishedVersionId: string | null
  name: string
  pagePattern: ThemePackageDependency | null
  referenceCount: number
  sourceThemeKey: string | null
  sourceThemeVersion: string | null
}

export type ThemePackageDraftResponse = {
  baseTheme: ThemePayloadV2
  baseVersion: string
  dependencies: Record<'baseComponent' | 'iconMap' | 'pagePattern', ThemePackageDependency>
  draftId: string
  isBase: boolean
  payload: ThemePackageDraftPayload
  revision: number
  sourceThemeKey: string | null
  sourceThemeVersion: string | null
  themeKey: string
  themeName: string
  themePackageId: string
  updatedAt: string
}

export type ThemePackageCopyInput = {
  baseVersion: string
  key: string
  name: string
}

export type PublishedThemeVersion = {
  assetId: string
  assetKey: string
  version: string
}

export type ProfileManifest = {
  assets: Array<{ assetKey: string; assetVersionId: string; version: string }>
  themePackageVersionId?: string
}

export type ProfileSummary = {
  id: string
  manifest: ProfileManifest | null
  name: string
  profileKey: string
  status: 'draft' | 'published'
  updatedAt: string | null
  version: string | null
}

export type ProfileDraftResponse = {
  manifest: ProfileManifest
  profileId: string
  profileKey: string
  revision: number
  updatedAt: string
}

export type ProfileVersionResponse = {
  createdAt: string
  manifest: ProfileManifest
  name: string
  profileId: string
  profileKey: string
  status: 'published'
  version: string
}

export type SkillContextResponse = {
  aiRules: string[]
  base: { package: string; version: string }
  components: Array<{ aiRules: string[]; id: string; overrides: Record<string, unknown>; version: string }>
  designProfile: string
  icons: Record<string, unknown>
  patterns: Array<{ id: string; version: string }>
  resolvedAt: string
  theme: { assetKey: string; schemaVersion: number; tokens: ThemePayloadV2 | Record<string, unknown>; version: string }
}

export type ProfileLockfile = {
  assets: Array<{ assetKey: string; assetVersionId: string; contentHash: string; version: string }>
  components: Array<{ aiRules: string[]; id: string; overrides: Record<string, unknown>; version: string }>
  contentHash: string
  designProfile: string
  generatedAt: string
  schemaVersion: 1
}

export type ProfileLockfileDownload = { content: string; filename: string }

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

export class ApiError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
    readonly details?: Record<string, unknown>,
  ) {
    super(message)
  }
}

export async function listAssets(filters: { status?: string; type?: string } = {}): Promise<AssetSummary[]> {
  const search = new URLSearchParams()
  if (filters.type) search.set('type', filters.type)
  if (filters.status) search.set('status', filters.status)
  const suffix = search.size ? `?${search.toString()}` : ''
  const response = await request<{ items: AssetSummary[] }>(`/api/v1/assets${suffix}`)
  return response.items
}

export async function listThemePackages(scope: 'all' | 'base' = 'all'): Promise<ThemePackageSummary[]> {
  const response = await request<{ items: ThemePackageSummary[] }>(`/api/v1/theme-packages?scope=${scope}`)
  return response.items
}

export function createThemePackageDraft(
  themeKey: string,
  baseVersion: string,
): Promise<{ draftId: string; revision: number }> {
  return request(`/api/v1/theme-packages/${encodeURIComponent(themeKey)}/drafts`, {
    body: JSON.stringify({ baseVersion }),
    method: 'POST',
  })
}

export function copyThemePackage(
  themeKey: string,
  input: ThemePackageCopyInput,
): Promise<{ draftId: string; revision: number; sourceThemeKey: string; sourceThemeVersion: string; themeKey: string }> {
  return request(`/api/v1/theme-packages/${encodeURIComponent(themeKey)}/copies`, {
    body: JSON.stringify(input),
    method: 'POST',
  })
}

export function getThemePackageDraft(draftId: string): Promise<ThemePackageDraftResponse> {
  return request(`/api/v1/theme-package-drafts/${encodeURIComponent(draftId)}`)
}

export function saveThemePackageDraft(
  draftId: string,
  revision: number,
  payload: ThemePackageDraftPayload,
): Promise<ThemePackageDraftResponse> {
  return request(`/api/v1/theme-package-drafts/${encodeURIComponent(draftId)}`, {
    body: JSON.stringify({ payload, revision }),
    method: 'PATCH',
  })
}

export function createDraft(assetId: string, baseVersion: string): Promise<{ draftId: string; revision: number }> {
  return request(`/api/v1/assets/${encodeURIComponent(assetId)}/drafts`, {
    body: JSON.stringify({ baseVersion }),
    method: 'POST',
  })
}

export function getDraft(draftId: string): Promise<ThemeDraftResponse> {
  return request(`/api/v1/drafts/${encodeURIComponent(draftId)}`)
}

export function getComponentSchemas(): Promise<ComponentSchemasResponse> {
  return request('/api/v1/component-schemas')
}

export function getThemeSchema(): Promise<ThemeSchemaResponse> {
  return request('/api/v1/theme-schema')
}

export function saveDraft(
  draftId: string,
  revision: number,
  payload: Record<string, unknown>,
): Promise<ThemeDraftResponse> {
  return request(`/api/v1/drafts/${encodeURIComponent(draftId)}`, {
    body: JSON.stringify({ payload, revision }),
    method: 'PATCH',
  })
}

export function validateDraft(draftId: string): Promise<{ valid: true }> {
  return request(`/api/v1/drafts/${encodeURIComponent(draftId)}/validate`, { method: 'POST' })
}

export function publishDraft(draftId: string, version: string): Promise<PublishedThemeVersion> {
  return request(`/api/v1/drafts/${encodeURIComponent(draftId)}/publish`, {
    body: JSON.stringify({ version }),
    method: 'POST',
  })
}

export async function listProfiles(): Promise<ProfileSummary[]> {
  const response = await request<{ items: ProfileSummary[] }>('/api/v1/profiles')
  return response.items
}

export function createProfile(profileKey: string, name: string): Promise<{ profileId: string; profileKey: string; revision: number }> {
  return request('/api/v1/profiles', {
    body: JSON.stringify({ name, profileKey }),
    method: 'POST',
  })
}

export function saveProfileDraft(
  profileId: string,
  revision: number,
  selection: ProfileSelection,
): Promise<ProfileDraftResponse> {
  return request(`/api/v1/profiles/${encodeURIComponent(profileId)}/draft`, {
    body: JSON.stringify({ ...selection, revision }),
    method: 'PATCH',
  })
}

export function publishProfile(profileId: string, version: string): Promise<ProfileVersionResponse> {
  return request(`/api/v1/profiles/${encodeURIComponent(profileId)}/publish`, {
    body: JSON.stringify({ version }),
    method: 'POST',
  })
}

export function getProfileVersion(profileKey: string, version: string): Promise<ProfileVersionResponse> {
  return request(`/api/v1/profiles/${encodeURIComponent(profileKey)}/versions/${encodeURIComponent(version)}`)
}

export function getSkillContext(designProfile: string): Promise<SkillContextResponse> {
  return request(`/api/v1/skill-context?designProfile=${encodeURIComponent(designProfile)}`)
}

export function createProfileLockfile(designProfile: string): Promise<ProfileLockfileDownload> {
  return request('/api/v1/skill-context/lockfile', {
    body: JSON.stringify({ designProfile }),
    method: 'POST',
  })
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...options,
    headers: {
      ...(options.body === undefined || options.body === null ? {} : { 'content-type': 'application/json' }),
      'x-actor-id': 'demo-admin',
      ...options.headers,
    },
  })
  const body = await response.json() as T | { code?: string; details?: Record<string, unknown>; message?: string }

  if (!response.ok) {
    const error = body as { code?: string; details?: Record<string, unknown>; message?: string }
    throw new ApiError(error.message ?? 'Request failed.', error.code ?? 'REQUEST_FAILED', response.status, error.details)
  }
  return body as T
}
