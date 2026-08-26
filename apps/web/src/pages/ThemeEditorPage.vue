<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { ComponentField, ComponentId, EditableComponentId } from '../../../../packages/contracts/src/components.js'
import ComponentPreviewFixture from '../preview/ComponentPreviewFixture.vue'
import ListPageFixture from '../preview/ListPageFixture.vue'
import ThemeTokenFixture from '../preview/ThemeTokenFixture.vue'
import { publishDraft, validateDraft } from '../services/api.js'
import { cancelAssetReturn, discardAndLeave, requestAssetReturn, saveAndLeave } from '../editor-leave.js'
import { themeWorkspaceSections, useEditorStore } from '../stores/editor.js'
import { toThemeCssVariables } from '../theme/theme-style.js'
import AppButton from '../ui/AppButton.vue'
import AppInput from '../ui/AppInput.vue'
import AppSelect from '../ui/AppSelect.vue'
import SdColorField from '../ui/SdColorField.vue'
import SdNumberField from '../ui/SdNumberField.vue'
import SdRange from '../ui/SdRange.vue'
import SdSideLayout from '../ui/SdSideLayout.vue'
import SdTreeItem from '../ui/SdTreeItem.vue'

const props = defineProps<{ draftId: string }>()
const editor = useEditorStore()
const isPublishDialogOpen = ref(false)
const isLeaveDialogOpen = ref(false)
const isPublishing = ref(false)
const publishError = ref('')
const publishedVersion = ref('')
const publishVersion = ref('0.1.1')

const editorStatus = computed(() => {
  return `草稿 · ${editor.draftChangeCount} 项变更`
})
const unsavedStatus = computed(() => {
  if (editor.isSaving) return '保存中'
  if (editor.status === 'failed') return '未保存 · 保存失败'
  return editor.hasUnsavedChanges ? `未保存 · ${editor.unsavedChangeCount} 项` : '已保存'
})
const buttonPreviewTheme = computed(() => ({
  buttonHeight: editor.payload.components.AppButton.height,
  colorPrimary: editor.payload.tokens.color.brandPrimary,
  horizontalPadding: editor.payload.components.AppButton.horizontalPadding,
  iconGap: editor.payload.components.AppButton.iconGap,
  radius: editor.payload.tokens.radius.md,
  shadow: editor.payload.tokens.shadow.card,
}))
const previewStyle = computed(() => ({
  ...toThemeCssVariables(editor.payload),
  '--preview-button-height': `${editor.payload.components.AppButton.height}px`,
  '--preview-color-primary': editor.payload.tokens.color.brandPrimary,
  '--preview-icon-gap': `${editor.payload.components.AppButton.iconGap}px`,
  '--preview-radius': `${editor.payload.tokens.radius.md}px`,
}))

const editableComponentDefinitions = computed(() => editor.componentSchemas.filter((definition) => definition.editor))
const fixedComponentDefinitions = computed(() => editor.componentSchemas.filter((definition) => !definition.editor))
const selectedComponentDefinition = computed(() => editor.componentSchemas.find(
  (definition) => definition.id === editor.selectedComponentId,
))
const selectedPreviewId = computed<ComponentId | undefined>(() => selectedComponentDefinition.value?.id)
const selectedComponentOverrides = computed(() => {
  const componentId = selectedPreviewId.value as EditableComponentId | undefined
  return componentId ? editor.componentOverrides[componentId] ?? {} : {}
})
const isComponentEditor = computed(() => editor.isComponentAssetDraft)
const isPackageEditor = computed(() => editor.isThemePackageDraft)
const showComponentEditor = computed(() => isComponentEditor.value
  || (isPackageEditor.value && editor.selectedWorkspaceSection === 'components'))
const showThemeEditor = computed(() => !isComponentEditor.value
  && (!isPackageEditor.value || editor.selectedWorkspaceSection === 'tokens'))
const selectedDependency = computed(() => editor.selectedWorkspaceSection === 'icons'
  ? editor.dependencies.iconMap
  : editor.dependencies.pagePattern)
