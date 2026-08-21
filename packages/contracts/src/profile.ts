export type DesignProfileManifest = {
  assets: Array<{
    assetKey: string
    assetVersionId: string
    version: string
  }>
}

export type PublishedDesignProfileVersion = {
  id: string
  profileId: string
  version: string
  status: 'published'
  manifest: DesignProfileManifest
}
