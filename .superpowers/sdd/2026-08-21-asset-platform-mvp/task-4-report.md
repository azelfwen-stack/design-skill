# Task 4 Report: Version-Locked Design Profiles

## RED evidence

Before Profile production code existed, `npm test -- tests/api/profiles.test.ts` exercised four new API scenarios and all failed for the expected missing-route reason: `POST /api/v1/profiles` returned `404` where creation required `201`.

- selected `education-light@0.1.1`, `@org/ui-vue@0.1.0`, `education-icons@0.1.0`, and `ListPage@0.1.0` could not yet be saved or published;
- draft and absent asset-version IDs could not yet return `422 ASSET_VERSION_NOT_PUBLISHED`;
- an incompatible base selection could not yet return `422 BASELINE_INCOMPATIBLE`;
- a published Profile manifest had no immutable-version PATCH guard.

## GREEN evidence

- `npm test -- tests/api/profiles.test.ts`: 4 passed.
- `npm run typecheck`: passed.
- `npm test`: 22 passed across 5 test files.
- `npm run build`: passed. The build had to run outside the sandbox because sandboxed Vite config resolution was denied; Vite emitted two pre-existing third-party `@vueuse/core` pure-annotation warnings and completed.

## Delivered files

- `apps/api/src/db/schema.ts`: Profile draft persistence with optimistic revision state alongside existing immutable published-version triggers.
- `apps/api/src/services/profile-resolver.ts`: resolves only exact published asset-version IDs into the standard lock manifest and enforces the `@org/ui-vue@0.1.0` baseline.
- `apps/api/src/routes/profiles.ts`: create, draft read/update, publish, list, version detail, and explicit immutable-PATCH rejection routes; publication writes an audit log in the same transaction.
- `apps/api/src/server.ts`, `apps/api/src/routes/assets.ts`: registers the Profile API and supplies the exact latest published version ID needed by the controlled selector.
- `apps/web/src/pages/ProfilesPage.vue`, `apps/web/src/pages/ProfileVersionPage.vue`: Profile table, published-only version selector drawer, immutable version detail, request value, and lockfile preview. Both only import components from `src/ui`.
- `apps/web/src/App.vue`, `apps/web/src/pages/AssetsPage.vue`, `apps/web/src/services/api.ts`: Profile navigation and API client integration.
- `tests/api/profiles.test.ts`: API behavior coverage for publish, published-only selection, baseline compatibility, and immutable versions.

## Scope and concerns

No Skill Context API or browser-side Skill execution was added. The Profile drawer uses the exact published version ID returned with each asset's current published version; it never sends or renders `latest`. The API supports draft selection updates with optimistic revisions, while this MVP page intentionally covers creation-and-publish rather than a separate post-creation draft editor. Existing `design_profile_versions` database triggers remain the data-layer immutability safeguard; the API also returns `405 PROFILE_VERSION_IMMUTABLE` for PATCH attempts.

## Commit

`feat: add version-locked design profiles`