const selectedDependencyLabel = computed(() => editor.selectedWorkspaceSection === 'icons' ? '图标映射' : '页面模式')
const packageSourceLabel = computed(() => editor.sourceThemeKey && editor.sourceThemeVersion
  ? `${editor.sourceThemeKey}@${editor.sourceThemeVersion}`
  : '系统预置')
const selectedThemeSection = computed(() => editor.themeSchema.sections.find(
  (section) => section.id === editor.selectedThemeSection,
) ?? { id: editor.selectedThemeSection, label: '主题配置', fields: [] })
const selectedThemeImpacts = computed(() => [...new Set(selectedThemeSection.value.fields.flatMap((field) => field.impacts))])

onMounted(() => void loadEditorDraft(props.draftId))
watch(() => props.draftId, (draftId) => void loadEditorDraft(draftId))
onBeforeUnmount(() => {
  if (editor.saveTimer) clearTimeout(editor.saveTimer)
})

async function loadEditorDraft(draftId: string): Promise<void> {
  await editor.loadDraft(draftId)
  if (editor.isComponentAssetDraft || editor.isThemePackageDraft) await editor.loadComponentSchemas()
}

function componentFieldValue(field: ComponentField): number | string {
  return selectedComponentOverrides.value[field.key] as number | string ?? field.defaultValue
}

function componentFieldOptions(field: ComponentField): Array<{ label: string; value: string }> {
  return (field.options ?? []).map((option) => ({ label: option, value: option }))
}

function updateComponentField(field: ComponentField, value: unknown): void {
  if (!selectedPreviewId.value) return
  editor.updateComponentOverride(selectedPreviewId.value, field.key, value)
}

function themeFieldValue(path: string): string | number {
  const value = path.split('.').reduce<unknown>((current, segment) => (
    current && typeof current === 'object' ? (current as Record<string, unknown>)[segment] : undefined
  ), editor.payload)
  return typeof value === 'string' || typeof value === 'number' ? value : ''
}

function isRangeField(constraints: string): boolean {
  return /\d+\s*[–-]\s*\d+/.test(constraints)
}

function rangeBounds(constraints: string): { min: number; max: number } {
  const matched = constraints.match(/(\d+)\s*[–-]\s*(\d+)/)
  return { min: Number(matched?.[1] ?? 0), max: Number(matched?.[2] ?? 0) }
}

function numberBounds(constraints: string): { min: number; max: number } {
  return isRangeField(constraints)
    ? rangeBounds(constraints)
    : { min: constraints.includes('非负') ? 0 : Number.MIN_SAFE_INTEGER, max: Number.MAX_SAFE_INTEGER }
}

function themeFieldOptions(constraints: string): Array<{ label: string; value: number | string }> {
  return constraints.split('|').map((value) => value.trim()).filter(Boolean).map((value) => ({
    label: /^\d+$/.test(value) ? `${value} px` : value,
    value: /^\d+$/.test(value) ? Number(value) : value,
  }))
}

function themeFieldOrigin(path: string): string {
  return path.startsWith('components.') ? '主题内组件默认值' : '全局 Token'
}

function updateThemeField(path: string, value: string | number): void {
  editor.updateThemePath(path, value)
}

function selectThemeNavigation(sectionId: 'colors' | 'spacing' | 'shape' | 'componentDefaults'): void {
  editor.selectWorkspaceSection('tokens')
  editor.selectThemeSection(sectionId)
}

function selectComponentNavigation(componentId: ComponentId): void {
  editor.selectWorkspaceSection('components')
  editor.selectComponent(componentId)
}

function openPublishDialog() {
  publishError.value = ''
  publishedVersion.value = ''
  isPublishDialogOpen.value = true
}

function returnToAssets(): void {
  requestAssetReturn({
    hasUnsavedChanges: () => editor.hasUnsavedChanges,
    navigate: navigateAssets,
    openConfirm: () => { isLeaveDialogOpen.value = true },
  })
}

