# Task 1 report — Theme package contracts, persistence and seed migration

## RED proof

Ran `npm test -- tests/api/theme-packages.test.ts tests/api/seed.test.ts` before production edits.

- Contract tests failed because `validateThemePackageManifest` and `validateThemePackageDraftPayload` did not exist.
- Persistence test failed with `no such table: theme_package_versions`.
- The additive seed assertion failed with `no such table: theme_packages`.

## GREEN proof

- `npm test -- tests/api/theme-packages.test.ts tests/api/seed.test.ts` — 2 files, 7 tests passed.
- `npm run typecheck` — passed.
- `npm test -- --maxWorkers=1 --minWorkers=1` — 18 files, 138 tests passed.
- `git diff --check` — passed.

## Files

- Added `packages/contracts/src/theme-package.ts` with strict manifest, draft and source validators.
- Added migration-safe Theme package tables, indexes and immutable published-version triggers in `apps/api/src/db/schema.ts`.
- Extended `apps/api/src/db/seed.ts` with the idempotent `education-admin-base@0.1.0` seed, locking the required asset versions and existing `themeDefaults`.
- Added `tests/api/theme-packages.test.ts`; extended the existing idempotency test in `tests/api/seed.test.ts`.

## Concerns

- This task creates the persistence and contract foundation only. Theme package routes, draft workflows, publishing and UI are intentionally deferred to Tasks 2–4.
