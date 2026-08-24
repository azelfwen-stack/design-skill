# v1.1 全局主题 Token Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将 `education-light` 从仅包含 Button 字段的主题草稿升级为可版本化全局 Token、主题内 Button 默认值和可解释实时预览的主题资产。

**Architecture:** 在共享契约中定义 Theme v2 payload、运行时 Theme Schema 和旧 payload normalizer；API 负责草稿/发布校验及 Schema 输出；Web 编辑器只消费 API Schema，并通过 CSS 自定义属性将 Token 注入既有受控组件。组件包覆写继续独立存在，优先级高于主题 Token；Profile 仍锁定精确主题版本，Skill Context 输出 Theme schemaVersion 与完整 tokens。

**Tech Stack:** TypeScript、Vue 3、Pinia、Element Plus、Fastify、SQLite、Vitest、Vite。

**Spec:** `docs/superpowers/specs/2026-08-24-global-theme-tokens-v1.1-design.md`

## Global Constraints

- 只实现品牌/语义色、文字/背景/边框色、间距、圆角、阴影及 AppButton 主题内默认值；不实现字体、暗色模式和 CSS Patch。
- 发布版本、已发布 Profile manifest 和历史 `asset_versions` 不可改写。
- Theme 字段、编辑器控件、预览映射和接口校验必须共享同一份 Theme Schema；禁止前端第二份默认值表。
- 样式优先级固定为：组件内置安全默认值 < 全局主题 Token < 主题内组件默认值 < 组件包覆写 < 业务页面局部样式。
- 所有新增或完成的页面/逻辑改动必须在同一任务更新 `docs/v1.0-平台说明与迭代知识库.md`；未同步文档不视为完成。
- 每项功能先写失败测试并确认 RED，再编写最小实现；每个任务单独提交。

---

## 文件结构与职责

| 文件 | 责任 |
| --- | --- |
| `packages/contracts/src/theme.ts` | Theme v2 类型、默认值、分区定义、校验、legacy normalizer。 |
| `apps/api/src/services/token-validator.ts` | 调用共享 Theme v2 校验。 |
| `apps/api/src/routes/theme-schema.ts` | 输出 Theme 运行时 Schema 与影响映射。 |
| `apps/api/src/routes/assets.ts` | 从 legacy 发布版本创建 Theme v2 草稿。 |
| `apps/api/src/routes/drafts.ts` | Theme 草稿读取/保存的 v2 正规化与校验。 |
| `apps/api/src/server.ts` | 注册 Theme Schema 路由。 |
| `apps/web/src/services/api.ts` | Theme Schema API 类型与请求方法。 |
| `apps/web/src/stores/editor.ts` | Theme v2 草稿、Schema、分区选择与保存状态。 |
| `apps/web/src/pages/ThemeEditorPage.vue` | 四个真实分区、动态检查器、影响范围和主题预览。 |
| `apps/web/src/preview/ThemeTokenFixture.vue` | 按当前 Theme 分区展示多组件可见影响。 |
| `apps/web/src/theme/theme-style.ts` | 将 Theme payload 解析为可继承 CSS 自定义属性。 |
| `apps/web/src/ui/App*.vue` | 消费 Theme CSS 变量，保持组件覆写优先级。 |
| `apps/api/src/services/lockfile-service.ts` | 在 Skill Context 的 theme 中输出 schemaVersion。 |
| `docs/v1.0-平台说明与迭代知识库.md` | 同步实际完成的 v1.1 能力、页面与接口。 |

## Task 1: Theme v2 契约、校验与旧版本兼容

**Files:**

- Modify: `packages/contracts/src/theme.ts`
- Modify: `apps/api/src/services/token-validator.ts`
- Modify: `apps/api/src/db/seed.ts`
- Create: `tests/api/theme-v2-contract.test.ts`
- Test: `tests/api/seed.test.ts`

**Interfaces:**

- Produces `ThemePayloadV2`, `ThemeSectionId`, `ThemeSchema`, `themeSchema`, `themeDefaults`, `normalizeThemePayload(payload)`, `validateThemePayload(payload)` from `packages/contracts/src/theme.ts`.
- `normalizeThemePayload` maps only the known v1 flat Button payload into v2 defaults; it never writes to a published row.
- `validateThemePayload` rejects unknown fields and validates complete v2 payloads, returning `{ valid: boolean; errors: Record<string, string> }`.

- [ ] **Step 1: Write the failing contract tests**

