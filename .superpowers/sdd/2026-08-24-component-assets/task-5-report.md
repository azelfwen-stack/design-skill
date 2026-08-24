# Task 5 Report — Usable asset entries, Profile creation and draft lifecycle

## Delivered

- `GET /api/v1/assets` now exposes read-only `latestDraftId` and `latestDraftUpdatedAt` metadata, selecting the newest draft by update time with a deterministic row tie-breaker. Draft creation, saving, publication, and optimistic revision-conflict behavior were not changed.
- Asset rows treat both `education-light` and `@org/ui-vue` as editable. A row with a draft shows primary `继续编辑`, opening that exact draft; it also shows `新建草稿`, which creates a draft from the explicit latest published version. Read-only assets show no draft action.
- The base-component filter continues to request `base_component` assets, so `@org/ui-vue` is visible and actionable. The surrounding copy now names both editable asset types.
- `#/profiles/new` resolves to the Profiles page with creation requested. The drawer opens only after the published assets have loaded. AssetsPage entry points and the Profiles page primary button target this route; cancellation and successful creation return to `#/profiles`.

## TDD evidence

1. API RED: `tests/api/drafts.test.ts` added the newest-draft list assertion. It failed because the response only included `draftCount` and aggregate `lastUpdated`, with no latest draft id or timestamp.
2. Web RED: `tests/web/asset-entry.test.ts` and `tests/web/routes.test.ts` failed because the action selector and hash-route resolver did not exist.
3. GREEN: `npm test -- tests/api/drafts.test.ts tests/web/asset-entry.test.ts tests/web/routes.test.ts` passed: 3 files, 11 tests.

## Full verification

- `npm test` — passed: 11 files, 93 tests.
- `npm run typecheck` — passed.
- `npm run build` — passed. The initial sandboxed build could not read the Vite configuration directory; the same project build succeeded when run with the required external filesystem permission. Vite emitted only existing third-party `@vueuse/core` PURE-annotation warnings.

## Scope preserved

- No draft edit, delete, cleanup, or conflict-semantic changes.
- Profile asset choices remain explicit published version IDs; no `latest` Profile selector was introduced.

## P1 follow-up — browser Back/manual Profile hash changes

- Root cause: `App.vue` reuses `ProfilesPage` while switching between `#/profiles/new` and `#/profiles`; the page watcher previously opened the drawer only for `openCreate: true` and did not close an existing drawer for `false`.
- RED: the new `profileCreateDrawerOpen(true, true) → profileCreateDrawerOpen(false, true)` route-state test failed because the route-to-drawer synchronizer did not exist.
- Fix: the watcher now synchronizes drawer state in both directions through the same route-state helper, retaining the existing “wait until assets load before opening” condition.
- GREEN: `tests/web/routes.test.ts` passed (2 tests). Full verification after the fix: `npm test` passed (11 files, 94 tests) and `npm run typecheck` passed.
