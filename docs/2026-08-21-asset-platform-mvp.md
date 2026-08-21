# 设计资产平台 MVP 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**目标：** 打通“受控资产 → 主题/组件编辑 → 保存草稿 → 发布不可变版本 → 锁定 Design Profile → Skill 解析并生成锁定文件”的最小闭环。

**架构：** 单体 Web 应用，Vue 3 前端与 Node.js API 分离部署；前端预览直接使用本地受控组件和草稿 JSON，不把主题修改交给服务端渲染。后端以 SQLite 保存小规模资产、版本快照和档案引用，发布动作在一个数据库事务中创建不可变版本。

**技术栈：** Vue 3、Vite、TypeScript、Element Plus、Pinia、Node.js、Fastify、Zod、SQLite（better-sqlite3）、Drizzle ORM、Vitest、Playwright。

**规格：** `C:\Users\azelf\Documents\Codex\2026-08-21\new-chat\outputs\asset-editor-platform-delivery-2026-08-21\2026-08-21-asset-editor-prd.md`

## 全局约束

- 前端只从 `src/ui` 使用组织受控组件；不在业务预览页直接使用 Element Plus 组件。
- 一期只覆盖 `AppButton`、`AppInput`、`AppTable` 和 `AppQueryBar`；其余组件只显示“后续接入”。
- 一期只允许编辑白名单 Token：主色、成功/警告/危险色、圆角、基础间距、Button 高度、横向 Padding、阴影等级、10 个图标语义映射。
- 一期不接收组件 ZIP/NPM 包、不在线执行 JavaScript、不提供自由 CSS 编辑器；CSS Patch 保留只读占位与后续接口契约。
- 发布版本与 Design Profile 版本不可修改或删除；回滚必须复制旧版本为新草稿后重新发布。
- Skill 只读取 `status=published` 的 Design Profile 版本；请求任何草稿或 `latest` 都返回 409。
- SQLite 仅允许一个 API 进程写入；开启 WAL、foreign keys 和每日备份；上传文件不存 BLOB，改存受控文件路径与 SHA-256。

---

## 0. 一期范围判定

### 必须做

1. 预置基础组件资产与一个教育管理主题基线。
2. 编辑 `AppButton` 的 5 个公开样式槽位，实时回显组件状态与列表页。
3. 保存草稿、比较变更、发布 `Theme@version`。
4. 创建包含精确版本的 `DesignProfile@version`。
5. 由 Skill Context API 输出可供外部 Skill 使用的完整锁定上下文，并生成 `design-profile.lock.json` 示例文件。

### 明确延后

- 用户上传定制组件、构建校验和沙箱预览。
- 任意 CSS 输入、CSS AST 解析与截图回归。
- 全组件覆盖、多主题并存、暗色主题、多人实时协作与审批流。
- 在平台内部托管大模型或真正生成完整前端项目；一期只提供 Skill 所需的确定性上下文与锁定文件。

## 1. 页面规划

| 路由 | 页面 | MVP 内容 | 完成定义 |
|---|---|---|---|
| `/assets` | 资产中心 | 基础组件、主题、档案三类资产列表；状态、版本、最后更新人；“复制为草稿” | 可进入一个主题草稿与一个组件草稿 |
| `/editor/theme/:draftId` | 主题/组件编辑器 | 采用确认过的三栏工作台：左资产树，中间状态/页面回显，右检查器，底部变更摘要 | 改主色、圆角、按钮高度/Padding 后 500ms 内同步更新 |
| `/profiles` | Design Profile | 新建/查看 Profile；选择已发布组件、主题和图标映射版本；显示最终解析清单 | 只能选择已发布版本；可发布 `edu-admin@0.1.0` |
| `/profiles/:id/versions/:version` | 档案详情 | 精确版本、资产清单、复制调用代码、Skill Context 预览 | 可复制 `designProfile` 调用值，能看到 lock 内容 |
| `/versions/:assetId` | 版本抽屉（不是独立页面） | 当前版本与历史版本列表、字段差异、从旧版复制草稿 | 不允许直接编辑历史版本 |

### 编辑器 MVP 交互

