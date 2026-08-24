# Component Assets Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add six configurable, versioned common components to the existing component asset package and expose their exact definitions to Design Profiles and Skill Context.

**Architecture:** The existing `@org/ui-vue` remains one published asset package. A shared whitelist defines component schemas and validates `componentOverrides`; Vue previews consume the same draft payload immediately. Profile and Skill Context remain version-locked to the package, with no new asset type.

**Tech Stack:** Vue 3, Element Plus controlled wrappers, Pinia, Fastify, better-sqlite3, TypeScript, Vitest.

**Spec:** `docs/superpowers/specs/2026-08-24-component-assets-design.md`

## Global Constraints

- Editable components are exactly `AppButton`, `AppInput`, `AppSelect`, `AppForm`, `AppTable`, `AppDialog`.
- `AppTag`, `AppAlert`, `AppEmpty` are fixed feedback definitions, without editor controls.
- Product pages import only from `apps/web/src/ui`; they never import Element Plus directly.
- Only schema-declared keys and ranges may persist in component-package drafts or publications.
- Profiles, Context and lockfiles use explicit published versions; no `latest` resolution.
- No arbitrary CSS, custom-code upload, new asset types, DatePicker, Upload, or Tree.

---

### Task 1: Component schema, seeds, and server validation

**Files:**
- Create: `packages/contracts/src/components.ts`, `tests/api/component-assets.test.ts`
- Modify: `packages/contracts/src/asset.ts`, `apps/api/src/db/seed.ts`, `apps/api/src/routes/drafts.ts`, `apps/api/src/server.ts`, `tests/api/seed.test.ts`

**Interfaces:** Produces `COMPONENT_DEFINITIONS`, `getComponentSchema(id)`, and `validateComponentPackagePayload(payload)`. Adds `GET /api/v1/component-schemas`.

- [ ] **Step 1: Write the failing tests**

```ts
it('seeds six editable and three fixed definitions', () => {
  expect(componentPackage.payload.components).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: 'AppInput', editor: expect.any(Object) }),
    expect.objectContaining({ id: 'AppDialog', editor: expect.any(Object) }),
    expect.objectContaining({ id: 'AppEmpty', editor: null }),
  ]))
})

it('rejects unknown component fields and out-of-range values', async () => {
  const response = await patchDraft({ componentOverrides: { AppInput: { arbitraryCss: 'x', height: 999 } } })
  expect(response.statusCode).toBe(400)
  expect(response.json().code).toBe('COMPONENT_OVERRIDE_INVALID')
})
```

- [ ] **Step 2: Run RED**

Run: `npm test -- tests/api/component-assets.test.ts tests/api/seed.test.ts`  
Expected: FAIL because definitions and validator do not exist.

- [ ] **Step 3: Implement the smallest shared contract**

```ts
export function validateComponentPackagePayload(payload: Record<string, unknown>): string[] {
  // Validate component id, declared key, value type and min/max from COMPONENT_DEFINITIONS.
}
```

Seed the nine definitions, preserve legacy-seed compatibility, register the schema endpoint, and call validation before draft persistence.

- [ ] **Step 4: Run GREEN**

Run: `npm test -- tests/api/component-assets.test.ts tests/api/seed.test.ts tests/api/drafts.test.ts`  
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/contracts apps/api tests/api
git commit -m "feat: add component asset schemas"
```

### Task 2: Controlled wrappers and deterministic fixtures

**Files:**
- Create: `apps/web/src/preview/ComponentPreviewFixture.vue`, `apps/web/src/preview/component-fixtures.ts`, `apps/web/src/ui/AppForm.vue`, `apps/web/src/ui/AppDialog.vue`, `apps/web/src/ui/AppTag.vue`, `apps/web/src/ui/AppAlert.vue`, `apps/web/src/ui/AppEmpty.vue`, `tests/web/component-fixtures.test.ts`
- Modify: `apps/web/src/ui/AppButton.vue`, `apps/web/src/ui/AppInput.vue`, `apps/web/src/ui/AppSelect.vue`, `apps/web/src/ui/AppTable.vue`

**Interfaces:** Consumes the Task 1 definition/override types. Produces `ComponentPreviewFixture` with `{ componentId, overrides }` and a `buildPreviewStyle()` helper.

- [ ] **Step 1: Write the failing tests**

```ts
it.each(['AppInput', 'AppSelect', 'AppForm', 'AppTable', 'AppDialog'])('maps %s to a fixture', (id) => {
  expect(COMPONENT_FIXTURE_IDS[id]).toBeTruthy()
})

it('converts input height to a scoped preview variable', () => {
  expect(buildPreviewStyle('AppInput', { height: 40 })).toMatchObject({ '--sd-input-height': '40px' })
})
```

- [ ] **Step 2: Run RED**

Run: `npm test -- tests/web/component-fixtures.test.ts`  
Expected: FAIL because fixture registry and style helper do not exist.

- [ ] **Step 3: Implement the fixtures**

Render deterministic input focus/error, select open/selected, form required/error, table hover/empty, dialog loading, and the fixed feedback group. Convert only schema-approved overrides to component-scoped CSS variables.

- [ ] **Step 4: Run GREEN**

Run: `npm test -- tests/web/component-fixtures.test.ts tests/web/editor.test.ts`  
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/ui apps/web/src/preview tests/web
git commit -m "feat: add controlled component previews"
```

