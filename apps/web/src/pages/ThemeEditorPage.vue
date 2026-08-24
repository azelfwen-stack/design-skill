<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { ComponentField, ComponentId, EditableComponentId } from '../../../../packages/contracts/src/components.js'
import ComponentPreviewFixture from '../preview/ComponentPreviewFixture.vue'
import ListPageFixture from '../preview/ListPageFixture.vue'
import { publishDraft, validateDraft } from '../services/api.js'
import { cancelAssetReturn, discardAndLeave, requestAssetReturn, saveAndLeave } from '../editor-leave.js'
import { useEditorStore, type ThemePayload } from '../stores/editor.js'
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

const heightOptions = [
  { label: '32 px', value: 32 },
  { label: '36 px', value: 36 },
  { label: '40 px', value: 40 },
]
const shadowOptions = [
  { label: '无阴影', value: 'none' },
  { label: '轻阴影', value: 'light' },
  { label: '中阴影', value: 'medium' },
]
const changeLabels: Record<keyof ThemePayload, string> = {
  buttonHeight: '按钮高度',
  colorPrimary: '主按钮背景色',
  horizontalPadding: '横向 Padding',
  iconGap: '图标间距',
  radius: '圆角',
  shadow: '阴影等级',
}
const editorStatus = computed(() => {
  return `草稿 · ${editor.draftChangeCount} 项变更`
})
const unsavedStatus = computed(() => {
  if (editor.isSaving) return '保存中'
  if (editor.status === 'failed') return '未保存 · 保存失败'
  return editor.hasUnsavedChanges ? `未保存 · ${editor.unsavedChangeCount} 项` : '已保存'
})
const previewStyle = computed(() => ({
  '--preview-button-height': `${editor.payload.buttonHeight}px`,
  '--preview-color-primary': editor.payload.colorPrimary,
  '--preview-icon-gap': `${editor.payload.iconGap}px`,
  '--preview-radius': `${editor.payload.radius}px`,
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

onMounted(() => void loadEditorDraft(props.draftId))
watch(() => props.draftId, (draftId) => void loadEditorDraft(draftId))
onBeforeUnmount(() => {
  if (editor.saveTimer) clearTimeout(editor.saveTimer)
})

function updateNumber(field: 'horizontalPadding' | 'iconGap' | 'radius', value: number) {
  editor.updateField(field, value)
}

async function loadEditorDraft(draftId: string): Promise<void> {
  await editor.loadDraft(draftId)
  if (editor.isComponentAssetDraft) await editor.loadComponentSchemas()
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
          <AppButton data-return-placement="topbar-left" @click="returnToAssets">返回资产中心</AppButton>
          <div>
            <p class="theme-editor__breadcrumb">资产中心 / {{ isComponentEditor ? '基础组件包' : '教育管理主题' }}</p>
            <strong>{{ isComponentEditor ? '资产编辑器' : 'AppButton 草稿编辑器' }}</strong>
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
        <template v-if="isComponentEditor">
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
          <p>全局风格</p>
          <SdTreeItem>色彩</SdTreeItem><SdTreeItem>间距</SdTreeItem><SdTreeItem>圆角</SdTreeItem><SdTreeItem>阴影</SdTreeItem>
          <p>基础组件</p>
          <SdTreeItem active>按钮</SdTreeItem>
          <SdTreeItem disabled>输入框 · 一期暂未开放</SdTreeItem>
          <SdTreeItem disabled>选择器 · 一期暂未开放</SdTreeItem>
          <SdTreeItem disabled>开关 · 一期暂未开放</SdTreeItem>
          <SdTreeItem disabled>表格 · 一期暂未开放</SdTreeItem>
          <p>图标映射</p>
          <SdTreeItem>简化映射表</SdTreeItem>
          <p>后续能力</p>
          <SdTreeItem disabled>组合组件 · 一期暂未开放</SdTreeItem>
          <SdTreeItem disabled>页面模板 · 一期暂未开放</SdTreeItem>
          <SdTreeItem disabled>CSS Patch · 一期暂未开放</SdTreeItem>
          <SdTreeItem disabled>版本记录 · 一期暂未开放</SdTreeItem>
        </template>
      </nav>
    </template>

    <section class="theme-editor__canvas" :style="isComponentEditor ? undefined : previewStyle">
      <p v-if="editor.errorMessage" class="theme-editor__error">{{ editor.errorMessage }}</p>
      <template v-if="isComponentEditor">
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
      <template v-else>
      <article class="theme-editor__preview-card">
        <header><div><h1>按钮</h1><p>基于 Element Plus · AppButton</p></div><span>实时预览</span></header>
        <h2>按钮样式预览</h2>
        <div class="theme-editor__state-list">
          <div><span>主按钮</span><AppButton type="primary" :theme="editor.payload">确认</AppButton><AppButton type="primary" :theme="editor.payload">新建资产</AppButton></div>
          <div><span>默认</span><AppButton :theme="editor.payload">取消</AppButton><AppButton :theme="editor.payload">查看详情</AppButton></div>
          <div><span>危险</span><AppButton type="danger" :theme="editor.payload">删除</AppButton><AppButton type="danger" :theme="editor.payload">移除成员</AppButton></div>
          <div><span>禁用</span><AppButton type="primary" disabled :theme="editor.payload">提交</AppButton><AppButton disabled :theme="editor.payload">不可用</AppButton></div>
          <div><span>加载</span><AppButton type="primary" loading :theme="editor.payload">保存</AppButton><AppButton loading :theme="editor.payload">同步</AppButton></div>
          <div><span>图标间距</span><AppButton type="primary" :theme="editor.payload">新增并继续</AppButton><AppButton :theme="editor.payload">刷新列表</AppButton></div>
        </div>
      </article>

      <article class="theme-editor__preview-card">
        <header><div><h2>在页面中的预览（列表页）</h2><p>固定 fixture，不包含真实业务数据</p></div></header>
        <ListPageFixture :theme="editor.payload" />
        <footer class="theme-editor__impact"><span>影响范围</span><span>Button</span><span>QueryBar</span><span>ListPage</span></footer>
      </article>
      </template>
    </section>

    <template #right>
      <aside class="theme-editor__inspector">
        <template v-if="isComponentEditor">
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
        <template v-else>
        <div class="theme-editor__tabs"><strong>样式</strong><span>高级 CSS · 将于 1.1 开放</span></div>
        <label>主按钮背景色<SdColorField :disabled="!editor.isEditable" :model-value="editor.payload.colorPrimary" @update:model-value="editor.updateField('colorPrimary', $event)" /><small v-if="editor.fieldErrors.colorPrimary" class="theme-editor__field-error">{{ editor.fieldErrors.colorPrimary }}</small><small v-else>继承自 education-light@0.1.0</small></label>
        <label>Button 高度<AppSelect :disabled="!editor.isEditable" :model-value="editor.payload.buttonHeight" :options="heightOptions" @update:model-value="editor.updateField('buttonHeight', Number($event) as ThemePayload['buttonHeight'])" /><small v-if="editor.fieldErrors.buttonHeight" class="theme-editor__field-error">{{ editor.fieldErrors.buttonHeight }}</small><small v-else>本组件覆盖</small></label>
        <label>横向 Padding<div class="theme-editor__field-pair"><SdRange :disabled="!editor.isEditable" :model-value="editor.payload.horizontalPadding" :min="8" :max="24" @update:model-value="updateNumber('horizontalPadding', $event)" /><SdNumberField :disabled="!editor.isEditable" :model-value="editor.payload.horizontalPadding" :min="8" :max="24" @update:model-value="updateNumber('horizontalPadding', $event)" /></div><small v-if="editor.fieldErrors.horizontalPadding" class="theme-editor__field-error">{{ editor.fieldErrors.horizontalPadding }}</small><small v-else>本组件覆盖 · 8–24</small></label>
        <label>圆角<div class="theme-editor__field-pair"><SdRange :disabled="!editor.isEditable" :model-value="editor.payload.radius" :min="0" :max="24" @update:model-value="updateNumber('radius', $event)" /><SdNumberField :disabled="!editor.isEditable" :model-value="editor.payload.radius" :min="0" :max="24" @update:model-value="updateNumber('radius', $event)" /></div><small v-if="editor.fieldErrors.radius" class="theme-editor__field-error">{{ editor.fieldErrors.radius }}</small><small v-else>继承自 education-light@0.1.0 · 0–24</small></label>
        <label>阴影等级<AppSelect :disabled="!editor.isEditable" :model-value="editor.payload.shadow" :options="shadowOptions" @update:model-value="editor.updateField('shadow', $event as ThemePayload['shadow'])" /><small v-if="editor.fieldErrors.shadow" class="theme-editor__field-error">{{ editor.fieldErrors.shadow }}</small><small v-else>本组件覆盖</small></label>
        <label>图标间距<div class="theme-editor__field-pair"><SdRange :disabled="!editor.isEditable" :model-value="editor.payload.iconGap" :min="0" :max="16" @update:model-value="updateNumber('iconGap', $event)" /><SdNumberField :disabled="!editor.isEditable" :model-value="editor.payload.iconGap" :min="0" :max="16" @update:model-value="updateNumber('iconGap', $event)" /></div><small v-if="editor.fieldErrors.iconGap" class="theme-editor__field-error">{{ editor.fieldErrors.iconGap }}</small><small v-else>本组件覆盖 · 0–16</small></label>
        </template>
      </aside>
    </template>

    <template #bottom>
      <div class="theme-editor__summary">
        <strong>变更摘要（{{ isComponentEditor ? editor.unsavedChangeCount : editor.draftChangeCount }} 项）</strong>
        <template v-if="isComponentEditor">
          <p>{{ editor.unsavedChangeCount ? '组件覆写已在本地预览，保存后将写入当前组件包草稿。' : '暂无组件覆写；预览使用 Schema 默认值。' }}</p>
          <span>目标组件包：@org/ui-vue@下一版本</span>
        </template>
        <template v-else>
          <div v-if="editor.draftChangeEntries.length" class="theme-editor__changes"><span v-for="change in editor.draftChangeEntries" :key="change.field">{{ changeLabels[change.field] }} {{ change.from }} → {{ change.to }}</span></div>
          <p v-else>暂无变更；预览会先在本地更新。</p>
          <span>目标 Theme: education-light@下一版本</span>
        </template>
      </div>
    </template>
  </SdSideLayout>
  <div v-if="isLeaveDialogOpen" class="theme-editor__publish-mask" role="presentation">
    <section class="theme-editor__publish-dialog" role="dialog" aria-modal="true" aria-labelledby="leave-title">
      <h2 id="leave-title">尚有未保存修改</h2>
      <p>返回资产中心前，请选择如何处理当前修改。</p>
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
      <p v-if="publishedVersion" class="theme-editor__publish-success">发布成功：education-light@{{ publishedVersion }}</p>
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
.theme-editor__draft-status { align-items: center; color: var(--el-text-color-regular); display: inline-flex; font-size: 13px; gap: var(--space-1); }
.theme-editor__draft-status i { background: var(--app-success); border-radius: 50%; height: 8px; width: 8px; }
.theme-editor__unsaved-status { color: var(--el-text-color-regular); font-size: 12px; }
.theme-editor__tree { padding: var(--space-4); }
.theme-editor__tree p { color: var(--el-text-color-regular); font-size: 12px; font-weight: 600; margin: var(--space-3) 0 var(--space-2); }
.theme-editor__tree p:first-child { margin-top: 0; }
.theme-editor__canvas { display: grid; gap: var(--space-4); }
.theme-editor__preview-card { background: var(--app-surface); border: 1px solid var(--el-border-color); border-radius: var(--el-border-radius-base); box-shadow: var(--el-box-shadow-light); padding: var(--space-4); }
.theme-editor__preview-card header { justify-content: space-between; margin-bottom: var(--space-4); }
h1, h2 { font-size: 16px; }
.theme-editor__state-list { display: grid; gap: var(--space-2); }
.theme-editor__state-list > div { gap: var(--space-2); min-height: calc(var(--preview-button-height) + var(--space-2)); }
.theme-editor__state-list > div > span { color: var(--el-text-color-regular); flex: 0 0 80px; font-size: 13px; }
.theme-editor__impact { display: flex; gap: var(--space-2); margin-top: var(--space-4); }
.theme-editor__impact span { background: var(--app-selected-bg); border-radius: var(--el-border-radius-base); color: var(--el-color-primary); font-size: 12px; padding: var(--space-1) var(--space-2); }
.theme-editor__impact span:first-child { background: transparent; color: var(--el-text-color-regular); padding-left: 0; }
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
