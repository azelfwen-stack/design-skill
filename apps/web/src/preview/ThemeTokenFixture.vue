<script setup lang="ts">
import { computed } from 'vue'
import type { ThemePayloadV2, ThemeSectionId } from '../../../../packages/contracts/src/theme.js'
import { toThemeCssVariables } from '../theme/theme-style.js'
import AppButton from '../ui/AppButton.vue'
import AppDialog from '../ui/AppDialog.vue'
import AppInput from '../ui/AppInput.vue'
import AppSelect from '../ui/AppSelect.vue'
import AppTable from '../ui/AppTable.vue'

const props = defineProps<{
  impacts: string[]
  section: ThemeSectionId
  theme: ThemePayloadV2
}>()

const previewStyle = computed(() => ({
  ...toThemeCssVariables(props.theme),
}))
const options = [
  { label: '教研组', value: 'research' },
  { label: '课程组', value: 'course' },
]
const columns = [
  { key: 'name', label: '资产名称' },
  { key: 'status', label: '状态' },
]
const rows = [
  { name: '教育管理主题', status: '草稿' },
  { name: '组件资产包', status: '已发布' },
]

</script>

<template>
  <section class="theme-token-fixture" :class="`theme-token-fixture--${section}`" :style="previewStyle">
    <div v-if="section === 'colors'" class="theme-token-fixture__grid">
      <article aria-label="AppButton"><h3>AppButton</h3><AppButton class="theme-token-fixture__color-button" type="primary">确认</AppButton><span class="theme-token-fixture__success-action"><AppButton class="theme-token-fixture__color-button" type="primary">成功</AppButton></span><AppButton class="theme-token-fixture__color-button" type="danger">删除</AppButton><AppButton class="theme-token-fixture__color-button" type="primary" disabled>信息</AppButton></article>
      <article aria-label="AppInput"><h3>AppInput</h3><AppInput focused model-value="主题草稿" placeholder="请输入名称" /><AppInput model-value="" placeholder="辅助文本 Token" /></article>
      <article aria-label="AppSelect"><h3>AppSelect</h3><AppSelect open model-value="research" :options="options" /><span class="theme-token-fixture__warning-select"><AppSelect model-value="course" :options="options" /></span></article>
      <article aria-label="AppTable"><h3>AppTable</h3><AppTable :columns="columns" :hover-row-index="0" :rows="rows" /></article>
      <article aria-label="AppDialog"><h3>AppDialog</h3><AppDialog preview visible title="发布主题"><span>当前 Token 将应用到未覆写的组件。</span></AppDialog></article>
    </div>

    <div v-else-if="section === 'spacing'" class="theme-token-fixture__spacing">
      <article aria-label="AppButton"><h3>AppButton</h3><AppButton type="primary">保存草稿</AppButton><span class="theme-token-fixture__compact-action"><AppButton loading type="primary">紧凑操作</AppButton></span><span class="theme-token-fixture__regular-action"><AppButton>上一步</AppButton><AppButton>下一步</AppButton></span><AppButton>取消</AppButton></article>
      <article aria-label="AppInput"><h3>AppInput</h3><AppInput model-value="间距 Token" /></article>
      <article aria-label="AppSelect"><h3>AppSelect</h3><AppSelect open model-value="course" :options="options" /></article>
      <article aria-label="AppTable"><h3>AppTable</h3><AppTable :columns="columns" :rows="rows" /></article>
      <article aria-label="AppDialog"><h3>AppDialog</h3><AppDialog preview visible title="间距预览">对话框的分区间距使用 lg Token。</AppDialog></article>
    </div>

    <div v-else-if="section === 'shape'" class="theme-token-fixture__grid">
      <article aria-label="AppButton"><h3>AppButton</h3><AppButton type="primary">提交</AppButton><span class="theme-token-fixture__small-radius"><AppButton>小圆角</AppButton></span></article>
      <article aria-label="AppInput"><h3>AppInput</h3><AppInput focused model-value="圆角与阴影" /></article>
      <article aria-label="AppSelect"><h3>AppSelect</h3><AppSelect open model-value="research" :options="options" /></article>
      <article aria-label="AppTable"><h3>AppTable</h3><AppTable :columns="columns" :rows="rows" /></article>
      <article aria-label="AppDialog"><h3>AppDialog</h3><span class="theme-token-fixture__large-radius"><AppDialog preview visible title="确认发布">对话框保持本地预览，不阻塞编辑。</AppDialog></span></article>
    </div>

    <div v-else class="theme-token-fixture__button-states">
      <article aria-label="AppButton"><h3>AppButton</h3><AppButton type="primary"><span aria-hidden="true">+</span><span>确认</span></AppButton><AppButton>取消</AppButton><AppButton type="danger">删除</AppButton><AppButton type="primary" disabled>不可用</AppButton><AppButton type="primary" loading>保存中</AppButton></article>
    </div>

    <footer class="theme-token-fixture__impact">影响 {{ impacts.length }} 个组件 · {{ impacts.join('、') }}</footer>
  </section>
