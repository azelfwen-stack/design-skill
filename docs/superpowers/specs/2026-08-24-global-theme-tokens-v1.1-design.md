# v1.1 全局主题 Token 与编辑器重构设计

## 1. 背景与目标

v1.0 的 `education-light` 主题草稿实际只编辑 AppButton 的六个字段，但页面左侧展示“色彩、间距、圆角、阴影”等全局风格目录。这造成两个问题：

1. 用户会以为修改的是全局规范，但当前值主要只作用于 Button。
2. “主题 Token”和“组件包覆写”缺少明确边界，后续继续增加字段会形成重复配置。

v1.1 的目标是把主题资产升级为可版本化的“管理后台基础 Token + 主题内组件默认值”，并让当前编辑器的左侧目录成为真实可编辑的分区。

## 2. 已确认范围

### 2.1 纳入

- 全局基础 Token：品牌/语义色、文字色、背景/容器色、边框色、间距、圆角、阴影。
- 主题内组件默认值：一期只开放 AppButton 的高度、水平 Padding、Icon 间距。
- Token 消费组件：Button、Input、Select、Table、Dialog。
- 主题编辑器重构为：颜色、尺寸与间距、圆角与阴影、组件默认值四个可切换分区。
- 全局 Token、主题内组件默认值、组件包覆写三层的来源与优先级说明。
- 对 v1.0 `education-light@0.1.0` 的只读兼容和草稿升级路径。

### 2.2 不纳入

- 字体、字号、排版 Token。
- 暗色模式、多主题模式切换。
- 任意 CSS Patch、自定义 CSS 编辑器。
- 图标映射编辑器、页面模式编辑器、Profile 二次编辑器。
- 新增基础组件或扩展 Tag / Alert / Empty 的可编辑 Schema。

## 3. 设计原则

1. **主题只定义视觉语义，不改变组件行为或 API。** 组件状态、交互和业务规则仍由受控组件包负责。
2. **组件包覆写优先于主题。** 主题提供项目默认风格；`@org/ui-vue` 的覆写用于明确的组件资产定制。
3. **所有可编辑字段必须有实时、可观察的消费预览。** 不接受只保存、没有任何可见受影响组件的 Token。
4. **已发布版本不可迁移改写。** 只在读取旧版本时兼容；新结构只能作为新草稿/新发布版本产生。
5. **字段定义单一来源。** 主题 Schema、校验、编辑器表单、预览映射与 Skill Context 元数据共享同一份契约定义。

## 4. 主题数据模型

### 4.1 v1.1 payload

新发布的主题版本使用 `schemaVersion: 2`：

```yaml
schemaVersion: 2
tokens:
  color:
    brandPrimary: '#409EFF'
    success: '#67C23A'
    warning: '#E6A23C'
    danger: '#F56C6C'
    info: '#909399'
    textPrimary: '#303133'
    textRegular: '#606266'
    textSecondary: '#909399'
    backgroundPage: '#F5F7FA'
    backgroundSurface: '#FFFFFF'
    borderDefault: '#DCDFE6'
  spacing:
    xs: 4
    sm: 8
    md: 12
    lg: 16
    xl: 24
  radius:
    sm: 4
    md: 8
    lg: 12
  shadow:
    card: light
    raised: medium
components:
  AppButton:
    height: 32
    horizontalPadding: 16
    iconGap: 8
```

### 4.2 字段约束

| 分区 | 字段 | 规则 |
| --- | --- | --- |
| 颜色 | 所有颜色字段 | `#RRGGBB`；不支持透明色和渐变。 |
| 尺寸与间距 | `spacing.xs/sm/md/lg/xl` | 非负整数；建议只允许预定义递增范围，v1.1 的默认值为 4/8/12/16/24。 |
| 圆角 | `radius.sm/md/lg` | 0–24 的整数，要求 `sm ≤ md ≤ lg`。 |
| 阴影 | `shadow.card/raised` | 枚举：`none`、`light`、`medium`。 |
| Button 默认值 | 高度 | 32、36、40。 |
| Button 默认值 | 水平 Padding | 8–24 的整数。 |
| Button 默认值 | Icon 间距 | 0–16 的整数。 |

`components.AppButton` 不再持有主色、圆角和阴影：它们分别默认使用 `tokens.color.brandPrimary`、`tokens.radius.md`、`tokens.shadow.card`。如果未来需要主题内 Button 特殊化，应新增明确字段，例如 `components.AppButton.radius`，而不是重新把全局 Token 复制一份。

## 5. 样式来源与优先级

每个最终样式值按以下顺序解析，后者覆盖前者：

```text
组件内置安全默认值
  < 全局主题 Token
  < 主题内组件默认值
  < 组件包覆写（@org/ui-vue）
  < 业务页面明确的局部样式
```

