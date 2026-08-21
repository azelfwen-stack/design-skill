export type AssetType = 'base_component' | 'theme' | 'icon_map' | 'pattern'

export type PublishedAssetVersion = {
  id: string
  assetId: string
  version: string
  status: 'published'
  payload: Record<string, unknown>
}
