<script setup lang="ts">
import { computed, ref } from 'vue'
import { copyThemePackage, type ThemePackageSummary } from '../services/api.js'
import AppButton from '../ui/AppButton.vue'
import AppInput from '../ui/AppInput.vue'
import AppSelect from '../ui/AppSelect.vue'

const props = defineProps<{
  initialSourceKey: string
  themes: ThemePackageSummary[]
}>()
const emit = defineEmits<{
  close: []
  created: [draftId: string]
}>()

const errorMessage = ref('')
const isSubmitting = ref(false)
const name = ref('')
const themeKey = ref('')
const publishedSources = computed(() => props.themes.filter((theme) => theme.latestPublishedVersion))
const defaultSource = publishedSources.value.find((theme) => theme.key === props.initialSourceKey)
  ?? publishedSources.value.find((theme) => theme.key === 'education-admin-base' && theme.latestPublishedVersion === '0.1.0')
  ?? publishedSources.value[0]
const sourceValue = ref(defaultSource ? sourceId(defaultSource) : '')
const sourceOptions = computed(() => publishedSources.value.map((theme) => ({
  label: `${theme.name} · ${theme.key}@${theme.latestPublishedVersion}`,
  value: sourceId(theme),
})))
const selectedSource = computed(() => publishedSources.value.find((theme) => sourceId(theme) === sourceValue.value))

async function submit(): Promise<void> {
  errorMessage.value = ''
  const source = selectedSource.value
  if (!source?.latestPublishedVersion) {
    errorMessage.value = '请选择一个已发布的来源主题版本。'
    return
  }
  if (!name.value.trim()) {
    errorMessage.value = '请输入主题名称。'
    return
  }
  if (!/^[a-z][a-z0-9-]*$/.test(themeKey.value)) {
    errorMessage.value = 'Theme Key 需使用小写字母、数字和连字符，并以字母开头。'
    return
  }

  isSubmitting.value = true
  try {
    const copied = await copyThemePackage(source.key, {
      baseVersion: source.latestPublishedVersion,
      key: themeKey.value,
      name: name.value.trim(),
    })
    emit('created', copied.draftId)
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '创建主题失败。'
  } finally {
    isSubmitting.value = false
  }
}

function sourceId(theme: ThemePackageSummary): string {
  return `${theme.key}@${theme.latestPublishedVersion}`
}
</script>

<template>
  <div class="theme-create__mask" role="presentation">
    <section class="theme-create__dialog" role="dialog" aria-modal="true" aria-labelledby="theme-create-title">
      <header>
        <div>
          <h2 id="theme-create-title">新建主题</h2>
          <p>从精确的已发布主题版本创建独立副本。</p>
        </div>
      </header>
      <label>
        来源主题版本
        <AppSelect v-model="sourceValue" :options="sourceOptions" />
        <small v-if="selectedSource">来源：{{ selectedSource.name }} · 锁定 {{ selectedSource.key }}@{{ selectedSource.latestPublishedVersion }}</small>
      </label>
      <label>
        主题名称
        <AppInput v-model="name" placeholder="例如：教研运营主题" />
      </label>
      <label>
        Theme Key
        <AppInput v-model="themeKey" placeholder="例如：teaching-ops" />
      </label>
      <p v-if="errorMessage" class="theme-create__error">{{ errorMessage }}</p>
      <footer>
        <AppButton :disabled="isSubmitting" @click="emit('close')">取消</AppButton>
        <AppButton type="primary" :loading="isSubmitting" @click="submit">创建并编辑</AppButton>
      </footer>
    </section>
  </div>
</template>

<style scoped>
.theme-create__mask { align-items: center; background: rgb(0 0 0 / 32%); display: flex; inset: 0; justify-content: center; position: fixed; z-index: 10; }
.theme-create__dialog { background: var(--app-surface); border-radius: var(--el-border-radius-base); box-shadow: var(--el-box-shadow-dark); display: grid; gap: var(--space-4); padding: var(--space-6); width: 460px; }
h2, p { margin: 0; }
h2 { font-size: 18px; }
header p, small { color: var(--el-text-color-regular); font-size: 12px; }
header p { margin-top: var(--space-1); }
label { display: grid; font-size: 13px; gap: var(--space-2); }
.theme-create__error { color: var(--el-color-danger); font-size: 13px; }
footer { display: flex; gap: var(--space-2); justify-content: flex-end; }
</style>