| 层级 | 示例 | 应放置的内容 |
| --- | --- | --- |
| 组件内置安全默认值 | Element Plus 默认按钮高度 | 保证没有主题时仍可渲染。 |
| 全局主题 Token | `brandPrimary`、`borderDefault`、`radius.md` | 可跨组件复用的视觉语义。 |
| 主题内组件默认值 | AppButton 高度、Padding、Icon 间距 | 组件通用但不应上升为全局 Token 的默认值。 |
| 组件包覆写 | Button 的危险色、Select 选项高度 | 组件资产级特殊化，由组件编辑器管理。 |
| 业务页面局部样式 | 某业务按钮的最小宽度 | 业务语义，不进入可复用主题资产。 |

编辑器必须在每个字段旁显示“全局 Token”“主题内组件默认值”或“组件包覆写（请去组件包编辑器）”标记。被组件覆写覆盖的 Token 仍可编辑，但预览需要明确展示“该状态被组件包覆写覆盖”。

## 6. 编辑器页面设计

### 6.1 左侧导航

主题编辑模式的左侧替换为真实可切换导航：

| 分组 | 条目 | 打开内容 |
| --- | --- | --- |
| 全局 Token | 颜色 | 颜色字段、语义色预览、受影响组件。 |
| 全局 Token | 尺寸与间距 | 间距标尺与密度预览。 |
| 全局 Token | 圆角与阴影 | 卡片/输入/按钮的圆角与阴影预览。 |
| 组件默认值 | Button | Button 高度、Padding、Icon 间距与状态预览。 |
| 规划能力 | 图标映射、页面模式、CSS Patch、版本记录 | 只读“规划中”入口，和可编辑项目视觉分组隔离。 |

点击任何可编辑条目后，必须同时改变：左侧选中状态、中间预览标题与右侧字段面板。不得保留 v1.0 中“看起来可点、实际不切换”的目录。

### 6.2 中间预览区

| 当前分区 | 必须显示的预览 |
| --- | --- |
| 颜色 | Button 主/危险/禁用、Input/Select 边框、Table 表头与状态色说明。 |
| 尺寸与间距 | 间距刻度卡、列表查询栏与表格工具栏的密度 Fixture。 |
| 圆角与阴影 | Button、Input、Select、Card、Dialog 局部预览。 |
| Button 默认值 | Button 全状态预览和列表页 Fixture。 |

预览页脚展示“影响范围”：按当前 Theme Schema 分区汇总字段的 `impacts`，运行时显示“影响 N 个组件 · 组件名称…”。组件数量和名称由 Schema 驱动并随分区变化，不显示固定的样式变量数量；点击组件名称可跳转到组件包编辑器的对应组件预览，但不在本期实现跨草稿自动创建。

### 6.3 右侧检查器

- 顶部显示当前层级标识和一句解释，例如“全局 Token：修改后会影响所有未被组件覆写的受控组件”。
- 字段按视觉语义分组，而不是按历史 Button 字段顺序平铺。
- 每个字段显示：名称、输入控件、合法范围/格式、继承来源、受影响组件数量。
- 主题内 Button 默认值中，已上升为 Token 的主色、圆角、阴影不再重复编辑。
- 底部变更摘要按路径显示，例如 `tokens.color.brandPrimary #409EFF → #1677FF`。

## 7. 组件消费映射

v1.1 只承诺以下 Token 的可见消费关系：

| Token | Button | Input | Select | Table | Dialog |
| --- | --- | --- | --- | --- | --- |
| `color.brandPrimary` | 主按钮/聚焦态 | 聚焦边框 | 聚焦边框/选中项 | 操作按钮 | 主操作按钮 |
| `color.danger` | 危险按钮 | 校验色 | 错误态 | 风险提示文案 | 危险操作按钮 |
| `color.textPrimary/Regular/Secondary` | 文本 | 输入文字/占位 | 选项文字 | 表头/正文 | 标题/正文 |
| `color.backgroundPage/Surface` | 默认按钮背景 | 容器背景 | 下拉面板背景 | 表格卡片背景 | 对话框背景 |
| `color.borderDefault` | 默认按钮边框 | 输入边框 | 触发器/面板边框 | 单元格边框 | 对话框边框 |
| `radius.md` | 按钮 | 输入框 | 触发器/面板 | 表格卡片 | 对话框 |
| `shadow.card/raised` | 轻阴影状态 | — | 下拉面板 | 卡片 | 对话框 |
| `spacing.*` | Button 内部/间距 | 表单间距 | 选项/控件间距 | 工具栏/单元格 | 标题/内容/底部间距 |

表中“—”表示 v1.1 不应为了覆盖率而强行套用 Token；必须保持组件视觉合理性。

## 8. 后端、接口与 Skill Context

### 8.1 契约与校验