### Task 3: Schema-driven component editor

**Files:**
- Create: `tests/web/component-editor.test.ts`
- Modify: `apps/web/src/pages/ThemeEditorPage.vue`, `apps/web/src/services/api.ts`, `apps/web/src/stores/editor.ts`, `apps/web/src/App.vue`

**Interfaces:** Editor store exposes `selectedComponentId`, `componentSchemas`, and `updateComponentOverride(componentId, key, value)`; it consumes the Task 1 endpoint and Task 2 fixture.

- [ ] **Step 1: Write the failing tests**

```ts
it('updates only the selected AppTable override', async () => {
  await store.loadComponentSchemas()
  store.selectComponent('AppTable')
  store.updateComponentOverride('AppTable', 'rowHeight', 48)
  expect(store.draft.payload.componentOverrides).toMatchObject({ AppTable: { rowHeight: 48 } })
})

it('does not expose arbitrary CSS controls', () => {
  expect(componentInspectorTabs).not.toContain('advancedCss')
})
```

- [ ] **Step 2: Run RED**

Run: `npm test -- tests/web/component-editor.test.ts`  
Expected: FAIL because schema selection and override mutation are absent.

- [ ] **Step 3: Implement the minimal editor flow**

```ts
function updateComponentOverride(componentId: EditableComponentId, key: string, value: unknown) {
  // Reject a missing schema key locally; update only componentOverrides[componentId][key].
  // Reuse the existing optimistic preview and debounced draft save.
}
```

Open six components in the existing left tree, fixed feedback entries as read-only, Task 2 fixture in the center and Schema-derived controls on the right. Keep the current advanced-CSS locked explanation.

- [ ] **Step 4: Run GREEN**

Run: `npm test -- tests/web/component-editor.test.ts tests/web/editor.test.ts tests/api/component-assets.test.ts`  
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/pages apps/web/src/services apps/web/src/stores apps/web/src/App.vue tests/web
git commit -m "feat: add schema driven component editor"
```

### Task 4: Exact Profile and Skill Context metadata

**Files:**
- Modify: `apps/api/src/services/profile-resolver.ts`, `apps/api/src/services/lockfile-service.ts`, `apps/web/src/pages/ProfileVersionPage.vue`, `tests/api/skill-context.test.ts`, `tests/api/profiles.test.ts`

**Interfaces:** Context component entries become `{ id, version, aiRules, overrides }`, resolved only from the component package version locked in the immutable Profile manifest.

- [ ] **Step 1: Write the failing tests**

```ts
it('returns exact locked definitions and overrides', async () => {
  const context = await getSkillContext('edu-admin@0.1.1')
  expect(context.components).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: 'AppDialog', version: '0.1.1', overrides: expect.any(Object) }),
  ]))
  expect(context.components).not.toContainEqual(expect.objectContaining({ version: 'latest' }))
})
```

- [ ] **Step 2: Run RED**

Run: `npm test -- tests/api/skill-context.test.ts tests/api/profiles.test.ts`  
Expected: FAIL because override metadata is absent.

- [ ] **Step 3: Implement immutable context resolution**

```ts
function resolveContextComponents(packagePayload: Record<string, unknown>, packageVersion: string) {
  // Parse the immutable payload only; attach overrides from that same payload.
}
```

Show six editable entries and active override counts in Profile detail. Do not add Profile-detail editing.

- [ ] **Step 4: Run GREEN**

Run: `npm test -- tests/api/skill-context.test.ts tests/api/profiles.test.ts`  
Expected: PASS; draft/unversioned/latest selectors remain rejected.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/services apps/web/src/pages tests/api
git commit -m "feat: expose locked component metadata to skill"
```

### Task 5: End-to-end regression and handoff documentation

**Files:**
- Modify: `README.md`, `docs/一期页面设计规范.md`, `tests/api/component-assets.test.ts`

**Interfaces:** Documents exact flow: copy `@org/ui-vue` → edit `AppTable` → publish `0.1.1` → lock Profile → request exact Context and lockfile.

- [ ] **Step 1: Write the failing flow test**

```ts
it('keeps a published AppTable rowHeight visible after Profile publication', async () => {
  const context = await createPublishedComponentProfile({ AppTable: { rowHeight: 48 } })
  expect(context.components.find((item) => item.id === 'AppTable')?.overrides).toEqual({ rowHeight: 48 })
})
```

- [ ] **Step 2: Run RED**

Run: `npm test -- tests/api/component-assets.test.ts`  
Expected: FAIL until complete asset-to-profile wiring exists.

- [ ] **Step 3: Add narrowly scoped documentation and helper wiring**

Document categories, configuration boundaries and exact selector use. Do not add product scope outside the approved components.

- [ ] **Step 4: Run all verification**

Run: `npm test && npm run typecheck && npm run build`  
Expected: all tests, type check and Vite build pass.

- [ ] **Step 5: Commit**

```bash
git add README.md docs tests
git commit -m "docs: document component asset workflow"
```