- 顶部：面包屑、草稿状态、未保存变更数、保存草稿、发布 `0.x.y`。
- 左侧：全局风格、基础组件 > 按钮、图标映射、版本记录；没有完成的项显示锁定态。
- 中间：`AppButton` 的 primary/default/danger/disabled/loading/icon-only 状态；下方固定列表页，展示 `AppQueryBar + AppTable + AppButton`。
- 右侧：样式表单，仅显示公开槽位；每项显示“继承自主题”或“组件覆盖”。
- 底部：显示 `字段：旧值 → 新值`，以及受影响的 `Button` 与 `ListPage` 标签。

## 2. 后台逻辑与数据模型

### 2.1 资产状态机

```text
published version ──复制──> draft ──保存──> draft
                                 │
                                 └──校验通过 + 指定 semver──> published version（不可变）

published asset versions ──组合──> profile draft ──发布──> published DesignProfile version
published DesignProfile version ──解析──> Skill Context + design-profile.lock.json
```

### 2.2 SQLite 表

| 表 | 核心字段 | 说明 |
|---|---|---|
| `assets` | `id`, `type`, `asset_key`, `name`, `created_at` | 稳定身份；`type` 为 `base_component/theme/icon_map/profile` |
| `asset_versions` | `id`, `asset_id`, `version`, `status`, `payload_json`, `base_version_id`, `created_at`, `created_by` | 发布快照；联合唯一 `asset_id + version`；仅 `published` 可被 Profile 引用 |
| `asset_drafts` | `id`, `asset_id`, `base_version_id`, `payload_json`, `revision`, `updated_at`, `updated_by` | 可编辑草稿；`revision` 做乐观锁 |
| `design_profiles` | `id`, `profile_key`, `name`, `created_at` | Profile 的稳定身份，例如 `edu-admin` |
| `design_profile_versions` | `id`, `profile_id`, `version`, `status`, `manifest_json`, `created_at` | 不可变档案；`manifest_json` 存资产版本 ID 与版本号 |
| `audit_logs` | `id`, `actor_id`, `action`, `target_type`, `target_id`, `detail_json`, `created_at` | 保存、发布、复制、解析都记审计 |

`payload_json` 一期采用 JSON 快照而不是拆分 Token 表：避免将数十个不同组件字段过早关系化；资产检索只依赖 `type/key/status` 等明确列。后续有跨主题 Token 分析需求时，再将高频字段投影到专用索引表。

### 2.3 发布校验

1. `version` 必须符合 `0.x.y`，且高于该资产已发布最高版本。
2. Token 只能使用白名单键和值域；颜色必须是 `#RRGGBB`，圆角 `0-24`，Button 高度只允许 `32/36/40`。
3. 组件草稿必须声明 `baseComponentVersion`；`AppButton` 只能覆盖 metadata 中开放的 5 个槽位。
4. Profile 中所有资产版本都必须存在、已发布且兼容同一 `@org/ui-vue@0.1.0` 基线。
5. 所有发布在一个事务内写入版本记录和审计记录；成功后才返回版本号。

## 3. API 设计

统一前缀 `/api/v1`；一期以开发用户头 `X-Actor-Id: demo-admin` 代替完整登录。错误统一为 `{ code, message, details? }`。

| 方法 | 路径 | 用途 | 关键请求 / 响应 |
|---|---|---|---|
| `GET` | `/assets?type=theme&status=published` | 资产中心列表 | 返回 `id/key/name/latestPublishedVersion/draftCount` |
| `GET` | `/assets/:assetId` | 资产详情与版本摘要 | 返回发布版本和可编辑草稿 |
| `POST` | `/assets/:assetId/drafts` | 从发布版本创建草稿 | `{ baseVersion: "0.1.0" }` → `{ draftId, revision }` |
| `GET` | `/drafts/:draftId` | 读取草稿 | 返回 `payload`, `baseVersion`, `revision` |
| `PATCH` | `/drafts/:draftId` | 保存草稿 | `{ revision, payload }`；冲突返回 `409 DRAFT_REVISION_CONFLICT` |
| `POST` | `/drafts/:draftId/validate` | 发布前校验 | 返回 `valid`, `errors`, `affectedFixtures` |
| `POST` | `/drafts/:draftId/publish` | 发布资产版本 | `{ version: "0.2.0" }` → `{ assetVersionId, version, status: "published" }` |
| `GET` | `/assets/:assetId/versions` | 历史版本与差异 | 返回版本列表；`?from=&to=` 返回 JSON 字段差异 |
| `POST` | `/profiles` | 创建 Profile 草稿 | `{ profileKey: "edu-admin", name: "教育管理后台" }` |
| `PATCH` | `/profiles/:profileId/draft` | 设置所选资产版本 | `{ themeVersionId, componentVersionIds, iconMapVersionId }` |
| `POST` | `/profiles/:profileId/publish` | 发布档案 | `{ version: "0.1.0" }` |
| `GET` | `/profiles/:profileKey/versions/:version` | 档案详情 | 返回不可变 manifest 与解析资产摘要 |
| `GET` | `/skill-context?designProfile=edu-admin@0.1.0` | 给外部 Skill 的唯一读取接口 | 返回 `profile`, `tokens`, `components`, `icons`, `patterns`, `aiRules` |
| `POST` | `/skill-context/lockfile` | 生成锁定文件内容 | `{ designProfile: "edu-admin@0.1.0" }` → `{ filename, content }` |