```ts
import { describe, expect, it } from 'vitest'
import {
  normalizeThemePayload,
  validateThemePayload,
} from '../../packages/contracts/src/theme.js'

describe('Theme v2 contract', () => {
  it('maps the immutable v1 Button payload to a complete v2 theme without changing its source object', () => {
    const legacy = { buttonHeight: 36, colorPrimary: '#1677FF', horizontalPadding: 20, iconGap: 12, radius: 8, shadow: 'light' }
    expect(normalizeThemePayload(legacy)).toMatchObject({
      schemaVersion: 2,
      tokens: { color: { brandPrimary: '#1677FF' }, radius: { md: 8 } },
      components: { AppButton: { height: 36, horizontalPadding: 20, iconGap: 12 } },
    })
    expect(legacy).toEqual({ buttonHeight: 36, colorPrimary: '#1677FF', horizontalPadding: 20, iconGap: 12, radius: 8, shadow: 'light' })
  })

  it('rejects unknown v2 paths and non-ascending radius values', () => {
    const invalid = normalizeThemePayload({ buttonHeight: 32, colorPrimary: '#409EFF', radius: 8 })
    invalid.tokens.radius = { sm: 12, md: 8, lg: 16 }
    ;(invalid as Record<string, unknown>).extra = true
    expect(validateThemePayload(invalid)).toMatchObject({ valid: false })
  })
})
```

- [ ] **Step 2: Run the contract test to verify it fails**

Run: `npm test -- tests/api/theme-v2-contract.test.ts`

Expected: FAIL because the v2 exports and validation behavior do not exist.

- [ ] **Step 3: Implement the shared Theme v2 contract**

Implement a single `ThemePayloadV2` with exactly this root shape:

```ts
type ThemePayloadV2 = {
  schemaVersion: 2
  tokens: {
    color: Record<'brandPrimary' | 'success' | 'warning' | 'danger' | 'info' | 'textPrimary' | 'textRegular' | 'textSecondary' | 'backgroundPage' | 'backgroundSurface' | 'borderDefault', string>
    spacing: Record<'xs' | 'sm' | 'md' | 'lg' | 'xl', number>
    radius: Record<'sm' | 'md' | 'lg', number>
    shadow: Record<'card' | 'raised', 'none' | 'light' | 'medium'>
  }
  components: { AppButton: { height: 32 | 36 | 40; horizontalPadding: number; iconGap: number } }
}
```

Define `themeSchema` sections from the same defaults and field constraints. `normalizeThemePayload` must accept only the legacy flat keys already supported in v1.0 or an already-shaped v2 payload. Change the seed only for newly created database state; do not update existing rows.

- [ ] **Step 4: Point API token validation at the shared validator**

Replace the v1 Button-only type imports in `token-validator.ts` with `validateThemePayload`, preserving the public `{ valid, errors }` return shape used by publishing.

- [ ] **Step 5: Run targeted tests to verify GREEN**

Run: `npm test -- tests/api/theme-v2-contract.test.ts tests/api/seed.test.ts tests/api/publish.test.ts`

Expected: PASS; seed immutability assertions still pass.

- [ ] **Step 6: Commit**

```bash
git add packages/contracts/src/theme.ts apps/api/src/services/token-validator.ts apps/api/src/db/seed.ts tests/api/theme-v2-contract.test.ts tests/api/seed.test.ts
git commit -m "feat: add versioned global theme tokens"
```

## Task 2: Theme Schema API、草稿升级与发布校验

**Files:**

- Create: `apps/api/src/routes/theme-schema.ts`
- Modify: `apps/api/src/routes/assets.ts`
- Modify: `apps/api/src/routes/drafts.ts`
- Modify: `apps/api/src/server.ts`
- Modify: `apps/api/src/services/publish-service.ts`
- Create: `tests/api/theme-schema.test.ts`
- Test: `tests/api/drafts.test.ts`
- Test: `tests/api/publish.test.ts`

**Interfaces:**

- Produces `GET /api/v1/theme-schema` → `{ schemaVersion: 2, sections: ThemeSectionDefinition[] }`.
- Theme sections are exactly `colors`, `spacing`, `shape`, `componentDefaults`; every field includes `path`, `label`, `type`, constraints and `impacts: string[]`.
- Creating or reading an `education-light` draft returns a normalized v2 payload. Publishing accepts only a complete validated v2 payload.

- [ ] **Step 1: Write failing API tests**