async function saveAndReturn(): Promise<void> {
  await saveAndLeave({
    hasUnsavedChanges: () => editor.hasUnsavedChanges,
    navigate: navigateAssets,
    saveNow: () => editor.saveNow(),
  })
}

function discardAndReturn(): void {
  discardAndLeave({ discardChanges: () => editor.discardChanges(), navigate: navigateAssets })
}

function cancelReturn(): void {
  cancelAssetReturn(() => { isLeaveDialogOpen.value = false })
}

function navigateAssets(): void {
  window.location.hash = '#/assets'
}

async function publish(): Promise<void> {
  publishError.value = ''
  publishedVersion.value = ''
  if (!publishVersion.value.trim()) {
    publishError.value = '请输入要发布的版本号。'
    return
  }

  isPublishing.value = true
  try {
    if (editor.hasUnsavedChanges) {
      await editor.saveNow()
      if (editor.hasUnsavedChanges) {
        publishError.value = editor.errorMessage || '请先保存草稿后再发布。'
        return
      }
    }
    await validateDraft(editor.draftId)
    const published = await publishDraft(editor.draftId, publishVersion.value.trim())
    publishedVersion.value = published.version
  } catch (error) {
    publishError.value = error instanceof Error ? error.message : '发布失败，请重试。'
  } finally {
    isPublishing.value = false
  }
}
</script>

