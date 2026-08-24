type AssetEntry = {
  id: string
  key: string
  latestDraftId: string | null
  latestPublishedVersion: string | null
  type: string
}

export type AssetEntryAction = { kind: 'new' | 'resume'; label: '继续编辑' | '新建草稿' }

export function assetEntryActions(asset: AssetEntry): AssetEntryAction[] {
  if (!isEditableAsset(asset)) return []
  return asset.latestDraftId
    ? [{ kind: 'resume', label: '继续编辑' }, { kind: 'new', label: '新建草稿' }]
    : [{ kind: 'new', label: '新建草稿' }]
}

function isEditableAsset(asset: AssetEntry): boolean {
  return (asset.key === 'education-light' && asset.type === 'theme')
    || (asset.key === '@org/ui-vue' && asset.type === 'base_component')
}