```ts
it('returns a single runtime Theme Schema with all four editable sections', async () => {
  const response = await server.inject({ method: 'GET', url: '/api/v1/theme-schema' })
  expect(response.statusCode).toBe(200)
  expect(response.json()).toMatchObject({
    schemaVersion: 2,
    sections: expect.arrayContaining([
      expect.objectContaining({ id: 'colors' }),
      expect.objectContaining({ id: 'spacing' }),
      expect.objectContaining({ id: 'shape' }),
      expect.objectContaining({ id: 'componentDefaults' }),
    ]),
  })
})

it('creates a v2 draft from the immutable v1 education-light base', async () => {
  const created = await server.inject({
    method: 'POST',
    url: `/api/v1/assets/${encodeURIComponent('asset:education-light')}/drafts`,
    payload: { baseVersion: '0.1.0' },
  })
  expect(created.statusCode).toBe(201)
  const draft = await server.inject({ method: 'GET', url: `/api/v1/drafts/${encodeURIComponent(created.json().draftId)}` })
  expect(draft.json().payload).toMatchObject({ schemaVersion: 2, tokens: expect.any(Object), components: expect.any(Object) })
})
```

- [ ] **Step 2: Run targeted API tests to verify RED**

Run: `npm test -- tests/api/theme-schema.test.ts tests/api/drafts.test.ts tests/api/publish.test.ts`

Expected: FAIL because route and v2 draft normalization are missing.

- [ ] **Step 3: Implement Theme Schema route and normalize Theme drafts**

Register `registerThemeSchemaRoutes(server)` in `apps/api/src/server.ts`. In the asset draft creation path, normalize only `education-light` base payload before inserting draft JSON. In the draft read path, normalize legacy Theme draft payload in the response. In the PATCH path, require the v2 shape for Theme saves; never merge arbitrary Theme fields.

- [ ] **Step 4: Restrict publishing to v2 and preserve old versions**

Use `validateThemePayload` in `publish-service.ts`. Verify the database test reads `education-light@0.1.0` unchanged after publishing a new v2 version.

- [ ] **Step 5: Run targeted tests to verify GREEN**

Run: `npm test -- tests/api/theme-schema.test.ts tests/api/drafts.test.ts tests/api/publish.test.ts tests/api/skill-context.test.ts`

Expected: PASS; malformed v2 payload returns `DRAFT_PAYLOAD_INVALID` and legacy published JSON is unchanged.

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/routes/theme-schema.ts apps/api/src/routes/assets.ts apps/api/src/routes/drafts.ts apps/api/src/server.ts apps/api/src/services/publish-service.ts tests/api/theme-schema.test.ts tests/api/drafts.test.ts tests/api/publish.test.ts
git commit -m "feat: serve and persist theme token schemas"
```

## Task 3: Theme editor分区、动态检查器与草稿状态

**Files:**

- Modify: `apps/web/src/services/api.ts`
- Modify: `apps/web/src/stores/editor.ts`
- Modify: `apps/web/src/pages/ThemeEditorPage.vue`
- Create: `apps/web/src/theme/theme-style.ts`
- Create: `tests/web/theme-editor-v2.test.ts`
- Test: `tests/web/editor.test.ts`

**Interfaces:**

- Consumes `getThemeSchema(): Promise<{ schemaVersion: 2; sections: ThemeSectionDefinition[] }>`.
- Produces `editor.themeSchema`, `editor.selectedThemeSection`, `editor.updateThemePath(path, value)`, `editor.themeChangeEntries` and `toThemeCssVariables(theme: ThemePayloadV2)`.
- Theme editor uses `selectedThemeSection` values `colors | spacing | shape | componentDefaults`; no separate frontend field defaults are allowed.

- [ ] **Step 1: Write failing web tests**

```ts
it('loads the API Theme Schema and selects colors by default for a theme draft', async () => {
  const store = useEditorStore()
  await store.loadThemeSchema()
  expect(store.themeSchema.sections.map((section) => section.id)).toEqual(['colors', 'spacing', 'shape', 'componentDefaults'])
  expect(store.selectedThemeSection).toBe('colors')
})