<template>
  <main class="theme-editor__desktop-only">请使用桌面端编辑</main>
  <SdSideLayout class="theme-editor">
    <template #top>
      <div class="theme-editor__topbar">
        <div class="theme-editor__topbar-left">
          <AppButton data-return-placement="topbar-left" @click="returnToAssets">返回主题库</AppButton>
          <div>
            <p class="theme-editor__breadcrumb">
              {{ isPackageEditor ? `主题库 / ${editor.themeName}` : isComponentEditor ? '资产中心 / 基础组件包' : '资产中心 / 主题' }}
            </p>
            <strong>{{ isPackageEditor ? `${editor.themeName} 草稿` : isComponentEditor ? '资产编辑器' : `${editor.assetKey} 草稿编辑器` }}</strong>
            <small v-if="isPackageEditor">来源 {{ packageSourceLabel }} · 基础版本 {{ editor.baseVersion }} · {{ editor.dependencies.baseComponent.assetKey }}@{{ editor.dependencies.baseComponent.version }}</small>
          </div>
        </div>
        <div class="theme-editor__top-actions">
          <span class="theme-editor__draft-status"><i />{{ editorStatus }}</span>
          <span class="theme-editor__unsaved-status">{{ unsavedStatus }}</span>
          <AppButton :loading="editor.isSaving" :disabled="!editor.isEditable || !editor.hasUnsavedChanges" @click="editor.saveNow">保存草稿</AppButton>
          <AppButton type="primary" :disabled="!editor.isEditable" @click="openPublishDialog">发布版本</AppButton>
        </div>
      </div>
    </template>

    <template #left>
      <nav class="theme-editor__tree" aria-label="资产树">
        <template v-if="isPackageEditor">
          <p>主题工作区</p>
          <template v-for="section in themeWorkspaceSections" :key="section.id">
            <SdTreeItem
              :active="section.id === editor.selectedWorkspaceSection"
              @click="editor.selectWorkspaceSection(section.id)"
            >{{ section.label }}<span v-if="section.readOnly"> · 只读</span></SdTreeItem>
            <div class="theme-editor__tree-children">
              <template v-if="section.id === 'tokens'">
                <SdTreeItem :active="editor.selectedWorkspaceSection === 'tokens' && editor.selectedThemeSection === 'colors'" @click="selectThemeNavigation('colors')">颜色</SdTreeItem>
                <SdTreeItem :active="editor.selectedWorkspaceSection === 'tokens' && editor.selectedThemeSection === 'spacing'" @click="selectThemeNavigation('spacing')">间距</SdTreeItem>
                <SdTreeItem :active="editor.selectedWorkspaceSection === 'tokens' && editor.selectedThemeSection === 'shape'" @click="selectThemeNavigation('shape')">形状</SdTreeItem>
                <SdTreeItem :active="editor.selectedWorkspaceSection === 'tokens' && editor.selectedThemeSection === 'componentDefaults'" @click="selectThemeNavigation('componentDefaults')">组件默认值</SdTreeItem>
              </template>
              <template v-else-if="section.id === 'components'">
                <SdTreeItem
                  v-for="definition in editableComponentDefinitions"
                  :key="definition.id"
                  :active="editor.selectedWorkspaceSection === 'components' && definition.id === editor.selectedComponentId"
                  @click="selectComponentNavigation(definition.id)"
                >{{ definition.label }}</SdTreeItem>
                <SdTreeItem
                  v-for="definition in fixedComponentDefinitions"
                  :key="definition.id"
                  :active="editor.selectedWorkspaceSection === 'components' && definition.id === editor.selectedComponentId"
                  @click="selectComponentNavigation(definition.id)"
                >{{ definition.label }} · 只读</SdTreeItem>
              </template>
              <SdTreeItem
                v-else-if="section.id === 'icons'"
                :active="editor.selectedWorkspaceSection === 'icons'"
                @click="editor.selectWorkspaceSection('icons')"
              >{{ editor.dependencies.iconMap.assetKey || '未配置' }}@{{ editor.dependencies.iconMap.version || '未配置' }} · 只读</SdTreeItem>
              <SdTreeItem
                v-else
                :active="editor.selectedWorkspaceSection === 'patterns'"
                @click="editor.selectWorkspaceSection('patterns')"
              >{{ editor.dependencies.pagePattern.assetKey || '未配置' }}@{{ editor.dependencies.pagePattern.version || '未配置' }} · 只读</SdTreeItem>
            </div>
          </template>
        </template>
        <template v-else-if="isComponentEditor">
          <p>基础组件</p>
          <SdTreeItem
            v-for="definition in editableComponentDefinitions"
            :key="definition.id"
            :active="definition.id === editor.selectedComponentId"
            @click="editor.selectComponent(definition.id)"
          >{{ definition.label }}</SdTreeItem>
          <p>状态反馈（固定）</p>
          <SdTreeItem
            v-for="definition in fixedComponentDefinitions"
            :key="definition.id"
            :active="definition.id === editor.selectedComponentId"
            @click="editor.selectComponent(definition.id)"
          >{{ definition.label }} · 只读</SdTreeItem>
        </template>
        <template v-else>
          <p>全局 Token</p>
          <SdTreeItem :active="editor.selectedThemeSection === 'colors'" @click="editor.selectThemeSection('colors')">颜色</SdTreeItem>
          <SdTreeItem :active="editor.selectedThemeSection === 'spacing'" @click="editor.selectThemeSection('spacing')">间距</SdTreeItem>
          <SdTreeItem :active="editor.selectedThemeSection === 'shape'" @click="editor.selectThemeSection('shape')">形状</SdTreeItem>
          <p>组件默认值</p>
          <SdTreeItem :active="editor.selectedThemeSection === 'componentDefaults'" @click="editor.selectThemeSection('componentDefaults')">Button</SdTreeItem>
          <p>规划能力</p>
          <SdTreeItem disabled>CSS Patch · 一期暂未开放</SdTreeItem>
          <SdTreeItem disabled>版本记录 · 一期暂未开放</SdTreeItem>
        </template>
      </nav>
    </template>

    <section class="theme-editor__canvas" :style="showThemeEditor ? previewStyle : undefined">
      <p v-if="editor.errorMessage" class="theme-editor__error">{{ editor.errorMessage }}</p>
      <template v-if="showComponentEditor">
        <article class="theme-editor__preview-card">
          <header>
            <div>
              <h1>{{ selectedComponentDefinition?.label ?? '基础组件' }}</h1>
              <p v-if="selectedComponentDefinition?.editor">基于受控 Schema · {{ selectedComponentDefinition.id }}</p>
              <p v-else>固定状态反馈样式，不提供独立编辑器</p>
            </div>
            <span>实时预览</span>
          </header>
          <ComponentPreviewFixture
            v-if="selectedComponentDefinition"
            :definition="selectedComponentDefinition"
            :overrides="selectedComponentOverrides"
          />
          <p v-else>正在读取组件 Schema…</p>
        </article>
      </template>
      <template v-else-if="showThemeEditor">
      <article class="theme-editor__preview-card">
        <header><div><h1>{{ selectedThemeSection.label }}</h1><p>基于 API Theme Schema · {{ selectedThemeSection.id }}</p></div><span>实时预览</span></header>
        <ThemeTokenFixture :impacts="selectedThemeImpacts" :section="selectedThemeSection.id" :theme="editor.payload" />
      </article>

      <article v-if="selectedThemeSection.id === 'componentDefaults'" class="theme-editor__preview-card">
        <header><div><h2>Button 状态预览</h2><p>主题内默认值仅影响未被组件包覆写的属性</p></div></header>
        <div class="theme-editor__state-list">
          <div><span>主按钮</span><AppButton type="primary">确认</AppButton><AppButton type="primary">新建资产</AppButton></div>
          <div><span>默认</span><AppButton>取消</AppButton><AppButton>查看详情</AppButton></div>
          <div><span>危险</span><AppButton type="danger">删除</AppButton><AppButton type="danger">移除成员</AppButton></div>
          <div><span>禁用</span><AppButton type="primary" disabled>提交</AppButton><AppButton disabled>不可用</AppButton></div>
          <div><span>加载</span><AppButton type="primary" loading>保存</AppButton><AppButton loading>同步</AppButton></div>
          <div><span>图标间距</span><AppButton type="primary">新增并继续</AppButton><AppButton>刷新列表</AppButton></div>
        </div>
        <header class="theme-editor__list-preview-header"><div><h2>在页面中的预览（列表页）</h2><p>固定 fixture，不包含真实业务数据</p></div></header>
        <ListPageFixture :theme="buttonPreviewTheme" />
      </article>
       </template>
      <article v-else class="theme-editor__preview-card theme-editor__dependency-card">
        <header>
          <div>
            <h1>{{ selectedDependencyLabel }}</h1>
            <p>当前主题锁定的依赖资产</p>
          </div>
          <span class="theme-editor__readonly-badge">只读</span>
        </header>
        <dl>
          <div><dt>资产 Key</dt><dd>{{ selectedDependency.assetKey || '未配置' }}</dd></div>
          <div><dt>锁定版本</dt><dd>{{ selectedDependency.version || '未配置' }}</dd></div>
          <div><dt>来源</dt><dd>{{ packageSourceLabel }}</dd></div>
          <div><dt>编辑状态</dt><dd>锁定依赖 · 一期只读，不提供编辑控件</dd></div>
        </dl>
      </article>
    </section>

    <template #right>
      <aside class="theme-editor__inspector">
        <template v-if="showComponentEditor">
          <div class="theme-editor__tabs"><strong>样式</strong><span>高级 CSS · 一期未开放</span></div>
          <template v-if="selectedComponentDefinition?.editor">
            <label v-for="field in selectedComponentDefinition.editor.schema" :key="field.key">
              {{ field.label }}
              <template v-if="field.type === 'number'">
                <div class="theme-editor__field-pair">
                  <SdRange
                    :disabled="!editor.isEditable"
                    :max="field.maximum!"
                    :min="field.minimum!"
                    :model-value="Number(componentFieldValue(field))"
                    @update:model-value="updateComponentField(field, $event)"
                  />
                  <SdNumberField
                    :disabled="!editor.isEditable"
                    :max="field.maximum!"
                    :min="field.minimum!"
                    :model-value="Number(componentFieldValue(field))"
                    @update:model-value="updateComponentField(field, $event)"
                  />
                </div>
                <small>本组件覆盖 · {{ field.minimum }}–{{ field.maximum }}</small>
              </template>
              <SdColorField
                v-else-if="field.type === 'color'"
                :disabled="!editor.isEditable"
                :model-value="String(componentFieldValue(field))"
                @update:model-value="updateComponentField(field, $event)"
              />
              <AppSelect
                v-else
                :disabled="!editor.isEditable"
                :model-value="String(componentFieldValue(field))"
                :options="componentFieldOptions(field)"
                @update:model-value="updateComponentField(field, $event)"
              />
              <small v-if="field.type !== 'number'">本组件覆盖</small>
            </label>
            <small v-if="editor.componentFieldError" class="theme-editor__field-error">{{ editor.componentFieldError }}</small>
          </template>
          <p v-else class="theme-editor__readonly-note">状态反馈组件采用固定受控样式与 Skill 规则；一期不开放独立配置。</p>
        </template>
        <template v-else-if="showThemeEditor">
        <div class="theme-editor__tabs"><strong>{{ selectedThemeSection.label }}</strong><span>修改后会影响未被组件包覆写的受控组件</span></div>
        <label v-for="field in selectedThemeSection.fields" :key="field.path">
          {{ field.label }}
          <SdColorField
            v-if="field.type === 'color'"
            :disabled="!editor.isEditable"
            :model-value="String(themeFieldValue(field.path))"
            @update:model-value="updateThemeField(field.path, $event)"
          />
          <div v-else-if="field.type === 'number' && isRangeField(field.constraints)" class="theme-editor__field-pair">
            <SdRange
              :disabled="!editor.isEditable"
              :max="rangeBounds(field.constraints).max"
              :min="rangeBounds(field.constraints).min"
              :model-value="Number(themeFieldValue(field.path))"
              @update:model-value="updateThemeField(field.path, $event)"
            />
            <SdNumberField
              :disabled="!editor.isEditable"
              :max="rangeBounds(field.constraints).max"
              :min="rangeBounds(field.constraints).min"
              :model-value="Number(themeFieldValue(field.path))"
              @update:model-value="updateThemeField(field.path, $event)"
            />
          </div>
          <SdNumberField
            v-else-if="field.type === 'number'"
            :disabled="!editor.isEditable"
            :max="numberBounds(field.constraints).max"
            :min="numberBounds(field.constraints).min"
            :model-value="Number(themeFieldValue(field.path))"
            @update:model-value="updateThemeField(field.path, $event)"
          />
          <AppSelect
            v-else
            :disabled="!editor.isEditable"
            :model-value="themeFieldValue(field.path)"
            :options="themeFieldOptions(field.constraints)"
            @update:model-value="updateThemeField(field.path, $event)"
          />
          <small v-if="editor.fieldErrors[field.path]" class="theme-editor__field-error">{{ editor.fieldErrors[field.path] }}</small>
          <small v-else>{{ themeFieldOrigin(field.path) }} · {{ field.constraints }} · 影响：{{ field.impacts.join('、') }}</small>
        </label>
        </template>
        <template v-else>
          <div class="theme-editor__tabs"><strong>{{ selectedDependencyLabel }}</strong><span>锁定版本</span></div>
          <p class="theme-editor__readonly-note">
            {{ selectedDependency.assetKey || '未配置' }}@{{ selectedDependency.version || '未配置' }} 来自 {{ packageSourceLabel }}。
            当前依赖在一期仅供查看，不能在主题草稿内修改。
          </p>
        </template>
      </aside>
    </template>

    <template #bottom>
      <div class="theme-editor__summary">
        <strong>变更摘要（{{ isPackageEditor || isComponentEditor ? editor.unsavedChangeCount : editor.draftChangeCount }} 项）</strong>
        <template v-if="isPackageEditor">
          <p>{{ editor.hasUnsavedChanges ? '修改已在本地预览，保存后将写入当前主题组合包草稿。' : '当前主题草稿已保存。' }}</p>
          <span>目标主题：{{ editor.themeKey }}@下一版本</span>
        </template>
        <template v-else-if="isComponentEditor">
          <p>{{ editor.unsavedChangeCount ? '组件覆写已在本地预览，保存后将写入当前组件包草稿。' : '暂无组件覆写；预览使用 Schema 默认值。' }}</p>
          <span>目标组件包：@org/ui-vue@下一版本</span>
        </template>
        <template v-else>
          <div v-if="editor.themeChangeEntries.length" class="theme-editor__changes"><span v-for="change in editor.themeChangeEntries" :key="change.path">{{ change.path }} {{ change.from }} → {{ change.to }}</span></div>
          <p v-else>暂无变更；预览会先在本地更新。</p>
          <span>目标 Theme: education-light@下一版本</span>
        </template>
      </div>
    </template>
  </SdSideLayout>
  <div v-if="isLeaveDialogOpen" class="theme-editor__publish-mask" role="presentation">
    <section class="theme-editor__publish-dialog" role="dialog" aria-modal="true" aria-labelledby="leave-title">
      <h2 id="leave-title">尚有未保存修改</h2>
      <p>返回主题库前，请选择如何处理当前修改。</p>
      <footer>
        <AppButton :disabled="editor.isSaving" @click="cancelReturn">取消</AppButton>
        <AppButton :disabled="editor.isSaving" @click="discardAndReturn">放弃修改并返回</AppButton>
        <AppButton type="primary" :loading="editor.isSaving" @click="saveAndReturn">保存草稿并返回</AppButton>
      </footer>
    </section>
  </div>
  <div v-if="isPublishDialogOpen" class="theme-editor__publish-mask" role="presentation">
    <section class="theme-editor__publish-dialog" role="dialog" aria-modal="true" aria-labelledby="publish-title">
      <h2 id="publish-title">发布 Theme 版本</h2>
      <p>将当前草稿作为新的不可变版本发布；历史版本不会被覆盖。</p>
      <label>版本号<AppInput v-model="publishVersion" placeholder="例如 0.1.1" /></label>
      <p v-if="publishError" class="theme-editor__error">{{ publishError }}</p>
      <p v-if="publishedVersion" class="theme-editor__publish-success">发布成功：{{ editor.themeKey || editor.assetKey }}@{{ publishedVersion }}</p>
      <footer>
        <AppButton :disabled="isPublishing" @click="isPublishDialogOpen = false">{{ publishedVersion ? '完成' : '取消' }}</AppButton>
        <AppButton v-if="!publishedVersion" type="primary" :loading="isPublishing" @click="publish">校验并发布</AppButton>
      </footer>
    </section>
  </div>