### Skill Context 最小返回合同

```json
{
  "designProfile": "edu-admin@0.1.0",
  "resolvedAt": "2026-08-21T10:00:00Z",
  "base": { "package": "@org/ui-vue", "version": "0.1.0" },
  "theme": { "assetKey": "education-light", "version": "0.1.0", "tokens": { "colorPrimary": "#409EFF", "radius": 8 } },
  "components": [{ "id": "AppButton", "version": "0.1.0", "aiRules": ["页面不得直接使用 ElButton"] }],
  "icons": { "add": "Plus", "edit": "Edit", "delete": "Delete" },
  "patterns": [{ "id": "ListPage", "version": "0.1.0" }]
}
```

## 4. 推荐项目结构

```text
asset-platform/
  apps/
    web/
      src/pages/AssetsPage.vue
      src/pages/ThemeEditorPage.vue
      src/pages/ProfilesPage.vue
      src/pages/ProfileVersionPage.vue
      src/ui/AppButton.vue
      src/ui/AppQueryBar.vue
      src/preview/ListPageFixture.vue
      src/stores/editor.ts
      src/services/api.ts
    api/
      src/server.ts
      src/routes/assets.ts
      src/routes/drafts.ts
      src/routes/profiles.ts
      src/routes/skill-context.ts
      src/services/publish-service.ts
      src/services/profile-resolver.ts
      src/services/token-validator.ts
      src/db/schema.ts
      src/db/seed.ts
  packages/
    contracts/src/asset.ts
    contracts/src/profile.ts
  data/
    asset-platform.db
  tests/
    api/publish.test.ts
    api/skill-context.test.ts
    e2e/editor-publish-profile.spec.ts
```

## 5. 实施任务

### Task 1：项目骨架、数据库与种子资产

**文件：**
- Create: `apps/api/src/db/schema.ts`, `apps/api/src/db/seed.ts`, `apps/api/src/server.ts`
- Create: `packages/contracts/src/asset.ts`, `packages/contracts/src/profile.ts`
- Create: `apps/web/src/ui/AppButton.vue`, `apps/web/src/preview/ListPageFixture.vue`
- Test: `tests/api/seed.test.ts`

- [ ] 定义六张 SQLite 表、外键、唯一索引与 migration。
- [ ] 以幂等 seed 写入 `@org/ui-vue@0.1.0`、`education-light@0.1.0`、图标映射和 `ListPage@0.1.0`。
- [ ] 用 `AppButton` 和固定列表页 fixture 实现本地实时预览，不调用后端预览接口。
- [ ] 验证：重复执行 seed 后发布版本数不增加；列表页只从 `src/ui/AppButton.vue` 导入按钮。

### Task 2：资产中心与草稿编辑

**文件：**
- Create: `apps/api/src/routes/assets.ts`, `apps/api/src/routes/drafts.ts`
- Create: `apps/web/src/pages/AssetsPage.vue`, `apps/web/src/pages/ThemeEditorPage.vue`, `apps/web/src/stores/editor.ts`
- Test: `tests/api/drafts.test.ts`, `tests/e2e/editor-draft.spec.ts`

- [ ] 实现资产列表、创建草稿、读取草稿、乐观锁保存四个 API。
- [ ] 实现左资产树、中间 Button/ListPage 预览、右侧白名单配置表单、底部变更摘要。
- [ ] 前端 500ms 防抖保存；本地状态先回显，API 保存失败后显示“未保存”而不回退用户输入。
- [ ] 验证：将主色改为 `#409EFF`、圆角改为 `8`、高度改为 `36` 后，两个预览同时变化；携带旧 `revision` 保存返回 409。