it('renders actual theme navigation and never shows Button defaults in the colors inspector', async () => {
  const source = await readFile(resolve('apps/web/src/pages/ThemeEditorPage.vue'), 'utf8')
  expect(source).toContain("selectThemeSection('colors')")
  expect(source).toContain('组件默认值')
  expect(source).not.toContain('主按钮背景色<SdColorField')
})
```

- [ ] **Step 2: Run web tests to verify RED**

Run: `npm test -- tests/web/theme-editor-v2.test.ts tests/web/editor.test.ts`

Expected: FAIL because Theme Schema loading, section state and v2-only rendering do not exist.

- [ ] **Step 3: Implement API-driven Theme store behavior**

Extend the existing Pinia store rather than creating a second Theme store. Add `loadThemeSchema()` after a theme draft loads, path-safe immutable update logic for `updateThemePath`, and v2-aware saved/current payload comparison. Keep component package editing branches unchanged.

- [ ] **Step 4: Implement actual theme editor navigation and inspector**

Replace static left-tree theme entries with click handlers and active states. Derive right-panel fields from the selected API section. Use the existing `SdColorField`, `SdRange`, `SdNumberField` and `AppSelect`; render a token origin and impacts line for each field. Move Button height, Padding and Icon gap exclusively under `组件默认值 > Button`.

- [ ] **Step 5: Implement CSS variable conversion**

Create `toThemeCssVariables(theme)` to return only `--theme-*` values. It must map semantic token paths to stable CSS custom properties, for example `tokens.color.brandPrimary` → `--theme-color-brand-primary`, and return no Element Plus variables directly.

- [ ] **Step 6: Run web tests to verify GREEN**

Run: `npm test -- tests/web/theme-editor-v2.test.ts tests/web/editor.test.ts tests/web/routes.test.ts`

Expected: PASS; component editor routes and existing leave/save behavior remain unchanged.

- [ ] **Step 7: Commit**

```bash
git add apps/web/src/services/api.ts apps/web/src/stores/editor.ts apps/web/src/pages/ThemeEditorPage.vue apps/web/src/theme/theme-style.ts tests/web/theme-editor-v2.test.ts tests/web/editor.test.ts
git commit -m "feat: organize theme editor by token layers"
```

## Task 4: Token 消费组件与多组件实时预览

**Files:**

- Create: `apps/web/src/preview/ThemeTokenFixture.vue`
- Modify: `apps/web/src/ui/AppButton.vue`
- Modify: `apps/web/src/ui/AppInput.vue`
- Modify: `apps/web/src/ui/AppSelect.vue`
- Modify: `apps/web/src/ui/AppTable.vue`
- Modify: `apps/web/src/ui/AppDialog.vue`
- Modify: `apps/web/src/pages/ThemeEditorPage.vue`
- Create: `tests/web/theme-token-fixture.test.ts`
- Test: `tests/web/component-fidelity.test.ts`

**Interfaces:**

- Consumes `ThemePayloadV2` through `toThemeCssVariables(theme)` and its inherited `--theme-*` values.
- Produces `ThemeTokenFixture` with prop `{ section: ThemeSectionId; theme: ThemePayloadV2; impacts: string[] }`.
- Component-package `--sd-*` variables must take precedence over `--theme-*` variables in every wrapper CSS rule.

- [ ] **Step 1: Write failing preview and precedence tests**

```ts
it('renders the color fixture with all promised affected components', async () => {
  const { default: ThemeTokenFixture } = await server.ssrLoadModule('/apps/web/src/preview/ThemeTokenFixture.vue')
  const html = await renderToString(createSSRApp(ThemeTokenFixture, {
    impacts: ['AppButton', 'AppInput', 'AppSelect', 'AppTable', 'AppDialog'],
    section: 'colors',
    theme: alternateTheme,
  }))
  expect(html).toContain('AppButton')
  expect(html).toContain('AppInput')
  expect(html).toContain('AppSelect')
  expect(html).toContain('AppTable')
  expect(html).toContain('AppDialog')
})

