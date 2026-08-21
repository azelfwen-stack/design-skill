<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, watch } from 'vue'
import ListPageFixture from '../preview/ListPageFixture.vue'
import { useEditorStore, type ThemePayload } from '../stores/editor.js'
import AppButton from '../ui/AppButton.vue'
import AppSelect from '../ui/AppSelect.vue'
import SdColorField from '../ui/SdColorField.vue'
import SdNumberField from '../ui/SdNumberField.vue'
import SdRange from '../ui/SdRange.vue'
import SdSideLayout from '../ui/SdSideLayout.vue'
import SdTreeItem from '../ui/SdTreeItem.vue'

const props = defineProps<{ draftId: string }>()
const editor = useEditorStore()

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

onMounted(() => void editor.loadDraft(props.draftId))
watch(() => props.draftId, (draftId) => void editor.loadDraft(draftId))
onBeforeUnmount(() => {
  if (editor.saveTimer) clearTimeout(editor.saveTimer)
})

function updateNumber(field: 'horizontalPadding' | 'iconGap' | 'radius', value: number) {
  editor.updateField(field, value)
}
</script>

<template>
  <main class="theme-editor__desktop-only">请使用桌面端编辑</main>
  <SdSideLayout class="theme-editor">
    <template #top>
      <div class="theme-editor__topbar">
        <div>
          <p class="theme-editor__breadcrumb">资产中心 / 教育管理主题</p>
          <strong>AppButton 草稿编辑器</strong>
        </div>
        <div class="theme-editor__top-actions">
          <span class="theme-editor__draft-status"><i />{{ editorStatus }}</span>
          <span class="theme-editor__unsaved-status">{{ unsavedStatus }}</span>
          <AppButton :loading="editor.isSaving" :disabled="!editor.isEditable || !editor.hasUnsavedChanges" @click="editor.saveNow">保存草稿</AppButton>
          <AppButton type="primary" disabled>发布功能将在 1.1 开放</AppButton>
        </div>
      </div>
    </template>

    <template #left>
      <nav class="theme-editor__tree" aria-label="资产树">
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
      </nav>
    </template>

    <section class="theme-editor__canvas" :style="previewStyle">
      <p v-if="editor.errorMessage" class="theme-editor__error">{{ editor.errorMessage }}</p>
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
    </section>

    <template #right>
      <aside class="theme-editor__inspector">
        <div class="theme-editor__tabs"><strong>样式</strong><span>高级 CSS · 将于 1.1 开放</span></div>
        <label>主按钮背景色<SdColorField :disabled="!editor.isEditable" :model-value="editor.payload.colorPrimary" @update:model-value="editor.updateField('colorPrimary', $event)" /><small v-if="editor.fieldErrors.colorPrimary" class="theme-editor__field-error">{{ editor.fieldErrors.colorPrimary }}</small><small v-else>继承自 education-light@0.1.0</small></label>
        <label>Button 高度<AppSelect :disabled="!editor.isEditable" :model-value="editor.payload.buttonHeight" :options="heightOptions" @update:model-value="editor.updateField('buttonHeight', Number($event) as ThemePayload['buttonHeight'])" /><small v-if="editor.fieldErrors.buttonHeight" class="theme-editor__field-error">{{ editor.fieldErrors.buttonHeight }}</small><small v-else>本组件覆盖</small></label>
        <label>横向 Padding<div class="theme-editor__field-pair"><SdRange :disabled="!editor.isEditable" :model-value="editor.payload.horizontalPadding" :min="8" :max="24" @update:model-value="updateNumber('horizontalPadding', $event)" /><SdNumberField :disabled="!editor.isEditable" :model-value="editor.payload.horizontalPadding" :min="8" :max="24" @update:model-value="updateNumber('horizontalPadding', $event)" /></div><small v-if="editor.fieldErrors.horizontalPadding" class="theme-editor__field-error">{{ editor.fieldErrors.horizontalPadding }}</small><small v-else>本组件覆盖 · 8–24</small></label>
        <label>圆角<div class="theme-editor__field-pair"><SdRange :disabled="!editor.isEditable" :model-value="editor.payload.radius" :min="0" :max="24" @update:model-value="updateNumber('radius', $event)" /><SdNumberField :disabled="!editor.isEditable" :model-value="editor.payload.radius" :min="0" :max="24" @update:model-value="updateNumber('radius', $event)" /></div><small v-if="editor.fieldErrors.radius" class="theme-editor__field-error">{{ editor.fieldErrors.radius }}</small><small v-else>继承自 education-light@0.1.0 · 0–24</small></label>
        <label>阴影等级<AppSelect :disabled="!editor.isEditable" :model-value="editor.payload.shadow" :options="shadowOptions" @update:model-value="editor.updateField('shadow', $event as ThemePayload['shadow'])" /><small v-if="editor.fieldErrors.shadow" class="theme-editor__field-error">{{ editor.fieldErrors.shadow }}</small><small v-else>本组件覆盖</small></label>
        <label>图标间距<div class="theme-editor__field-pair"><SdRange :disabled="!editor.isEditable" :model-value="editor.payload.iconGap" :min="0" :max="16" @update:model-value="updateNumber('iconGap', $event)" /><SdNumberField :disabled="!editor.isEditable" :model-value="editor.payload.iconGap" :min="0" :max="16" @update:model-value="updateNumber('iconGap', $event)" /></div><small v-if="editor.fieldErrors.iconGap" class="theme-editor__field-error">{{ editor.fieldErrors.iconGap }}</small><small v-else>本组件覆盖 · 0–16</small></label>
      </aside>
    </template>

    <template #bottom>
      <div class="theme-editor__summary">
        <strong>变更摘要（{{ editor.draftChangeCount }} 项）</strong>
        <div v-if="editor.draftChangeEntries.length" class="theme-editor__changes"><span v-for="change in editor.draftChangeEntries" :key="change.field">{{ changeLabels[change.field] }} {{ change.from }} → {{ change.to }}</span></div>
        <p v-else>暂无变更；预览会先在本地更新。</p>
        <span>目标 Theme: education-light@下一版本</span>
      </div>
    </template>
  </SdSideLayout>
</template>

<style scoped>
.theme-editor__topbar, .theme-editor__top-actions, .theme-editor__summary, .theme-editor__preview-card header, .theme-editor__state-list > div, .theme-editor__field-pair { align-items: center; display: flex; }
.theme-editor__topbar, .theme-editor__summary { height: 100%; justify-content: space-between; padding: 0 var(--space-6); }
.theme-editor__breadcrumb, h1, h2, p { margin: 0; }
.theme-editor__breadcrumb, .theme-editor__preview-card header p, .theme-editor__summary p, small { color: var(--el-text-color-regular); font-size: 12px; }
.theme-editor__top-actions { gap: var(--space-2); }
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
.theme-editor__desktop-only { display: none; }
@media (max-width: 1099px) {
  .theme-editor { display: none; }
  .theme-editor__desktop-only { align-items: center; background: var(--app-bg); color: var(--el-text-color-regular); display: flex; height: 100vh; justify-content: center; }
}
</style>
