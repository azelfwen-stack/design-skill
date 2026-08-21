import { defineStore } from 'pinia'
import {
  educationLightAppButtonDefaults,
  educationLightAppButtonFields,
  validateEducationLightAppButtonField,
  type EducationLightAppButtonField,
  type EducationLightAppButtonPayload,
} from '../../../../packages/contracts/src/theme.js'
import { getDraft, saveDraft, type ThemeDraftResponse } from '../services/api.js'

export type ThemePayload = EducationLightAppButtonPayload

export const useEditorStore = defineStore('theme-editor', {
  state: () => ({
    draftId: '',
    errorMessage: '',
    fieldErrors: {} as Partial<Record<EducationLightAppButtonField, string>>,
    generation: 0,
    isLoading: false,
    isReady: false,
    isSaving: false,
    payload: { ...educationLightAppButtonDefaults },
    publishedBasePayload: { ...educationLightAppButtonDefaults },
    revision: 0,
    savedPayload: { ...educationLightAppButtonDefaults },
    saveTimer: undefined as ReturnType<typeof setTimeout> | undefined,
    status: 'idle' as 'idle' | 'saved' | 'unsaved' | 'failed',
  }),
  getters: {
    draftChangeEntries(state): Array<{ field: keyof ThemePayload; from: string | number; to: string | number }> {
      return changeEntries(state.publishedBasePayload, state.payload)
    },
    draftChangeCount(): number {
      return this.draftChangeEntries.length
    },
    hasUnsavedChanges(state): boolean {
      return state.status === 'failed' || !samePayload(state.payload, state.savedPayload)
    },
    isEditable(state): boolean {
      return state.isReady && !state.isLoading
    },
    unsavedChangeCount(state): number {
      return changeEntries(state.savedPayload, state.payload).length
    },
  },
  actions: {
    async loadDraft(draftId: string): Promise<void> {
      this.clearActiveDraft()
      this.isLoading = true
      const generation = this.generation
      try {
        const draft = await getDraft(draftId)
        if (generation === this.generation) this.setDraft(draft)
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
      this.draftId = ''
      this.errorMessage = ''
      this.fieldErrors = {}
      this.isReady = false
      this.isSaving = false
      this.payload = { ...educationLightAppButtonDefaults }
      this.publishedBasePayload = { ...educationLightAppButtonDefaults }
      this.revision = 0
      this.savedPayload = { ...educationLightAppButtonDefaults }
      this.saveTimer = undefined
      this.status = 'idle'
    },
    setDraft(draft: ThemeDraftResponse): void {
      this.draftId = draft.draftId
      this.revision = draft.revision
      this.publishedBasePayload = normalizeThemePayload(draft.basePayload ?? draft.payload)
      this.savedPayload = normalizeThemePayload(draft.payload)
      this.payload = { ...this.savedPayload }
      this.isReady = true
      this.status = 'saved'
      this.errorMessage = ''
      this.fieldErrors = {}
    },
    updateField<Field extends keyof ThemePayload>(field: Field, value: ThemePayload[Field]): void {
      if (!this.isEditable) return
      const error = validateEducationLightAppButtonField(field, value)
      if (error) {
        this.fieldErrors = { ...this.fieldErrors, [field]: error }
        return
      }
      const { [field]: ignored, ...remainingErrors } = this.fieldErrors
      this.fieldErrors = remainingErrors
      this.payload[field] = value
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
    async saveNow(): Promise<void> {
      if (!this.isEditable || this.isSaving || !this.hasUnsavedChanges) return
      if (this.saveTimer) {
        clearTimeout(this.saveTimer)
        this.saveTimer = undefined
      }

      const draftId = this.draftId
      const generation = this.generation
      const payloadAtSave = { ...this.payload }
      const revisionAtSave = this.revision
      this.isSaving = true
      try {
        const saved = await saveDraft(draftId, revisionAtSave, payloadAtSave)
        if (generation !== this.generation || draftId !== this.draftId) return
        this.revision = saved.revision
        this.savedPayload = normalizeThemePayload(saved.payload)
        this.status = samePayload(this.payload, this.savedPayload) ? 'saved' : 'unsaved'
      } catch (error) {
        if (generation !== this.generation || draftId !== this.draftId) return
        this.status = 'failed'
        this.errorMessage = error instanceof Error ? error.message : '保存失败，请重试。'
      } finally {
        if (generation === this.generation && draftId === this.draftId) this.isSaving = false
      }
    },
  },
})

function normalizeThemePayload(payload: Record<string, unknown>): ThemePayload {
  const normalized = { ...educationLightAppButtonDefaults }
  for (const field of educationLightAppButtonFields) {
    if (!validateEducationLightAppButtonField(field, payload[field])) {
      ;(normalized as Record<EducationLightAppButtonField, unknown>)[field] = payload[field]
    }
  }
  return normalized
}

function changeEntries(
  base: ThemePayload,
  current: ThemePayload,
): Array<{ field: keyof ThemePayload; from: string | number; to: string | number }> {
  return educationLightAppButtonFields
    .filter((field) => current[field] !== base[field])
    .map((field) => ({ field, from: base[field], to: current[field] }))
}

function samePayload(left: ThemePayload, right: ThemePayload): boolean {
  return educationLightAppButtonFields.every((field) => left[field] === right[field])
}
