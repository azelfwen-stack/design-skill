# Asset Entry Usability Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let users resume an existing editable asset draft, deliberately create a new one, and open the Profile creation drawer through a stable hash route.

**Architecture:** The asset list adds read-only latest-draft metadata without altering draft writes or revision conflict behavior. The web app derives entry actions from an asset summary and resolves `#/profiles/new` into a Profiles page create state; drawer completion returns to the list route.

**Tech Stack:** Fastify, better-sqlite3, Vue 3, TypeScript, Vitest.

**Spec:** `.superpowers/sdd/2026-08-24-component-assets/task-5-brief.md`

## Global Constraints

- Editable assets are exactly the `education-light` theme and `@org/ui-vue` base component package.
- New drafts must use an explicit latest published version; `latest` remains invalid at the API boundary.
- Existing draft revision-conflict behavior and no-latest Profile contracts remain unchanged.
- Do not add draft edit, deletion, or cleanup capabilities.

---

### Task 1: Expose latest draft metadata

**Files:**
- Modify: `apps/api/src/routes/assets.ts`, `apps/web/src/services/api.ts`
- Test: `tests/api/drafts.test.ts`

- [ ] Write a failing API test that creates two theme drafts and expects the list item to expose the newest draft id and updated timestamp.
- [ ] Run `npm test -- tests/api/drafts.test.ts` and confirm the fields are absent.
- [ ] Select `latestDraftId` and `latestDraftUpdatedAt` with a deterministic update-time tie-breaker, then map them in the list response and client type.
- [ ] Re-run `npm test -- tests/api/drafts.test.ts` and confirm it passes.

### Task 2: Choose resume versus new draft in the asset list

**Files:**
- Create: `apps/web/src/asset-entry.ts`, `tests/web/asset-entry.test.ts`
- Modify: `apps/web/src/pages/AssetsPage.vue`

- [ ] Write a failing test that expects an editable asset with a draft to offer `继续编辑` before `新建草稿`, and a read-only asset to offer neither.
- [ ] Run `npm test -- tests/web/asset-entry.test.ts` and confirm the module is missing.
- [ ] Implement the minimal action derivation, make AssetsPage resume the recorded draft without an API call, and create an explicit published-base draft only for the new-draft action.
- [ ] Re-run `npm test -- tests/web/asset-entry.test.ts` and confirm it passes.

### Task 3: Route Profile creation through the drawer

**Files:**
- Create: `apps/web/src/routes.ts`, `tests/web/routes.test.ts`
- Modify: `apps/web/src/App.vue`, `apps/web/src/pages/AssetsPage.vue`, `apps/web/src/pages/ProfilesPage.vue`

- [ ] Write a failing test that maps `#/profiles/new` to Profile create state and `#/profiles` to Profile list state.
- [ ] Run `npm test -- tests/web/routes.test.ts` and confirm the route resolver is missing.
- [ ] Implement the route resolver; pass create state to ProfilesPage; open only after its assets load; return to `#/profiles` when the drawer is cancelled, closed, or successfully created.
- [ ] Re-run `npm test -- tests/web/routes.test.ts` and confirm it passes.

### Task 4: Verify and hand off

**Files:**
- Create: `.superpowers/sdd/2026-08-24-component-assets/task-5-report.md`

- [ ] Run `npm test`, `npm run typecheck`, and `npm run build`.
- [ ] Record the red-green and full-verification evidence in the task report.
- [ ] Commit only Task 5 files, leaving pre-existing untracked files untouched.
