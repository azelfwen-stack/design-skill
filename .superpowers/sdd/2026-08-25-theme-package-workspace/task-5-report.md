# Task 5 report

## Delivered scope

- Changed new Design Profile creation from four independently editable asset selectors to one exact published Theme package version selector.
- Extended the existing Theme package summary response with `latestPublishedVersionId`; the page exposes only summaries that have both an exact published version and its ID, so drafts, missing versions and `latest` are not selectable.
- Submitted only `{ revision, themePackageVersionId }` through the existing Profile draft endpoint.
- Displayed Global Token, base component, icon map and page pattern as four locked read-only summaries before Profile creation and publication.
- Preserved legacy Profile display and read compatibility: legacy `education-light` manifests retain their existing label, while package Profiles show `themeKey@version` and unknown older package IDs still have a stable exact fallback label.
- Replaced the asset-type-first knowledge base with the shipped Theme package workspace behavior, accurate all/base scopes, copy/version semantics, fixed editor sections, edit boundaries, Profile locking, compatibility rules, current endpoints and explicit exclusions.

## TDD evidence

- Initial RED: the focused API/web run had four expected failures because Theme summaries omitted the exact published version ID and the Profile package option, locked-summary and compatible-label helpers did not exist.
- Initial GREEN: `npm test -- tests/web/profiles.test.ts tests/api/theme-package-routes.test.ts tests/web/theme-library.test.ts` passed 20 tests after the minimal API/client/page implementation.
- Browser-found publish RED: a client regression reproduced that a body-less validation POST incorrectly declared `application/json`; Fastify rejected it before the publish handler.
- Publish GREEN: the request wrapper now adds JSON content type only when a body exists; the expanded focused suite passed 27 tests and the browser publish completed.
- Browser-found navigation RED: the Theme library regression reproduced that a Vue template referenced unbound `window` directly for the Design Profile button.
- Navigation GREEN: the button now calls a script handler; the focused suite remained 27/27 and a clean browser tab navigated to `#/profiles/new` with no console error.

## Verification

- Focused: `npm test -- tests/web/editor.test.ts tests/web/profiles.test.ts tests/api/theme-package-routes.test.ts tests/web/theme-library.test.ts` — passed, 4 files and 27 tests.
- Full: `npm test -- --maxWorkers=1 --minWorkers=1` — passed, 21 files and 166 tests.
- `npm run typecheck` — passed.
- `npm run build` — passed outside the filesystem sandbox after the known Vite config traversal restriction; 1668 modules transformed.
- `git diff --check` — passed; only the repository's LF-to-CRLF notices were printed.

## Isolated browser acceptance

- Started an isolated in-memory Fastify service on `127.0.0.1:8895` and an isolated Vite service on `127.0.0.1:4195`; verified at 1440 × 900 and stopped both afterward.
- Opened the Theme library, created `task5-acceptance` from `education-admin-base@0.1.0`, and confirmed the editor always showed Global Token, Base Components, Icon Map and Page Pattern.
- Inspected the Icon Map and Page Pattern cards: both showed exact key/version/source and the phase-one read-only state.
- Published `task5-acceptance@0.1.1` after the request-header regression fix.
- Created `task5-profile@0.1.0` from the exact package version and verified the pre-submit summaries locked `task5-acceptance@0.1.1`, `@org/ui-vue@0.1.0`, `education-icons@0.1.0` and `ListPage@0.1.0`.
- Opened the published Profile detail and verified Skill Context and Lockfile contained the package Theme, component baseline, icons, pattern and `theme-package-version:task5-acceptance:0.1.1`.
- Final clean-tab checks found meaningful content, no Vite error overlay and zero console errors.

## Files

- Modified `apps/api/src/routes/theme-packages.ts`.
- Modified `apps/web/src/pages/AssetsPage.vue`.
- Modified `apps/web/src/pages/ProfilesPage.vue`.
- Created `apps/web/src/profile-theme-packages.ts`.
- Modified `apps/web/src/services/api.ts`.
- Replaced stale current-behavior text in `docs/v1.0-平台说明与迭代知识库.md`.
- Extended `tests/api/theme-package-routes.test.ts`, `tests/web/editor.test.ts` and `tests/web/theme-library.test.ts`.
- Created `tests/web/profiles.test.ts`.

## Boundaries

- No version-history endpoint or page was added; the Profile UI selects the exact latest published version exposed by each Theme summary.
- No ownership scope, independent icon/pattern editing, custom CSS, font system, dark mode or Profile re-edit page was added or documented as shipped.
- The server's legacy four-asset Profile contract remains readable for historical records, but the new web creation flow never submits it.
- No root `task-*-review.md` file was touched or staged.
