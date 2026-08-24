<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  createProfile,
  listAssets,
  listProfiles,
  publishProfile,
  saveProfileDraft,
  type AssetSummary,
  type ProfileSummary,
} from '../services/api.js'
import AppButton from '../ui/AppButton.vue'
import AppInput from '../ui/AppInput.vue'
import AppSelect from '../ui/AppSelect.vue'
import AppTable from '../ui/AppTable.vue'
import SdSideLayout from '../ui/SdSideLayout.vue'
import SdTreeItem from '../ui/SdTreeItem.vue'
import { profileCreateDrawerOpen } from '../routes.js'

const props = defineProps<{ openCreate: boolean }>()

const assets = ref<AssetSummary[]>([])
const errorMessage = ref('')
const isCreating = ref(false)
const isDrawerOpen = ref(false)
const areAssetsLoaded = ref(false)
const profiles = ref<ProfileSummary[]>([])
const form = ref({
  baseComponentVersionId: '', iconMapVersionId: '', name: '', patternVersionId: '', profileKey: '', themeVersionId: '', version: '0.1.0',
})

const columns = [
  { key: 'name', label: '名称' }, { key: 'profileKey', label: 'Profile Key' }, { key: 'version', label: '版本' },
  { key: 'theme', label: '主题' }, { key: 'base', label: '基础组件' }, { key: 'status', label: '状态' },
  { key: 'updatedAt', label: '更新时间' }, { key: 'operation', label: '操作' },
]
const profileRows = computed(() => profiles.value.map((profile) => ({
  base: assetLabel(profile, '@org/ui-vue'),
  operation: '', profile, profileKey: profile.profileKey, name: profile.name,
  status: profile.status === 'published' ? '已发布' : '草稿', theme: assetLabel(profile, 'education-light'),
  updatedAt: profile.updatedAt ?? '—', version: profile.version ? `${profile.profileKey}@${profile.version}` : '草稿',
})))
const baseOptions = computed(() => optionsFor('@org/ui-vue'))
const themeOptions = computed(() => optionsFor('education-light'))
const iconOptions = computed(() => optionsFor('education-icons'))
const patternOptions = computed(() => optionsFor('ListPage'))
const canCreate = computed(() => Boolean(
  form.value.name.trim() && form.value.profileKey.trim() && form.value.version.trim()
  && form.value.baseComponentVersionId && form.value.themeVersionId
  && form.value.iconMapVersionId && form.value.patternVersionId,
))

onMounted(() => void load())
watch(() => props.openCreate, () => syncDrawerToRoute())

async function load() {
  errorMessage.value = ''
  try {
    const [profileItems, assetItems] = await Promise.all([listProfiles(), listAssets({ status: 'published' })])
    profiles.value = profileItems
    assets.value = assetItems
    setDefaults()
    areAssetsLoaded.value = true
    syncDrawerToRoute()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '档案列表暂不可用。'
  }
}

function optionsFor(key: string) {
  return assets.value
    .filter((asset) => asset.key === key && asset.latestPublishedVersion && asset.latestPublishedVersionId)
    .map((asset) => ({ label: `${asset.key}@${asset.latestPublishedVersion}`, value: asset.latestPublishedVersionId! }))
}

function setDefaults() {
  form.value.baseComponentVersionId ||= baseOptions.value[0]?.value ?? ''
  form.value.themeVersionId ||= themeOptions.value[0]?.value ?? ''
  form.value.iconMapVersionId ||= iconOptions.value[0]?.value ?? ''
  form.value.patternVersionId ||= patternOptions.value[0]?.value ?? ''
}

function syncDrawerToRoute() {
  if (profileCreateDrawerOpen(props.openCreate, areAssetsLoaded.value)) {
    openDrawer()
    return
  }
  isDrawerOpen.value = false
}

function openDrawer() {
  errorMessage.value = ''
  isDrawerOpen.value = true
  setDefaults()
}

function closeDrawer() {
  isDrawerOpen.value = false
  window.location.hash = '#/profiles'
}

async function createAndPublish() {
  if (!canCreate.value) return
  isCreating.value = true
  errorMessage.value = ''
  try {
    const created = await createProfile(form.value.profileKey.trim(), form.value.name.trim())
    await saveProfileDraft(created.profileId, created.revision, {
      baseComponentVersionId: form.value.baseComponentVersionId,
      iconMapVersionId: form.value.iconMapVersionId,
      patternVersionIds: [form.value.patternVersionId],
      themeVersionId: form.value.themeVersionId,
    })
    await publishProfile(created.profileId, form.value.version.trim())
    closeDrawer()
    form.value.name = ''
    form.value.profileKey = ''
    await load()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '创建档案失败。'
  } finally {
    isCreating.value = false
  }
}