- 在 `packages/contracts/src/theme.ts` 定义 v2 Theme Schema、默认值、字段定义和完整校验器。
- `apps/api/src/services/token-validator.ts` 改为调用 v2 契约校验器；禁止接收未知字段。
- 草稿 `PATCH` 与发布前校验均使用同一校验器。
- 新增 `GET /api/v1/theme-schema`，供主题编辑器获取分区、字段、默认值、范围、Token 消费组件和影响数量；前端不得另建字段默认表。

### 8.2 既有接口兼容

`GET /api/v1/drafts/:draftId`、`PATCH /api/v1/drafts/:draftId`、发布端点和 Profile manifest 不改变路由形态。变更的是 `education-light` 的新草稿/新发布 payload 结构。

Skill Context 的 `theme` 对象新增 `schemaVersion`，`theme.tokens` 返回 v2 Token；保留 `assetKey`、`version`。调用方应根据 `schemaVersion` 解析，不得假定扁平 Button 字段永久存在。

### 8.3 v1.0 迁移

| 情况 | 处理 |
| --- | --- |
| 读取已发布 `education-light@0.1.0` | 原 payload 保持不可变；读取层将其映射为 v2 默认 Token + 对应 Button 默认值用于编辑/预览。 |
| 从 v1.0 发布版本创建新草稿 | 创建后立即规范化为 v2 草稿 payload；草稿详情返回 v2。 |
| 既有 v1.0 草稿 | 首次读取时在内存中规范化；首次成功保存写入 v2。 |
| 既有 Profile | manifest 继续锁定原版本；Context 返回该主题版本的原始兼容结果或标识其 schemaVersion。 |
| 新发布主题 | 仅接受完整 v2 payload，并按现有递增版本规则发布，例如 `education-light@0.2.0`。 |

任何迁移都不能更新 `asset_versions` 中既有发布记录。

## 9. 数据流与保存策略

```mermaid
sequenceDiagram
  participant E as Theme Editor
  participant S as Theme Schema API
  participant D as Draft API
  participant P as Preview Fixtures
  participant V as Publish Validator

  E->>D: 读取主题草稿
  E->>S: 获取 Theme Schema
  S-->>E: 分区、字段、默认值、影响映射
  E->>P: Token + 组件默认值
  P-->>E: 实时预览
  E->>D: 500ms 自动保存或手动保存(revision)
  E->>V: 发布前校验
  V-->>E: 可发布的新不可变版本
```

继续沿用 v1.0 的 500ms 去抖自动保存、手动保存、revision 乐观锁和离开确认。发生 409 冲突时保留本地修改，提示用户刷新草稿后再处理；本期不做自动合并。

## 10. 验收标准

### 10.1 信息架构

- 左侧四个可编辑分区均能切换中间预览和右侧字段；规划项不可误认为可编辑项。
- Button 原有字段只在“组件默认值 > Button”出现；主色、圆角、阴影不会在全局与 Button 默认值重复。
- 每个字段可显示层级、约束和受影响组件数量。

### 10.2 数据与版本

- v2 payload 对未知字段、非法颜色、非法数值、圆角层级不合法等情况返回结构化校验错误。
- v1.0 已发布 payload 仍可读取且不会被改写。
- 基于 v1.0 创建的草稿会变成有效 v2 草稿；发布后生成递增新版本。
- Profile 继续锁定精确主题版本；旧 Profile 解析不受新主题发布影响。

### 10.3 预览与组件消费

- 改变每个纳入 Token 后，至少一个承诺消费组件的浏览器计算样式实际发生变化。
- 颜色分区中可同时观察 Button、Input、Select、Table、Dialog 的影响。
- Button 主题内默认值改变后，只影响未被组件包覆写的对应属性。
- 组件包覆写优先级可被浏览器测试证明。

### 10.4 Skill 与回归

- v2 Theme 出现在 Skill Context 中，带 `schemaVersion`、精确版本和 Token payload。
- Lockfile 的资产版本与内容哈希保持稳定。
- 原有资产中心、草稿恢复、组件编辑、Profile、精确 Skill selector 的 v1.0 测试全部通过。

## 11. 实施拆分建议

1. **契约与迁移层**：v2 Theme Schema、normalizer、校验器、种子/旧草稿兼容测试。
2. **主题 Schema API 与 Store**：运行时分区/字段/影响映射，草稿读写改为 v2。
3. **主题编辑器信息架构**：真实左侧导航、右侧动态检查器、变更摘要路径。
4. **Token 消费与预览**：为五个受控组件接入 Token CSS 变量，并为每个字段补真实浏览器样式验收。
5. **Skill Context 与知识库**：扩展 Theme 输出，更新 v1.0 平台知识库为“v1.0 已实现 + v1.1 已实现部分”，并补接口/用户路径说明。

每一步结束时必须更新平台知识库；第 5 步不是可选收尾，而是交付条件。
