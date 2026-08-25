# Theme Package Workspace Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make a Theme package the sole first-level object in the asset center, with a consistent four-part Theme workspace and exact immutable dependency locking.

**Architecture:** Add an immutable Theme package manifest above the existing asset-version primitives, while retaining assets and legacy Profile manifests for compatibility. Theme package versions lock precise component/icon/pattern asset versions and editable v2 Theme data; theme drafts persist editable data plus locked dependencies. The web library consumes only Theme summaries; the existing component and Theme editors become sections of one Theme workspace.

**Tech Stack:** Vue 3, Pinia, Element Plus, Fastify 5, better-sqlite3, TypeScript, Vitest.

**Spec:** `docs/superpowers/specs/2026-08-25-theme-package-workspace-design.md`

## Global Constraints

- Theme library contains Theme packages only; assets remain internal dependency records.
- Every Theme editor left navigation has Global Token, Base Components, Icon Map, Page Pattern in that exact order.
- Icon Map and Page Pattern are explicit read-only locked dependencies in phase one.
- Clone and version-draft always begin from an explicit published Theme version; reject `latest`.
- Published Theme package versions, old asset versions and old Profile manifests are immutable.
- Any confirmed UI/logic change updates `docs/v1.0-平台说明与迭代知识库.md` in the same delivery.

---

### Task 1: Theme package contracts, persistence and seed migration

**Files:**
- Create: `packages/contracts/src/theme-package.ts`
- Modify: `apps/api/src/db/schema.ts`
- Modify: `apps/api/src/db/seed.ts`
- Create: `tests/api/theme-packages.test.ts`
- Test: `tests/api/seed.test.ts`

**Interfaces:**
- Produces `ThemePackageManifest`, `ThemePackageDependency`, `ThemePackageDraftPayload` and validators.
- Adds `theme_packages`, `theme_package_versions`, `theme_package_drafts` with immutable published triggers and source metadata.
- Seeds `education-admin-base` as a base Theme package at `0.1.0`, locking `@org/ui-vue@0.1.0`, `education-icons@0.1.0`, `ListPage@0.1.0` and the existing normalized Theme v2 payload.

- [ ] **Step 1: Write failing persistence tests**

```ts
it('seeds one immutable base Theme package with exact four-part dependencies', () => {
  const row = db.prepare('SELECT manifest_json FROM theme_package_versions WHERE theme_key = ? AND version = ?')
    .get('education-admin-base', '0.1.0')
  expect(JSON.parse(row.manifest_json)).toMatchObject({
    baseComponent: { assetKey: '@org/ui-vue', version: '0.1.0' },
    iconMap: { assetKey: 'education-icons', version: '0.1.0' },
    pagePattern: { assetKey: 'ListPage', version: '0.1.0' },
    theme: { schemaVersion: 2 },
  })
})
```

- [ ] **Step 2: Run RED**

Run: `npm test -- tests/api/theme-packages.test.ts tests/api/seed.test.ts`  
Expected: FAIL because Theme package storage and seed do not exist.

- [ ] **Step 3: Add contracts/schema/seed minimally**

Implement strict manifest validation: exactly one of each dependency, explicit versions, valid ThemePayloadV2, optional source Theme key/version only for copies. Use `CREATE TABLE IF NOT EXISTS` migration-safe schema and immutable update/delete triggers matching `asset_versions`.

- [ ] **Step 4: Run GREEN and commit**

Run: `npm test -- tests/api/theme-packages.test.ts tests/api/seed.test.ts && npm run typecheck`  
Commit: `feat: add immutable theme package manifests`

### Task 2: Theme package library, copy and version-draft APIs

**Files:**
- Create: `apps/api/src/routes/theme-packages.ts`
- Modify: `apps/api/src/server.ts`
- Create: `tests/api/theme-package-routes.test.ts`
- Test: `tests/api/drafts.test.ts`

**Interfaces:**
- `GET /api/v1/theme-packages?scope=all|base` returns Theme summaries only.
- `POST /api/v1/theme-packages/:themeKey/drafts` accepts exact `{ baseVersion }` and creates same-theme draft.
- `POST /api/v1/theme-packages/:themeKey/copies` accepts exact `{ baseVersion, key, name }` and creates a new Theme package draft with source metadata.
- `GET/PATCH /api/v1/theme-package-drafts/:draftId` returns/saves editable Theme + base component overrides and locked read-only icon/pattern dependencies.

- [ ] **Step 1: Write failing route tests**

```ts
it('lists only Theme packages and creates a copy with immutable source metadata', async () => {
  const copied = await server.inject({ method: 'POST', url: '/api/v1/theme-packages/education-admin-base/copies',
    payload: { baseVersion: '0.1.0', key: 'teaching-ops', name: '教研运营主题' } })
  expect(copied.statusCode).toBe(201)
  expect(copied.json()).toMatchObject({ themeKey: 'teaching-ops', sourceThemeKey: 'education-admin-base', sourceThemeVersion: '0.1.0' })
})
```

- [ ] **Step 2: Run RED**

Run: `npm test -- tests/api/theme-package-routes.test.ts tests/api/drafts.test.ts`  
Expected: FAIL with route missing.

- [ ] **Step 3: Implement routes and conflict rules**

Reject non-published/missing bases, `latest`, duplicate theme keys, malformed manifest updates, and attempts to alter icon/pattern dependency references in a draft. Reuse optimistic revision behavior.

- [ ] **Step 4: Run GREEN and commit**

