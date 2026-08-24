export function requestAssetReturn(options: {
  hasUnsavedChanges: () => boolean
  navigate: () => void
  openConfirm: () => void
}): void {
  if (options.hasUnsavedChanges()) {
    options.openConfirm()
    return
  }
  options.navigate()
}

export async function saveAndLeave(options: {
  hasUnsavedChanges: () => boolean
  navigate: () => void
  saveNow: () => Promise<void>
}): Promise<boolean> {
  await options.saveNow()
  if (options.hasUnsavedChanges()) return false
  options.navigate()
  return true
}

export function discardAndLeave(options: {
  discardChanges: () => void
  navigate: () => void
}): void {
  options.discardChanges()
  options.navigate()
}

export function cancelAssetReturn(closeConfirm: () => void): void {
  closeConfirm()
}
