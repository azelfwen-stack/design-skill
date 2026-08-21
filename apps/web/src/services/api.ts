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

export type AssetSummary = {
  draftCount: number
  id: string
  key: string
  lastUpdated: string | null
  latestPublishedVersion: string | null
  name: string
  referenceCount: number
  type: string
}

export type PublishedThemeVersion = {
  assetId: string
  assetKey: string
  version: string
}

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

export function createDraft(assetId: string, baseVersion: string): Promise<{ draftId: string; revision: number }> {
  return request(`/api/v1/assets/${encodeURIComponent(assetId)}/drafts`, {
    body: JSON.stringify({ baseVersion }),
    method: 'POST',
  })
}

export function getDraft(draftId: string): Promise<ThemeDraftResponse> {
  return request(`/api/v1/drafts/${encodeURIComponent(draftId)}`)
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

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...options,
    headers: {
      'content-type': 'application/json',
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