function assetLabel(profile: ProfileSummary, assetKey: string): string {
  const asset = profile.manifest?.assets.find((item) => item.assetKey === assetKey)
  return asset ? `${asset.assetKey}@${asset.version}` : '—'
}

function viewProfile(profile: ProfileSummary) {
  if (profile.version) window.location.hash = `#/profiles/${profile.profileKey}/versions/${profile.version}`
}
</script>

<template>
  <SdSideLayout class="profiles-page">
    <template #top>
      <header class="profiles-page__header">
        <div><p class="profiles-page__eyebrow">设计资产平台</p><h1>Design Profile</h1><p>组合已发布资产，并显式锁定精确版本。</p></div>
        <AppButton type="primary" @click="window.location.hash = '#/profiles/new'">新建档案</AppButton>
      </header>
    </template>
    <template #left>
      <nav class="profiles-page__tree" aria-label="资产导航">
        <SdTreeItem @click="window.location.hash = '#/assets'">资产中心</SdTreeItem><SdTreeItem active>Design Profile</SdTreeItem>
      </nav>
    </template>
    <p v-if="errorMessage" class="profiles-page__error">{{ errorMessage }}</p>
    <section v-else class="profiles-page__table-card">
      <AppTable :columns="columns" :rows="profileRows"><template #operation="{ row }"><AppButton :disabled="!row.profile.version" @click="viewProfile(row.profile)">查看档案</AppButton></template></AppTable>
    </section>
    <template #right><aside class="profiles-page__context"><strong>版本锁定规则</strong><p>仅可选择已发布资产的精确版本。</p><p>发布后 manifest 不可修改。</p></aside></template>
    <section v-if="isDrawerOpen" class="profiles-page__drawer" aria-label="新建 Design Profile">
      <div class="profiles-page__drawer-head"><h2>新建档案</h2><AppButton @click="closeDrawer">取消</AppButton></div>
      <div class="profiles-page__form">
        <label>名称<AppInput v-model="form.name" placeholder="教育管理后台" /></label>
        <label>Profile Key<AppInput v-model="form.profileKey" placeholder="edu-admin" /></label>
        <label>主题版本<AppSelect v-model="form.themeVersionId" :options="themeOptions" /></label>
        <label>基础组件版本<AppSelect v-model="form.baseComponentVersionId" :options="baseOptions" /></label>
        <label>图标映射版本<AppSelect v-model="form.iconMapVersionId" :options="iconOptions" /></label>
        <label>页面模板版本<AppSelect v-model="form.patternVersionId" :options="patternOptions" /></label>
        <label>发布版本<AppInput v-model="form.version" placeholder="0.1.0" /></label>
      </div>
      <p class="profiles-page__drawer-note">所有选择项均为已发布精确版本；不提供 latest。</p>
      <AppButton type="primary" :disabled="!canCreate" :loading="isCreating" @click="createAndPublish">创建并发布</AppButton>
    </section>
  </SdSideLayout>
</template>

<style scoped>
.profiles-page__header { align-items: center; display: flex; height: 100%; justify-content: space-between; padding: 0 var(--space-6); }
.profiles-page__eyebrow, h1, h2, p { margin: 0; }
.profiles-page__eyebrow { color: var(--el-color-primary); font-size: 12px; }
h1 { font-size: 18px; line-height: 1.2; } h1 + p { color: var(--el-text-color-regular); font-size: 12px; margin-top: var(--space-1); }
.profiles-page__tree, .profiles-page__context { padding: var(--space-4); }.profiles-page__context p { color: var(--el-text-color-regular); font-size: 12px; margin-top: var(--space-2); }
.profiles-page__table-card { background: var(--app-surface); border: 1px solid var(--el-border-color); border-radius: var(--el-border-radius-base); padding: var(--space-4); }.profiles-page__error { color: var(--el-color-danger); }
.profiles-page__drawer { background: var(--app-surface); border-left: 1px solid var(--el-border-color); box-shadow: -12px 0 28px rgb(0 0 0 / 10%); display: grid; gap: var(--space-4); height: 100%; padding: var(--space-6); position: fixed; right: 0; top: 0; width: min(420px, 100vw); z-index: 10; }
.profiles-page__drawer-head { align-items: center; display: flex; justify-content: space-between; }.profiles-page__form { display: grid; gap: var(--space-4); }.profiles-page__form label { color: var(--el-text-color-regular); display: grid; font-size: 12px; gap: var(--space-2); }.profiles-page__drawer-note { color: var(--el-text-color-regular); font-size: 12px; }
</style>
