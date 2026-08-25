# Task 5 independent review

**Range reviewed:** `179a15b..3e778dc`
**Result:** Finding — not ready to pass unchanged.

## Finding

### P1 — Returning from `#/profiles/new` to `#/profiles` does not close an already-open creation drawer

`ProfilesPage` watches `openCreate`, but `openDrawerForRoute()` only performs work when the prop is `true` (`apps/web/src/pages/ProfilesPage.vue:53,82-84`). `App.vue` keeps the same `ProfilesPage` component instance for both hash routes and only changes that prop (`apps/web/src/App.vue:26`). Therefore, after opening `#/profiles/new`, browser Back or any direct hash change to `#/profiles` leaves `isDrawerOpen` true even though the resolved route has `openCreate: false`.

This breaks the stable route-state contract: `#/profiles` should remain the list state. Cancellation and successful creation do call `closeDrawer()`, so those two UI paths work; the missing route-to-closed transition remains user-visible through hash navigation/history.

Suggested minimal fix: make the prop watcher explicitly set `isDrawerOpen.value = false` when `openCreate` becomes false (or make the drawer state fully derived from the route), and add a test for the `true -> false` route transition.

## Confirmed behavior

- Asset-list metadata selects `latestDraftId` and `latestDraftUpdatedAt` from the same newest-draft ordering (`updated_at DESC, rowid DESC`), and exposes them read-only in the list response.
- Exactly `education-light` themes and the `@org/ui-vue` base-component package receive actions. With a latest draft, action order is primary `继续编辑` then `新建草稿`; other asset types receive no draft action.
- Resume uses the recorded draft ID without creating a draft. New draft creation supplies the explicit latest published version. The API still rejects `latest` and preserves optimistic revision-conflict behavior.
- The base-component filter uses `base_component`, and the component draft route loads in the existing asset editor, which branches by returned draft type.
- Both AssetsPage Profile entry points and the ProfilesPage primary button target `#/profiles/new`; loading the route initially opens the drawer only after assets load. Cancel and successful creation return to `#/profiles`.
- Profile resolution continues to require explicit published asset-version IDs; no `latest` Profile selector was added.

## Verification

- `npm test` — pass, 11 files / 93 tests.
- `npm run typecheck` — pass.
- `npm run build` — pass when granted the required Vite configuration-directory read permission; only existing third-party `@vueuse/core` PURE-annotation warnings appeared.
- `git diff --check 179a15b..3e778dc` — pass.

## Scope

The diff is limited to Task 5 implementation, tests, plan, and task report. The pre-existing untracked `task-3-review.md` was left untouched.

## Specification wording update

- Corrected `docs/superpowers/specs/2026-08-24-global-theme-tokens-v1.1-design.md`: the preview footer now aggregates `impacts` for the current Theme Schema section and shows the runtime component count and names. It no longer claims a fixed five-component/twelve-variable scope.
- Searched `docs/` for the stale fixed wording and equivalent `5`/`12` impact phrasing; no other inconsistent occurrences were found.
