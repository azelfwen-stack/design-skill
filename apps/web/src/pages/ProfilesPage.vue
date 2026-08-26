<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  createProfile,
  listProfiles,
  listThemePackages,
  publishProfile,
  saveProfileDraft,
  type ProfileSummary,
  type ThemePackageSummary,
} from '../services/api.js'
import {
  lockedThemePackageSummaries,
  profileThemeLabel,
  publishedThemePackageOptions,
} from '../profile-theme-packages.js'
import AppButton from '../ui/AppButton.vue'
import AppInput from '../ui/AppInput.vue'
import AppSelect from '../ui/AppSelect.vue'
import AppTable from '../ui/AppTable.vue'
import SdSideLayout from '../ui/SdSideLayout.vue'
import SdTreeItem from '../ui/SdTreeItem.vue'
import { profileCreateDrawerOpen } from '../routes.js'

const props = defineProps<{ openCreate: boolean }>()

const errorMessage = ref('')
const isCreating = ref(false)
const isDrawerOpen = ref(false)
const areThemePackagesLoaded = ref(false)
const profiles = ref<ProfileSummary[]>([])
const themePackages = ref<ThemePackageSummary[]>([])
const form = ref({
  name: '', profileKey: '', themePackageVersionId: '', version: '0.1.0',
})

const columns = [
  { key: 'name', label: '名称' }, { key: 'profileKey', label: 'Profile Key' }, { key: 'version', label: '版本' },
  { key: 'theme', label: '主题' }, { key: 'base', label: '基础组件' }, { key: 'status', label: '状态' },
  { key: 'updatedAt', label: '更新时间' }, { key: 'operation', label: '操作' },
]
const profileRows = computed(() => profiles.value.map((profile) => ({
  base: assetLabel(profile, '@org/ui-vue'),
  operation: '', profile, profileKey: profile.profileKey, name: profile.name,
  status: profile.status === 'published' ? '已发布' : '草稿', theme: profileThemeLabel(profile.manifest, themePackages.value),
  updatedAt: profile.updatedAt ?? '—', version: profile.version ? `${profile.profileKey}@${profile.version}` : '草稿',
})))
const themePackageOptions = computed(() => publishedThemePackageOptions(themePackages.value))
const selectedThemePackage = computed(() => themePackages.value.find((themePackage) => (
  themePackage.latestPublishedVersionId === form.value.themePackageVersionId
)))
const lockedSummaries = computed(() => lockedThemePackageSummaries(selectedThemePackage.value))
const canCreate = computed(() => Boolean(
  form.value.name.trim() && form.value.profileKey.trim() && form.value.version.trim()
  && form.value.themePackageVersionId,
))

onMounted(() => void load())
watch(() => props.openCreate, () => syncDrawerToRoute())

async function load() {
  errorMessage.value = ''
  try {
    const [profileItems, packageItems] = await Promise.all([listProfiles(), listThemePackages('all')])
    profiles.value = profileItems
    themePackages.value = packageItems
    setDefaults()
    areThemePackagesLoaded.value = true
    syncDrawerToRoute()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '档案列表暂不可用。'
  }
}

function setDefaults() {
  form.value.themePackageVersionId ||= themePackageOptions.value[0]?.value ?? ''
}

function syncDrawerToRoute() {
  if (profileCreateDrawerOpen(props.openCreate, areThemePackagesLoaded.value)) {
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
      themePackageVersionId: form.value.themePackageVersionId,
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
        <div><p class="profiles-page__eyebrow">设计资产平台</p><h1>Design Profile</h1><p>选择一个已发布主题组合包，并锁定其中的精确设计依赖。</p></div>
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
    <template #right><aside class="profiles-page__context"><strong>版本锁定规则</strong><p>新档案仅选择已发布主题组合包的精确版本。</p><p>发布后 manifest 不可修改。</p></aside></template>
    <section v-if="isDrawerOpen" class="profiles-page__drawer" aria-label="新建 Design Profile">
      <div class="profiles-page__drawer-head"><h2>新建档案</h2><AppButton @click="closeDrawer">取消</AppButton></div>
      <div class="profiles-page__form">
        <label>名称<AppInput v-model="form.name" placeholder="教育管理后台" /></label>
        <label>Profile Key<AppInput v-model="form.profileKey" placeholder="edu-admin" /></label>
        <label>主题组合包版本<AppSelect v-model="form.themePackageVersionId" :options="themePackageOptions" /></label>
        <section v-if="lockedSummaries.length" class="profiles-page__locked" aria-label="主题组合包锁定内容">
          <div class="profiles-page__locked-head"><strong>已锁定设计依赖</strong><span>随主题组合包固定 · 只读</span></div>
          <dl><template v-for="summary in lockedSummaries" :key="summary.label"><dt>{{ summary.label }}</dt><dd>{{ summary.value }}</dd></template></dl>
        </section>
        <label>发布版本<AppInput v-model="form.version" placeholder="0.1.0" /></label>
      </div>
      <p class="profiles-page__drawer-note">仅可选择已发布的精确主题组合包版本；不提供 latest、草稿或缺失版本。</p>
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
.profiles-page__locked { background: var(--el-fill-color-light); border: 1px solid var(--el-border-color); border-radius: var(--el-border-radius-base); display: grid; gap: var(--space-3); padding: var(--space-3); }.profiles-page__locked-head { align-items: center; display: flex; justify-content: space-between; }.profiles-page__locked-head span { color: var(--el-text-color-secondary); font-size: 12px; }.profiles-page__locked dl { display: grid; font-size: 12px; gap: var(--space-2); grid-template-columns: 90px 1fr; margin: 0; }.profiles-page__locked dt { color: var(--el-text-color-regular); }.profiles-page__locked dd { margin: 0; overflow-wrap: anywhere; }
</style>