it('keeps component override color ahead of the theme token fallback', async () => {
  const source = await readFile(resolve('apps/web/src/ui/AppButton.vue'), 'utf8')
  expect(source).toContain('var(--sd-button-primary-color, var(--theme-color-brand-primary'))
})
```

- [ ] **Step 2: Run targeted tests to verify RED**

Run: `npm test -- tests/web/theme-token-fixture.test.ts tests/web/component-fidelity.test.ts`

Expected: FAIL because the fixture and `--theme-*` fallback chain do not exist.

- [ ] **Step 3: Implement ThemeTokenFixture**

Render a different, compact multi-component fixture for each selected section. Use existing wrappers only. Keep Select non-teleported and Dialog as the existing local, non-blocking preview. Render an impact footer with the number and names supplied by Theme Schema.

- [ ] **Step 4: Add token fallback chains to the five wrappers**

For each affected style, use this order inside CSS: existing component override `--sd-*`, then corresponding `--theme-*`, then current Element Plus/default fallback. Do not add direct Element Plus imports outside the existing wrapper files and do not change component props.

- [ ] **Step 5: Replace the legacy theme canvas preview**

Use `ThemeTokenFixture` for every theme section. Retain the existing Button state preview only inside `componentDefaults`; remove the misleading generic “影响范围” static tags.

- [ ] **Step 6: Verify browser-computed styles**

Use the local in-app browser at desktop size. Change one color, one spacing value, one radius, one shadow and one Button default value. Confirm, via computed styles, that each change affects at least one promised wrapper and that a synthetic `--sd-*` override wins over `--theme-*`.

- [ ] **Step 7: Run automated regression tests to verify GREEN**

Run: `npm test -- tests/web/theme-token-fixture.test.ts tests/web/component-fidelity.test.ts tests/web/component-fixtures.test.ts`

Expected: PASS; each declared Token consumer emits and uses its corresponding fallback variable.

- [ ] **Step 8: Commit**

```bash
git add apps/web/src/preview/ThemeTokenFixture.vue apps/web/src/ui/AppButton.vue apps/web/src/ui/AppInput.vue apps/web/src/ui/AppSelect.vue apps/web/src/ui/AppTable.vue apps/web/src/ui/AppDialog.vue apps/web/src/pages/ThemeEditorPage.vue tests/web/theme-token-fixture.test.ts tests/web/component-fidelity.test.ts
git commit -m "feat: preview global theme token impact"
```

## Task 5: Skill Context、平台知识库与完整验收

**Files:**

- Modify: `apps/api/src/services/lockfile-service.ts`
- Modify: `apps/web/src/services/api.ts`
- Modify: `apps/web/src/pages/ProfileVersionPage.vue`
- Modify: `docs/v1.0-平台说明与迭代知识库.md`
- Test: `tests/api/skill-context.test.ts`
- Create: `tests/web/profile-version.test.ts`

**Interfaces:**

- `SkillContextResponse.theme` becomes `{ assetKey: string; schemaVersion: number; tokens: ThemePayloadV2; version: string }` for a v2 Theme.
- Old locked theme assets remain resolvable and expose their detected schemaVersion without mutation.

- [ ] **Step 1: Write failing Skill Context and page tests**

```ts
it('returns the locked v2 Theme schemaVersion and tokens to Skill callers', async () => {
  const response = await server.inject({
    method: 'GET',
    url: '/api/v1/skill-context?designProfile=edu-admin@0.2.0',
  })
  expect(response.statusCode).toBe(200)
  const context = response.json()
  expect(context.theme).toMatchObject({ schemaVersion: 2, tokens: { color: { brandPrimary: expect.any(String) } } })
})

it('renders the Theme schema version in the Profile version detail', async () => {
  const source = await readFile(resolve('apps/web/src/pages/ProfileVersionPage.vue'), 'utf8')
  expect(source).toContain('theme.schemaVersion')
})
```

- [ ] **Step 2: Run tests to verify RED**

Run: `npm test -- tests/api/skill-context.test.ts tests/web/profile-version.test.ts`

Expected: FAIL because `schemaVersion` is not present in the response or detail page.

- [ ] **Step 3: Implement Theme schemaVersion propagation**

Detect Theme v1/v2 payload at resolution time without modifying stored assets. Add `schemaVersion` to API TypeScript types and show it beside the locked theme entry in Profile version detail. Keep lockfile content-hash behavior stable for a fixed locked asset set.

- [ ] **Step 4: Update the platform knowledge base in the same commit**

Update `docs/v1.0-平台说明与迭代知识库.md` to include a dated v1.1 implemented section: four theme editor sections, v2 Token payload, inheritance order, component impact previews, Theme Schema API, legacy behavior and remaining exclusions. Do not describe unimplemented non-goals as released.

- [ ] **Step 5: Run complete verification**

Run: `npm test && npm run typecheck && npm run build`

Expected: all tests pass, typecheck exits 0 and Vite build exits 0. Record any pre-existing third-party warning separately from product failures.

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/services/lockfile-service.ts apps/web/src/services/api.ts apps/web/src/pages/ProfileVersionPage.vue docs/v1.0-平台说明与迭代知识库.md tests/api/skill-context.test.ts tests/web/profile-version.test.ts
git commit -m "feat: expose versioned theme tokens to skill context"
```

## Plan self-review

| Spec requirement | Plan coverage |
| --- | --- |
| v2 payload, scopes and constraints | Task 1 |
| runtime Theme Schema and legacy draft migration | Task 2 |
| four real editor sections and no duplicated Button fields | Task 3 |
| five-component Token consumption and observable previews | Task 4 |
| Skill Context, Lockfile stability and v1.0 knowledge-base synchronization | Task 5 |
| immutable versions, exact Profile locking and regression coverage | Tasks 1, 2 and 5 |

The plan has no placeholder markers, every produced interface is named before its consumers, and the scope excludes fonts, dark mode, CSS Patch, icon/pattern editing and Profile re-editing.
