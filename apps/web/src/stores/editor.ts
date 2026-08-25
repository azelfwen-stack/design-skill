import { defineStore } from 'pinia'
import {
  normalizeThemePayload,
  themeDefaults,
  validateThemePayload,
  type ThemePayloadV2,
  type ThemeSectionId,
} from '../../../../packages/contracts/src/theme.js'
import type { ComponentDefinition, ComponentId, EditableComponentId } from '../../../../packages/contracts/src/components.js'
import type { ThemePackageDependency, ThemePackageDraftPayload } from '../../../../packages/contracts/src/theme-package.js'
import {
  getComponentSchemas,
  getDraft,
  getThemePackageDraft,
  getThemeSchema,
  saveDraft,
  saveThemePackageDraft,
  type ThemeDraftResponse,
  type ThemePackageDraftResponse,
  type ThemeSchemaResponse,
} from '../services/api.js'

export type ThemePayload = ThemePayloadV2
export type ComponentOverrides = Partial<Record<EditableComponentId, Record<string, unknown>>>
export type ThemeChangeEntry = { path: string; from: string | number; to: string | number }

const emptyThemeSchema: ThemeSchemaResponse = { schemaVersion: 2, sections: [] }
const emptyDependency: ThemePackageDependency = { assetKey: '', version: '' }

export const themeWorkspaceSections = [
  { id: 'tokens', label: '全局 Token', readOnly: false },
  { id: 'components', label: '基础组件', readOnly: false },
  { id: 'icons', label: '图标映射', readOnly: true },
  { id: 'patterns', label: '页面模式', readOnly: true },
] as const

export type ThemeWorkspaceSectionId = typeof themeWorkspaceSections[number]['id']