</template>

<style scoped>
.theme-editor__topbar, .theme-editor__topbar-left, .theme-editor__top-actions, .theme-editor__summary, .theme-editor__preview-card header, .theme-editor__state-list > div, .theme-editor__field-pair { align-items: center; display: flex; }
.theme-editor__topbar, .theme-editor__summary { height: 100%; justify-content: space-between; padding: 0 var(--space-6); }
.theme-editor__breadcrumb, h1, h2, p { margin: 0; }
.theme-editor__breadcrumb, .theme-editor__preview-card header p, .theme-editor__summary p, small { color: var(--el-text-color-regular); font-size: 12px; }
.theme-editor__top-actions { gap: var(--space-2); }
.theme-editor__topbar-left { gap: var(--space-3); }
.theme-editor__topbar-left small { display: block; margin-top: var(--space-1); }
.theme-editor__draft-status { align-items: center; color: var(--el-text-color-regular); display: inline-flex; font-size: 13px; gap: var(--space-1); }
.theme-editor__draft-status i { background: var(--app-success); border-radius: 50%; height: 8px; width: 8px; }
.theme-editor__unsaved-status { color: var(--el-text-color-regular); font-size: 12px; }
.theme-editor__tree { padding: var(--space-4); }
.theme-editor__tree p { color: var(--el-text-color-regular); font-size: 12px; font-weight: 600; margin: var(--space-3) 0 var(--space-2); }
.theme-editor__tree p:first-child { margin-top: 0; }
.theme-editor__tree-children { padding-left: var(--space-3); }
.theme-editor__canvas { display: grid; gap: var(--space-4); }
.theme-editor__preview-card { background: var(--app-surface); border: 1px solid var(--el-border-color); border-radius: var(--el-border-radius-base); box-shadow: var(--el-box-shadow-light); padding: var(--space-4); }
.theme-editor__preview-card header { justify-content: space-between; margin-bottom: var(--space-4); }
.theme-editor__dependency-card dl { display: grid; gap: var(--space-3); margin: 0; }
.theme-editor__dependency-card dl > div { border-bottom: 1px solid var(--el-border-color-lighter); display: grid; gap: var(--space-4); grid-template-columns: 120px 1fr; padding-bottom: var(--space-3); }
.theme-editor__dependency-card dt { color: var(--el-text-color-regular); font-size: 12px; }
.theme-editor__dependency-card dd { font-size: 13px; margin: 0; }
.theme-editor__readonly-badge { background: var(--app-selected-bg); border-radius: var(--el-border-radius-base); color: var(--el-color-primary); font-size: 12px; padding: var(--space-1) var(--space-2); }
h1, h2 { font-size: 16px; }
.theme-editor__state-list { display: grid; gap: var(--space-2); }
.theme-editor__state-list > div { gap: var(--space-2); min-height: calc(var(--preview-button-height) + var(--space-2)); }
.theme-editor__state-list > div > span { color: var(--el-text-color-regular); flex: 0 0 80px; font-size: 13px; }
.theme-editor__list-preview-header { margin-top: var(--space-5); }
.theme-editor__inspector { display: grid; gap: var(--space-5); padding: var(--space-4); }
.theme-editor__tabs { border-bottom: 1px solid var(--el-border-color); display: flex; gap: var(--space-3); padding-bottom: var(--space-3); }
.theme-editor__tabs strong { color: var(--el-color-primary); font-size: 13px; }
.theme-editor__tabs span { color: var(--el-text-color-regular); font-size: 12px; }
label { color: var(--el-text-color-primary); display: grid; font-size: 13px; gap: var(--space-2); }
.theme-editor__field-pair { gap: var(--space-2); }
.theme-editor__field-pair > :first-child { flex: 1; }
.theme-editor__field-pair > :last-child { width: 80px; }
.theme-editor__summary { gap: var(--space-4); }
.theme-editor__changes { display: flex; flex: 1; flex-wrap: wrap; gap: var(--space-2); }
.theme-editor__changes span { background: var(--app-selected-bg); border-radius: var(--el-border-radius-base); color: var(--el-color-primary); font-size: 12px; padding: var(--space-1) var(--space-2); }
.theme-editor__summary > span { color: var(--el-text-color-regular); font-size: 12px; white-space: nowrap; }
.theme-editor__error { color: var(--el-color-danger); }
.theme-editor__field-error { color: var(--el-color-danger); }
.theme-editor__readonly-note { color: var(--el-text-color-regular); font-size: 13px; line-height: 1.6; }
.theme-editor__publish-mask { align-items: center; background: rgb(0 0 0 / 32%); display: flex; inset: 0; justify-content: center; position: fixed; z-index: 10; }
.theme-editor__publish-dialog { background: var(--app-surface); border-radius: var(--el-border-radius-base); box-shadow: var(--el-box-shadow-dark); display: grid; gap: var(--space-4); padding: var(--space-6); width: 400px; }
.theme-editor__publish-dialog > p { color: var(--el-text-color-regular); font-size: 13px; }
.theme-editor__publish-dialog > .theme-editor__error { color: var(--el-color-danger); }
.theme-editor__publish-dialog footer { display: flex; gap: var(--space-2); justify-content: flex-end; }
.theme-editor__publish-success { color: var(--app-success) !important; }
.theme-editor__desktop-only { display: none; }
@media (max-width: 1099px) {
  .theme-editor { display: none; }
  .theme-editor__desktop-only { align-items: center; background: var(--app-bg); color: var(--el-text-color-regular); display: flex; height: 100vh; justify-content: center; }
}
</style>
