export type AppRoute =
  | { kind: 'assets' }
  | { draftId: string; kind: 'editor' }
  | { kind: 'profiles'; openCreate: boolean }
  | { kind: 'profileVersion'; profileKey: string; version: string }

export function resolveRoute(hash: string): AppRoute {
  const draft = hash.match(/^#\/editor\/theme\/(.+)$/)
  if (draft) return { draftId: draft[1], kind: 'editor' }

  if (hash === '#/profiles/new') return { kind: 'profiles', openCreate: true }
  if (hash === '#/profiles') return { kind: 'profiles', openCreate: false }

  const profileVersion = hash.match(/^#\/profiles\/([^/]+)\/versions\/([^/]+)$/)
  if (profileVersion) return { kind: 'profileVersion', profileKey: profileVersion[1], version: profileVersion[2] }

  return { kind: 'assets' }
}

export function profileCreateDrawerOpen(openCreate: boolean, assetsLoaded: boolean): boolean {
  return openCreate && assetsLoaded
}