export const useEditorStore = defineStore('theme-editor', {
  state: () => ({
    assetKey: '',
    componentFieldError: '',
    componentOverrides: {} as ComponentOverrides,
    componentSchemas: [] as ComponentDefinition[],
    draftId: '',
    draftKind: '' as '' | 'asset' | 'themePackage',
    dependencies: {
      baseComponent: { ...emptyDependency },
      iconMap: { ...emptyDependency },
      pagePattern: { ...emptyDependency },
    } as Record<'baseComponent' | 'iconMap' | 'pagePattern', ThemePackageDependency>,
    errorMessage: '',
    fieldErrors: {} as Record<string, string>,
    generation: 0,
    isLoading: false,
    isReady: false,
    isSaving: false,
    payload: cloneThemePayload(themeDefaults),
    publishedBasePayload: cloneThemePayload(themeDefaults),
    revision: 0,
    savedPayload: cloneThemePayload(themeDefaults),
    saveTimer: undefined as ReturnType<typeof setTimeout> | undefined,
    savedComponentOverrides: {} as ComponentOverrides,
    selectedComponentId: '' as ComponentId | '',
    selectedWorkspaceSection: 'tokens' as ThemeWorkspaceSectionId,
    selectedThemeSection: 'colors' as ThemeSectionId,
    status: 'idle' as 'idle' | 'saved' | 'unsaved' | 'failed',
    themeKey: '',
    themeName: '',
    baseVersion: '',
    sourceThemeKey: '' as string | null,
    sourceThemeVersion: '' as string | null,
    themeSchema: emptyThemeSchema as ThemeSchemaResponse,
  }),
  getters: {
    themeChangeEntries(state): ThemeChangeEntry[] {
      return changeEntries(state.publishedBasePayload, state.payload)
    },
    draftChangeEntries(): ThemeChangeEntry[] {
      return this.themeChangeEntries
    },
    draftChangeCount(): number {
      return this.themeChangeEntries.length
    },
    hasUnsavedChanges(state): boolean {
      return state.status === 'failed' || (state.draftKind === 'themePackage'
        ? !sameThemePayload(state.payload, state.savedPayload)
          || !sameComponentOverrides(state.componentOverrides, state.savedComponentOverrides)
        : state.assetKey === '@org/ui-vue'
        ? !sameComponentOverrides(state.componentOverrides, state.savedComponentOverrides)
        : !sameThemePayload(state.payload, state.savedPayload))
    },
    isComponentAssetDraft(state): boolean {
      return state.draftKind === 'asset' && state.assetKey === '@org/ui-vue'
    },
    isThemePackageDraft(state): boolean {
      return state.draftKind === 'themePackage'
    },
    schemas(state): ComponentDefinition[] {
      return state.componentSchemas
    },
    isEditable(state): boolean {
      return state.isReady && !state.isLoading
    },
    unsavedChangeCount(state): number {
      if (state.draftKind === 'themePackage') {
        return componentOverrideCount(state.componentOverrides, state.savedComponentOverrides)
          + changeEntries(state.savedPayload, state.payload).length
      }
      return state.assetKey === '@org/ui-vue'
        ? componentOverrideCount(state.componentOverrides, state.savedComponentOverrides)
        : changeEntries(state.savedPayload, state.payload).length
    },
    draft(state): { payload: { componentOverrides: ComponentOverrides } } {
      return { payload: { componentOverrides: cloneComponentOverrides(state.componentOverrides) } }
    },
  },
  actions: {
    async loadComponentSchemas(): Promise<void> {
      try {
        const response = await getComponentSchemas()
        this.componentSchemas = response.components
        if (!this.componentSchemas.some((definition) => definition.id === this.selectedComponentId)) {
          this.selectedComponentId = this.componentSchemas.find((definition) => definition.editor)?.id ?? ''
        }
      } catch (error) {
        this.componentFieldError = error instanceof Error ? error.message : '无法读取组件配置。'
      }
    },
    async loadThemeSchema(): Promise<void> {
      try {
        const schema = await getThemeSchema()
        this.themeSchema = schema
        this.selectedThemeSection = schema.sections.some((section) => section.id === 'colors')
          ? 'colors'
          : schema.sections[0]?.id ?? 'colors'
      } catch (error) {
        this.errorMessage = error instanceof Error ? error.message : '无法读取主题配置。'
      }
    },
    async loadDraft(draftId: string): Promise<void> {
      this.clearActiveDraft()
      this.isLoading = true
      const generation = this.generation
      try {
        const draft = draftId.startsWith('theme-package-draft:')
          ? await getThemePackageDraft(draftId)
          : await getDraft(draftId)
        if (generation !== this.generation) return
        if (draftId.startsWith('theme-package-draft:')) this.setThemePackageDraft(draft as ThemePackageDraftResponse)
        else this.setDraft(draft as ThemeDraftResponse)
        if (!this.isComponentAssetDraft) await this.loadThemeSchema()
      } catch (error) {
        if (generation === this.generation) {
          this.status = 'failed'
          this.errorMessage = error instanceof Error ? error.message : '无法读取草稿。'
        }
      } finally {
        if (generation === this.generation) this.isLoading = false
      }
    },
    clearActiveDraft(): void {
      if (this.saveTimer) clearTimeout(this.saveTimer)
      this.generation += 1
      this.assetKey = ''
      this.componentFieldError = ''
      this.componentOverrides = {}
      this.dependencies = {
        baseComponent: { ...emptyDependency },
        iconMap: { ...emptyDependency },
        pagePattern: { ...emptyDependency },
      }
      this.draftId = ''
      this.draftKind = ''
      this.errorMessage = ''
      this.fieldErrors = {}
      this.isReady = false
      this.isSaving = false
      this.payload = cloneThemePayload(themeDefaults)
      this.publishedBasePayload = cloneThemePayload(themeDefaults)
      this.revision = 0
      this.savedPayload = cloneThemePayload(themeDefaults)
      this.saveTimer = undefined
      this.savedComponentOverrides = {}
      this.selectedComponentId = ''
      this.selectedWorkspaceSection = 'tokens'
      this.selectedThemeSection = 'colors'
      this.status = 'idle'
      this.themeKey = ''
      this.themeName = ''
      this.baseVersion = ''
      this.sourceThemeKey = ''
      this.sourceThemeVersion = ''
      this.themeSchema = emptyThemeSchema
    },
    setDraft(draft: ThemeDraftResponse): void {
      this.draftId = draft.draftId
      this.draftKind = 'asset'
      this.assetKey = draft.assetKey
      this.revision = draft.revision
      if (draft.assetKey === '@org/ui-vue') {
        this.savedComponentOverrides = componentOverridesFromPayload(draft.payload)
        this.componentOverrides = cloneComponentOverrides(this.savedComponentOverrides)
        this.publishedBasePayload = cloneThemePayload(themeDefaults)
        this.savedPayload = cloneThemePayload(themeDefaults)
        this.payload = cloneThemePayload(themeDefaults)
      } else {
        this.savedComponentOverrides = {}
        this.componentOverrides = {}
        this.publishedBasePayload = normalizeThemePayload(draft.basePayload ?? draft.payload)
        this.savedPayload = normalizeThemePayload(draft.payload)
        this.payload = cloneThemePayload(this.savedPayload)
      }
      this.isReady = true
      this.status = 'saved'
      this.errorMessage = ''
      this.fieldErrors = {}
    },
    setThemePackageDraft(draft: ThemePackageDraftResponse): void {
      this.draftId = draft.draftId
      this.draftKind = 'themePackage'
      this.assetKey = draft.themeKey
      this.themeKey = draft.themeKey
      this.themeName = draft.themeName
      this.baseVersion = draft.baseVersion
      this.sourceThemeKey = draft.sourceThemeKey
      this.sourceThemeVersion = draft.sourceThemeVersion
      this.dependencies = cloneDependencies(draft.dependencies)
      this.revision = draft.revision
      this.savedComponentOverrides = cloneComponentOverrides(draft.payload.baseComponentOverrides as ComponentOverrides)
      this.componentOverrides = cloneComponentOverrides(this.savedComponentOverrides)
      this.publishedBasePayload = normalizeThemePayload(draft.payload.theme)
      this.savedPayload = normalizeThemePayload(draft.payload.theme)
      this.payload = cloneThemePayload(this.savedPayload)
      this.isReady = true
      this.status = 'saved'
      this.errorMessage = ''
      this.fieldErrors = {}
    },
    selectWorkspaceSection(sectionId: ThemeWorkspaceSectionId): void {
      if (themeWorkspaceSections.some((section) => section.id === sectionId)) this.selectedWorkspaceSection = sectionId
    },
    selectComponent(componentId: ComponentId): void {
      if (this.componentSchemas.some((definition) => definition.id === componentId)) {
        this.selectedComponentId = componentId
        this.componentFieldError = ''
      }
    },
    selectThemeSection(sectionId: ThemeSectionId): void {
      if (this.themeSchema.sections.some((section) => section.id === sectionId)) this.selectedThemeSection = sectionId
    },
    updateComponentOverride(componentId: ComponentId, key: string, value: unknown): void {
      if (!this.isEditable || (!this.isComponentAssetDraft && !this.isThemePackageDraft)
        || componentId !== this.selectedComponentId) return
      const definition = this.componentSchemas.find((candidate) => candidate.id === componentId)
      const field = definition?.editor?.schema.find((candidate) => candidate.key === key)
      if (!definition?.editor || !field || !isSchemaValueValid(field, value)) {
        this.componentFieldError = `${definition?.label ?? componentId} 不支持该配置项或配置值。`
        return
      }

      this.componentFieldError = ''
      this.componentOverrides = {
        ...this.componentOverrides,
        [componentId]: { ...this.componentOverrides[componentId as EditableComponentId], [key]: value },
      }
      this.status = 'unsaved'
      this.errorMessage = ''
      this.scheduleSave()
    },
    updateThemePath(path: string, value: unknown): void {
      if (!this.isEditable || this.isComponentAssetDraft) return
      const nextPayload = cloneThemePayload(this.payload)
      if (!setExistingPath(nextPayload as unknown as Record<string, unknown>, path, value)) {
        this.fieldErrors = { ...this.fieldErrors, [path]: '不支持该主题字段。' }
        return
      }

      const validation = validateThemePayload(nextPayload)
      const error = validation.errors[path] ?? validation.errors[parentPath(path)]
      if (error) {
        this.fieldErrors = { ...this.fieldErrors, [path]: error }
        return
      }

      const { [path]: ignored, ...remainingErrors } = this.fieldErrors
      this.fieldErrors = remainingErrors
      this.payload = nextPayload
      this.status = 'unsaved'
      this.errorMessage = ''
      this.scheduleSave()
    },
    scheduleSave(): void {
      if (!this.isEditable) return
      if (this.saveTimer) clearTimeout(this.saveTimer)
      this.saveTimer = setTimeout(() => {
        this.saveTimer = undefined
        void this.saveNow()
      }, 500)
    },
    discardChanges(): void {
      if (this.saveTimer) clearTimeout(this.saveTimer)
      this.saveTimer = undefined
      this.errorMessage = ''
      this.fieldErrors = {}
      if (this.isComponentAssetDraft || this.isThemePackageDraft) {
        this.componentOverrides = cloneComponentOverrides(this.savedComponentOverrides)
      }
      if (!this.isComponentAssetDraft) this.payload = cloneThemePayload(this.savedPayload)
      this.status = 'saved'
    },
    async saveNow(): Promise<void> {
      if (!this.isEditable || this.isSaving || !this.hasUnsavedChanges) return
      if (this.saveTimer) {
        clearTimeout(this.saveTimer)
        this.saveTimer = undefined
      }

      const draftId = this.draftId
      const generation = this.generation
      const payloadAtSave = this.isThemePackageDraft
        ? this.themePackagePayload()
        : this.isComponentAssetDraft
          ? { componentOverrides: cloneComponentOverrides(this.componentOverrides) }
          : cloneThemePayload(this.payload)
      const revisionAtSave = this.revision
      this.isSaving = true
      try {
        const saved = this.isThemePackageDraft
          ? await saveThemePackageDraft(draftId, revisionAtSave, payloadAtSave as ThemePackageDraftPayload)
          : await saveDraft(draftId, revisionAtSave, payloadAtSave)
        if (generation !== this.generation || draftId !== this.draftId) return
        this.revision = saved.revision
        if (this.isThemePackageDraft) {
          const packageSaved = saved as ThemePackageDraftResponse
          this.savedComponentOverrides = cloneComponentOverrides(packageSaved.payload.baseComponentOverrides as ComponentOverrides)
          this.savedPayload = normalizeThemePayload(packageSaved.payload.theme)
          this.status = sameComponentOverrides(this.componentOverrides, this.savedComponentOverrides)
            && sameThemePayload(this.payload, this.savedPayload) ? 'saved' : 'unsaved'
        } else if (this.isComponentAssetDraft) {
          this.savedComponentOverrides = componentOverridesFromPayload(saved.payload)
          this.status = sameComponentOverrides(this.componentOverrides, this.savedComponentOverrides) ? 'saved' : 'unsaved'
        } else {
          this.savedPayload = normalizeThemePayload(saved.payload)
          this.status = sameThemePayload(this.payload, this.savedPayload) ? 'saved' : 'unsaved'
        }
      } catch (error) {
        if (generation !== this.generation || draftId !== this.draftId) return
        this.status = 'failed'
        this.errorMessage = error instanceof Error ? error.message : '保存失败，请重试。'
      } finally {
        if (generation === this.generation && draftId === this.draftId) this.isSaving = false
      }
    },
    themePackagePayload(): ThemePackageDraftPayload {
      return {
        baseComponent: { ...this.dependencies.baseComponent },
        baseComponentOverrides: cloneComponentOverrides(this.componentOverrides) as ThemePackageDraftPayload['baseComponentOverrides'],
        iconMap: { ...this.dependencies.iconMap },
        pagePattern: { ...this.dependencies.pagePattern },
        theme: cloneThemePayload(this.payload),
      }
    },
  },
})