Run: `npm test -- tests/api/theme-package-routes.test.ts tests/api/drafts.test.ts && npm run typecheck`  
Commit: `feat: add theme package library workflows`

### Task 3: Publish and Profile/Skill resolution compatibility

**Files:**
- Modify: `apps/api/src/services/publish-service.ts`
- Modify: `apps/api/src/routes/profiles.ts`
- Modify: `apps/api/src/services/profile-resolver.ts`
- Modify: `apps/api/src/services/lockfile-service.ts`
- Test: `tests/api/profiles.test.ts`
- Test: `tests/api/skill-context.test.ts`

**Interfaces:**
- Publishing Theme package draft creates immutable package version and preserves inherited read-only dependencies.
- New Profile draft selection uses `themePackageVersionId`; legacy four-asset selection remains valid for old records only.
- Skill Context resolves a package manifest to existing compatible base/theme/icon/pattern outputs.

- [ ] **Step 1: Write failing compatibility tests**

```ts
it('locks one published Theme package version for a new Profile while legacy manifests still resolve', async () => {
  const saved = await savePackageProfile(server, 'education-admin-base@0.1.0')
  expect(saved.manifest.themePackageVersionId).toBeDefined()
  expect((await legacySkillContext(server)).statusCode).toBe(200)
})
```

- [ ] **Step 2: Run RED**

Run: `npm test -- tests/api/profiles.test.ts tests/api/skill-context.test.ts`  
Expected: FAIL because Profile resolver only accepts four separate selections.

- [ ] **Step 3: Implement dual manifest resolver**

For a package selection, resolve manifest dependencies to exact asset versions before creating Profile/Skill output. Never rewrite legacy manifest JSON; reject mixed legacy/package selections.

- [ ] **Step 4: Run GREEN and commit**

Run: `npm test -- tests/api/profiles.test.ts tests/api/skill-context.test.ts && npm run typecheck`  
Commit: `feat: lock theme packages in profiles and skills`

### Task 4: Theme library UI and unified editor navigation

**Files:**
- Modify: `apps/web/src/services/api.ts`
- Modify: `apps/web/src/pages/AssetsPage.vue`
- Modify: `apps/web/src/pages/ThemeEditorPage.vue`
- Modify: `apps/web/src/stores/editor.ts`
- Create: `apps/web/src/pages/ThemePackageCreateDialog.vue`
- Create: `tests/web/theme-library.test.ts`
- Test: `tests/web/editor.test.ts`

**Interfaces:**
- Web client calls `listThemePackages`, `createThemePackageDraft`, `copyThemePackage`, and package draft APIs.
- `ThemeEditorPage` uses a Theme package draft response and always renders four root navigation items.

- [ ] **Step 1: Write failing UI behavior tests**

```ts
it('renders Theme packages only and offers version iteration and copy actions', async () => {
  const source = await readFile(resolve('apps/web/src/pages/AssetsPage.vue'), 'utf8')
  expect(source).toContain('主题库')
  expect(source).not.toContain('基础组件</SdTreeItem>')
  expect(source).toContain('创建主题副本')
})

it('keeps all four Theme workspace sections visible for every Theme draft', async () => {
  const source = await readFile(resolve('apps/web/src/pages/ThemeEditorPage.vue'), 'utf8')
  expect(source).toContain('全局 Token')
  expect(source).toContain('基础组件')
  expect(source).toContain('图标映射')
  expect(source).toContain('页面模式')
})
```

- [ ] **Step 2: Run RED**

Run: `npm test -- tests/web/theme-library.test.ts tests/web/editor.test.ts`  
Expected: FAIL because existing list is asset-type based and editor branches by separate draft types.

- [ ] **Step 3: Implement Theme library and editor sections**

Replace type filter/tree with Theme scopes; add create-copy dialog with source version and name/key validation. Keep continue/edit, version draft and return confirmation. Render Global Token and Base Components editors as existing sections; render Icon Map/Page Pattern cards with locked key/version/source and `只读` labels.

- [ ] **Step 4: Run GREEN and commit**

Run: `npm test -- tests/web/theme-library.test.ts tests/web/editor.test.ts tests/web/routes.test.ts && npm run typecheck`  
Commit: `feat: make themes the asset workspace`

### Task 5: Documentation, visual acceptance and final regression

**Files:**
- Modify: `docs/v1.0-平台说明与迭代知识库.md`
- Test: all affected API/web suites

- [ ] **Step 1: Update knowledge base in the same delivery**

Replace asset-type-first descriptions with the Theme package model, copy/version semantics, four editor sections, read-only phase-one dependency boundary, Profile package locking, legacy compatibility and API list.

- [ ] **Step 2: Verify user journey manually**

At desktop width: open Theme library, create a copy from base `0.1.0`, verify new Theme draft shows all four left items, inspect read-only icon/pattern version cards, save/publish, create Profile from exact Theme version, and verify Skill Context returns locked dependencies.

- [ ] **Step 3: Run final automated checks**

Run:

```powershell
npm test -- --maxWorkers=1 --minWorkers=1
npm run typecheck
npm run build
git diff --check
```

- [ ] **Step 4: Commit**

Commit: `docs: document theme package workspace`

## Plan self-review

- Every specification requirement maps to Tasks 1–5.
- Contracts flow from Task 1 to API workflows, then Profile compatibility, then UI.
- No task duplicates Theme defaults or mutates published history.
- The knowledge base is explicitly updated in Task 5 as required.