</template>

<style scoped>
.theme-token-fixture { background: var(--theme-color-background-page, var(--app-bg)); border: 1px solid var(--theme-color-border-default, var(--el-border-color)); border-radius: var(--theme-radius-md, var(--el-border-radius-base)); display: grid; gap: var(--theme-spacing-lg, var(--space-4)); padding: var(--theme-spacing-lg, var(--space-4)); }
.theme-token-fixture__grid { display: grid; gap: var(--theme-spacing-md, var(--space-3)); grid-template-columns: repeat(2, minmax(0, 1fr)); }
.theme-token-fixture__grid article:last-child { grid-column: 1 / -1; }
.theme-token-fixture__spacing { display: grid; gap: var(--theme-spacing-lg, var(--space-4)); }
.theme-token-fixture__spacing article, .theme-token-fixture__button-states article, .theme-token-fixture__grid article { background: var(--theme-color-background-surface, var(--app-surface)); border: 1px solid var(--theme-color-border-default, var(--el-border-color)); border-radius: var(--theme-radius-md, var(--el-border-radius-base)); box-shadow: var(--theme-shadow-card, none); display: grid; gap: var(--theme-spacing-sm, var(--space-2)); padding: var(--theme-spacing-md, var(--space-3)); }
.theme-token-fixture__spacing article > :not(h3), .theme-token-fixture__button-states article { align-items: center; display: flex; flex-wrap: wrap; gap: var(--theme-spacing-md, var(--space-3)); }
.theme-token-fixture h3 { color: var(--theme-color-text-regular, var(--el-text-color-regular)); font-size: 12px; margin: 0; }
.theme-token-fixture__impact { color: var(--theme-color-text-secondary, var(--el-text-color-regular)); font-size: 12px; }
.theme-token-fixture__color-button.app-button { --sd-button-height: var(--theme-component-app-button-height, 32px); justify-self: start; margin-left: 0; width: 72px; }
.theme-token-fixture__success-action { --sd-button-primary-color: var(--theme-color-success); }
.theme-token-fixture__warning-select { --sd-select-border-color: var(--theme-color-warning); display: block; }
.theme-token-fixture__compact-action { --sd-button-icon-gap: var(--theme-spacing-xs); }
.theme-token-fixture__spacing article > .theme-token-fixture__regular-action { display: inline-flex; gap: var(--theme-spacing-sm, var(--space-2)); }
.theme-token-fixture__small-radius { --sd-button-radius: var(--theme-radius-sm); }
.theme-token-fixture__large-radius { --sd-dialog-radius: var(--theme-radius-lg); display: block; }
@media (max-width: 760px) { .theme-token-fixture__grid { grid-template-columns: 1fr; } .theme-token-fixture__grid article:last-child { grid-column: auto; } }
</style>