function cloneThemePayload(payload: ThemePayload): ThemePayload {
  return normalizeThemePayload(payload)
}

function setExistingPath(target: Record<string, unknown>, path: string, value: unknown): boolean {
  const segments = path.split('.')
  if (!segments.length || segments.some((segment) => !segment || ['__proto__', 'constructor', 'prototype'].includes(segment))) return false
  let current = target
  for (const segment of segments.slice(0, -1)) {
    const nested = current[segment]
    if (!isRecord(nested)) return false
    current = nested
  }
  const leaf = segments.at(-1)!
  if (!Object.prototype.hasOwnProperty.call(current, leaf) || typeof current[leaf] !== typeof value) return false
  current[leaf] = value
  return true
}

function parentPath(path: string): string {
  return path.includes('.') ? path.slice(0, path.lastIndexOf('.')) : path
}

function componentOverridesFromPayload(payload: Record<string, unknown>): ComponentOverrides {
  const overrides = payload.componentOverrides
  if (!overrides || typeof overrides !== 'object' || Array.isArray(overrides)) return {}
  return cloneComponentOverrides(overrides as ComponentOverrides)
}

function cloneComponentOverrides(overrides: ComponentOverrides): ComponentOverrides {
  return Object.fromEntries(Object.entries(overrides).map(([componentId, values]) => [componentId, { ...values }])) as ComponentOverrides
}