### Task 3：发布不可变资产版本

**文件：**
- Create: `apps/api/src/services/token-validator.ts`, `apps/api/src/services/publish-service.ts`
- Modify: `apps/api/src/routes/drafts.ts`
- Test: `tests/api/publish.test.ts`

- [ ] 为 Token 白名单与数值范围写失败测试：非法颜色、非法高度、重复版本、未声明基线。
- [ ] 在 `publish-service.ts` 中使用一个事务：校验草稿，写 `asset_versions`，写 `audit_logs`，返回新版本。
- [ ] 在编辑器提供发布弹窗；输入版本号并显示校验错误、发布成功版本号。
- [ ] 验证：发布后不能 PATCH 版本 payload；从 `0.1.0` 复制草稿并发布 `0.1.1` 后，两份版本 JSON 都仍可读取。

### Task 4：Design Profile 组合与锁定

**文件：**
- Create: `apps/api/src/routes/profiles.ts`, `apps/api/src/services/profile-resolver.ts`
- Create: `apps/web/src/pages/ProfilesPage.vue`, `apps/web/src/pages/ProfileVersionPage.vue`
- Test: `tests/api/profiles.test.ts`

- [ ] 创建 Profile、更新 Profile 草稿、发布 Profile 版本三个 API；只接受已发布资产版本 ID。
- [ ] resolver 校验 `@org/ui-vue` 基线兼容性，并输出标准 manifest。
- [ ] 在页面中让用户选择 `education-light@0.1.1` 与 `AppButton@0.1.0`，发布 `edu-admin@0.1.0`。
- [ ] 验证：传入草稿版本 ID 返回 `422 ASSET_VERSION_NOT_PUBLISHED`；已发布 Profile 的 manifest 不可 PATCH。

### Task 5：Skill Context 与端到端验证

**文件：**
- Create: `apps/api/src/routes/skill-context.ts`
- Create: `apps/web/src/components/SkillCallCard.vue`
- Create: `tests/api/skill-context.test.ts`, `tests/e2e/editor-publish-profile.spec.ts`

- [ ] 实现精确解析 `designProfile=key@version` 的 GET API；拒绝缺少版本号、`latest`、草稿 Profile。
- [ ] 实现 lockfile 生成 API，内容包含 Profile、所有资产精确版本、生成时间与校验 hash。
- [ ] Profile 详情页显示调用示例和只读 Context 预览；不在浏览器执行 Skill。
- [ ] 验证端到端：复制主题草稿 → 改主色 → 发布主题 `0.1.1` → 发布 `edu-admin@0.1.0` → 获取 Skill Context → 生成 lockfile；重复请求返回相同资产版本。

## 6. SQLite 是否可行

SQLite（若你说的 LiteSql 指它）适合本 MVP，条件是：一台 API 服务、内网少量用户、以表单编辑和发布为主、没有长时间占用写锁的异步构建任务。建议使用 WAL 模式与本地 SSD；数据库文件不可放在共享盘、OneDrive 同步目录或多实例共享卷。

以下情况需要迁移 PostgreSQL：两个以上 API 实例、10 人以上高频同时编辑、接入构建/截图队列、需租户隔离或正式审计/备份恢复。迁移时保持 API 与 `payload_json` 格式不变，只替换 Drizzle 数据库驱动和 migration 配置。

## 7. 验收清单

- [ ] 资产中心能看到受控基础组件、主题和 Profile。
- [ ] 编辑器改动能在 Button 状态和列表页同时实时回显。
- [ ] 保存草稿不影响已发布主题；发布后版本不可修改。
- [ ] Profile 只能引用已发布精确版本，不能使用 `latest`。
- [ ] `/skill-context` 返回的组件、主题、图标、模板与 Profile 清单一致。
- [ ] 同一 Profile 连续两次解析得到相同 lockfile 资产版本。
- [ ] SQLite 重启服务后数据仍在；备份文件可恢复到隔离环境。

## 8. Spec 覆盖检查

本计划覆盖 PRD 的资产存储、编辑、回写、发布、版本锁定、Skill 调用、真实组件/页面回显和图标映射。未覆盖的研发扩展上传、任意 CSS Patch、截图回归、完整组件目录和多人审核流已明确放入后续阶段，避免把“一期闭环”误做成“完整设计平台”。
