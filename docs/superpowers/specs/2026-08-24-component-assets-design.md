# 常用组件资产与编辑器增强设计

## 目标

把一期从“仅 Button 可编辑”增强为一组可配置、可预览、可发布、可被 Design Profile 与 Skill Context 精确锁定的常用组件资产。

## 范围

本轮纳入六类受控组件：`AppButton`、`AppInput`、`AppSelect`、`AppForm`、`AppTable`、`AppDialog`，以及作为状态反馈预览的 `AppTag`、`AppAlert`、`AppEmpty`。其中状态反馈组件在一期只提供固定受控样式与 Skill 规则，不开放独立编辑器。

不纳入：任意 CSS 文本编辑、运行时远程组件代码、DatePicker/Upload/Tree 等复杂数据组件、页面自由搭建、Element Plus 全量 Props 映射。

## 设计原则

1. 页面只能从 `src/ui` 调用受控组件；Element Plus 只处于实现底座。
2. 主题管理跨组件共享的语义 Token；组件资产只保存该组件的覆写和展示/调用规则。
3. 配置字段必须由 Schema 声明，服务端和客户端双重校验；不接受任意键或范围外数值。
4. 草稿可编辑，发布版本与 Profile 内锁定版本均不可变；Skill 永远使用 `profileKey@0.x.y`。
5. 每个可编辑组件有固定 fixture，展示 default / hover / focus / disabled / error 等真实状态；不得用图片替代预览。

## 资产模型

基础组件包继续是唯一资产 `@org/ui-vue`。它的发布 payload 使用版本化组件清单：

```ts
type ComponentDefinition = {
  id: 'AppButton' | 'AppInput' | 'AppSelect' | 'AppForm' | 'AppTable' | 'AppDialog'
  label: string
  category: 'action' | 'form' | 'data-display' | 'feedback'
  editor: { schemaId: string; fixtureId: string }
  aiRules: string[]
}
```

不将每个组件拆成独立 SQLite asset：一期编辑器只需创建 `@org/ui-vue` 的草稿并修改受白名单保护的 `componentOverrides`。发布时组件包版本整体递增，因此 Design Profile 只需继续锁定一个基础组件包版本，兼容既有 Profile/API/lockfile 合同。

主题仍负责颜色、字号、间距、圆角、阴影等通用 Token。`componentOverrides` 只可引用 Token 或覆盖明确 Schema 中的组件字段，不得改变组件 API。

## 组件配置 Schema

| 组件 | 一期可编辑字段 | 必须预览状态 |
|---|---|---|
| AppButton | 高度、水平 Padding、圆角、主/危险/禁用色、阴影、Icon 间距 | primary/default/danger/disabled/loading/icon-only |
| AppInput | 高度、内边距、圆角、边框、聚焦边框与阴影、占位文字色 | default/focus/disabled/error/prefix |
| AppSelect | 触发器继承 Input 字段；下拉面板圆角、选中底色、选项高度 | default/open/selected/disabled/error |
| AppForm | 标签宽度、标签色、字段纵向间距、必填星号色、校验文案色 | normal/required/error/disabled |
| AppTable | 表头高度/背景/文字色、行高、边框、斑马纹、悬停底色、空状态间距 | normal/hover/striped/empty |
| AppDialog | 宽度预设、圆角、标题/内容/底部内边距、遮罩不透明度、底部按钮间距 | normal/long-content/confirm-loading |

每一项都有类型（enum/number/color/tokenRef）、范围、默认值、受影响 fixture 与用户可读标签。Token 继承关系在检查器中说明“继承主题”或“本组件覆盖”。

## 编辑器与页面

保留 `/editor/theme/:draftId` 作为唯一工作台，但将标题改为“资产编辑器”。左侧基础组件树开放六个组件；选中组件后，中间画布切换到对应 fixture，右侧检查器只出现该组件 Schema 字段。

`高级 CSS` 继续显示一期未开放说明。状态反馈组件仅在统一“反馈预览”区展示，供 Skill 获取规则，但不出现在可编辑树中。

资产中心的基础组件行展示组件数量、当前版本与“复制为草稿”。已发布组件包可被 Profile 直接选择；Profile 详情和 Skill Context 返回每个组件的 `id`、包版本、Schema 摘要和 `aiRules`。

## 数据流与接口

1. 用户从资产中心复制 `@org/ui-vue@0.1.0` 为草稿。
2. 编辑器 PATCH 既有 draft API，提交 `{ componentOverrides: { AppInput: {...} } }` 的受控合并结果；所有键、值、范围由共享 Schema 验证。
3. 本地预览立即应用草稿；500ms 后持久化，失败仍保留本地输入并显示错误。
4. 发布服务复用现有 SemVer 和不可变事务，发布 `@org/ui-vue@0.1.1`。
5. Profile 选择并锁定该已发布版本；Skill Context 从 immutable manifest 解析 ComponentDefinition、覆写和规则；lockfile 保持精确版本与稳定哈希。

新增接口不是新的资源类型，而是扩展现有 draft payload 校验与组件 Schema 查询：

- `GET /api/v1/component-schemas`：返回编辑器可渲染的白名单 Schema 与 fixture 标识。
- 已有 `PATCH /api/v1/drafts/:draftId`：接受并校验组件包草稿的 `componentOverrides`。

## 验收标准

- 资产中心显示基础组件包包含六个可编辑组件与三个固定反馈组件。
- 选择任一组件后，编辑器有对应的多状态实时预览和限定检查器字段。
- 非白名单字段、越界数值、对非组件包写入覆写均返回结构化 400；客户端同样阻止提交。
- AppInput/AppSelect/AppForm/AppTable/AppDialog 的至少一个字段改变后，预览在 500ms 内更新且刷新草稿仍保持。
- 发布组件包后可以建立 Profile；Skill Context 与 lockfile 返回精确发布版本及该版本的组件规则/覆写。
- 历史 Profile、历史组件包版本、既有主题编辑和现有 Skill Context 回归测试保持通过。

## 风险与明确取舍

- `AppSelect` 的下拉打开状态和 `AppDialog` 的遮罩状态在可访问性测试环境中需要通过 fixture 显式控制；一期不实现自由交互编排。
- 单一组件包版本会让一次微小组件变更升级整个包；这是一期换取 Profile 合同稳定性的取舍。组件按独立 asset 发布留待后续阶段。
- 定制代码上传不在本轮实现；它需要静态分析、隔离预览、依赖审计和回滚机制，不能混入基础配置闭环。