function cloneDependencies(
  dependencies: Record<'baseComponent' | 'iconMap' | 'pagePattern', ThemePackageDependency>,
): Record<'baseComponent' | 'iconMap' | 'pagePattern', ThemePackageDependency> {
  return {
    baseComponent: { ...dependencies.baseComponent },
    iconMap: { ...dependencies.iconMap },
    pagePattern: { ...dependencies.pagePattern },
  }
}

function sameComponentOverrides(left: ComponentOverrides, right: ComponentOverrides): boolean {
  return JSON.stringify(left) === JSON.stringify(right)
}

function componentOverrideCount(current: ComponentOverrides, saved: ComponentOverrides): number {
  const componentIds = new Set([...Object.keys(current), ...Object.keys(saved)])
  let count = 0
  for (const componentId of componentIds) {
    const keys = new Set([
      ...Object.keys(current[componentId as EditableComponentId] ?? {}),
      ...Object.keys(saved[componentId as EditableComponentId] ?? {}),
    ])
    for (const key of keys) {
      if (current[componentId as EditableComponentId]?.[key] !== saved[componentId as EditableComponentId]?.[key]) count += 1
    }
  }
  return count
}

function isSchemaValueValid(
  field: NonNullable<ComponentDefinition['editor']>['schema'][number],
  value: unknown,
): boolean {
  if (field.type === 'number') {
    return typeof value === 'number' && Number.isInteger(value) && value >= field.minimum! && value <= field.maximum!
  }
  if (field.type === 'color') return typeof value === 'string' && /^#[0-9A-Fa-f]{6}$/.test(value)
  return typeof value === 'string' && field.options?.includes(value) === true
}

function changeEntries(base: ThemePayload, current: ThemePayload): ThemeChangeEntry[] {
  return leafChanges(base, current)
}

function leafChanges(base: unknown, current: unknown, prefix = ''): ThemeChangeEntry[] {
  if (isRecord(base) && isRecord(current)) {
    return [...new Set([...Object.keys(base), ...Object.keys(current)])]
      .filter((key) => key !== 'schemaVersion')
      .flatMap((key) => leafChanges(base[key], current[key], prefix ? `${prefix}.${key}` : key))
  }
  return (typeof base === 'string' || typeof base === 'number')
    && (typeof current === 'string' || typeof current === 'number')
    && base !== current
    ? [{ path: prefix, from: base, to: current }]
    : []
}

function sameThemePayload(left: ThemePayload, right: ThemePayload): boolean {
  return changeEntries(left, right).length === 0
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}
