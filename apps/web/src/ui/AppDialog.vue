<script setup lang="ts">
import { ElDialog } from 'element-plus'
import AppButton from './AppButton.vue'

const props = withDefaults(defineProps<{
  loading?: boolean
  preview?: boolean
  title: string
  visible: boolean
}>(), { loading: false, preview: false })

const emit = defineEmits<{ 'update:visible': [value: boolean] }>()
</script>

<template>
  <section v-if="props.preview && props.visible" class="app-dialog-preview" role="group" :aria-label="title">
    <div class="app-dialog__preview-backdrop" aria-hidden="true" />
    <section class="app-dialog app-dialog--preview">
      <header class="app-dialog__header">{{ title }}</header>
      <div class="app-dialog__body"><slot>确认当前设置后将生成新的组件包版本。</slot></div>
      <footer class="app-dialog__footer">
        <AppButton :disabled="loading">取消</AppButton>
        <AppButton type="primary" :loading="loading">确认发布</AppButton>
      </footer>
    </section>
  </section>
  <ElDialog
    v-else
    class="app-dialog"
    :close-on-click-modal="false"
    :close-on-press-escape="false"
    :model-value="props.visible"
    :show-close="false"
    :teleported="false"
    @update:model-value="emit('update:visible', $event)"
  >
    <template #header>{{ title }}</template>
    <slot>确认当前设置后将生成新的组件包版本。</slot>
    <template #footer>
      <AppButton :disabled="loading">取消</AppButton>
      <AppButton type="primary" :loading="loading">确认发布</AppButton>
    </template>
  </ElDialog>
</template>

<style scoped>
:deep(.app-dialog) { border-radius: var(--sd-dialog-radius, 12px); width: min(100% - 32px, var(--sd-dialog-width, 480px)); }
:deep(.app-dialog .el-dialog__header) { margin-right: 0; padding: var(--sd-dialog-header-padding, 20px); }
:deep(.app-dialog .el-dialog__body) { padding: var(--sd-dialog-content-padding, 20px); }
:deep(.app-dialog .el-dialog__footer) { display: flex; gap: var(--sd-dialog-footer-button-gap, 12px); justify-content: flex-end; padding: var(--sd-dialog-footer-padding, 20px); }
:deep(.el-overlay) { background-color: rgb(0 0 0 / var(--sd-dialog-mask-opacity, .5)); }
.app-dialog--preview { background: var(--app-surface); border-radius: var(--sd-dialog-radius, 12px); box-shadow: var(--el-box-shadow-light); width: min(100%, var(--sd-dialog-width, 480px)); }
.app-dialog-preview { display: grid; min-height: 220px; overflow: hidden; place-items: center; position: relative; }
.app-dialog__preview-backdrop { background-color: rgb(0 0 0 / var(--sd-dialog-mask-opacity, .5)); inset: 0; pointer-events: none; position: absolute; }
.app-dialog-preview .app-dialog--preview { position: relative; }
.app-dialog__header { font-weight: 600; padding: var(--sd-dialog-header-padding, 20px); }
.app-dialog__body { padding: var(--sd-dialog-content-padding, 20px); }
.app-dialog__footer { display: flex; gap: var(--sd-dialog-footer-button-gap, 12px); justify-content: flex-end; padding: var(--sd-dialog-footer-padding, 20px); }
</style>
