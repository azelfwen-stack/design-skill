import type { ComponentDefinition } from './components.js'

export type AssetType = 'base_component' | 'theme' | 'icon_map' | 'pattern'

export type ComponentPackagePayload = {
  componentOverrides: Record<string, Record<string, unknown>>
  components: readonly ComponentDefinition[]
  version: string
}

export type PublishedAssetVersion = {
  id: string
  assetId: string
  version: string
  status: 'published'
  payload: Record<string, unknown>
}
