import { defineStore } from 'pinia'
import { getDraft, saveDraft, type ThemeDraftResponse } from '../services/api.js'

export type ThemePayload = {
  buttonHeight: 32 | 36 | 40
  colorPrimary: string
  horizontalPadding: number
  iconGap: number
  radius: number
  shadow: 'none' | 'light' | 'medium'
}

const defaultThemePayload: ThemePayload = {
  buttonHeight: 32,
  colorPrimary: '#409EFF',
  horizontalPadding: 16,
  iconGap: 8,
  radius: 8,
  shadow: 'light',
}

export const useEditorStore = defineStore('theme-editor', {
  state: () => ({
    basePayload: { ...defaultThemePayload },
    draftId: '',
    errorMessage: '',
    isLoading: false,
    isSaving: false,
    payload: { ...defaultThemePayload },
    revision: 0,
    saveTimer: undefined as ReturnType<typeof setTimeout> | undefined,
    status: 'idle' as 'idle' | 'saved' | 'unsaved' | 'failed',
  }),
  getters: {
    changeEntries(state): Array<{ field: keyof ThemePayload; from: string | number; to: string | number }> {
      return (Object.keys(state.payload) as Array<keyof ThemePayload>)
        .filter((field) => state.payload[field] !== state.basePayload[field])
        .map((field) => ({ field, from: state.basePayload[field], to: state.payload[field] }))
    },
    changeCount(): number {
      return this.changeEntries.length
    },
    hasUnsavedChanges(): boolean {
      return this.status === 'unsaved' || this.status === 'failed'
    },
  },
  actions: {
    async loadDraft(draftId: string): Promise<void> {
      this.isLoading = true
      this.errorMessage = ''
      try {
        this.setDraft(await getDraft(draftId))
      } catch (error) {
        this.status = 'failed'
        this.errorMessage = error instanceof Error ? error.message : '无法读取草稿。'
      } finally {
        this.isLoading = false
      }
    },
    setDraft(draft: ThemeDraftResponse): void {
      this.draftId = draft.draftId
      this.revision = draft.revision
      this.basePayload = normalizeThemePayload(draft.payload)
      this.payload = { ...this.basePayload }
      this.status = 'saved'
      this.errorMessage = ''
    },
    updateField<Field extends keyof ThemePayload>(field: Field, value: ThemePayload[Field]): void {
      this.payload[field] = value
      this.status = 'unsaved'
      this.errorMessage = ''
      this.scheduleSave()
    },
    scheduleSave(): void {
      if (!this.draftId) return
      if (this.saveTimer) clearTimeout(this.saveTimer)
      this.saveTimer = setTimeout(() => {
        this.saveTimer = undefined
        void this.saveNow()
      }, 500)
    },
    async saveNow(): Promise<void> {
      if (!this.draftId || this.isSaving || !this.hasUnsavedChanges) return
      if (this.saveTimer) {
        clearTimeout(this.saveTimer)
        this.saveTimer = undefined
      }

      const payloadAtSave = { ...this.payload }
      this.isSaving = true
      try {
        const saved = await saveDraft(this.draftId, this.revision, payloadAtSave)
        this.revision = saved.revision
        this.basePayload = normalizeThemePayload(saved.payload)
        if (samePayload(this.payload, payloadAtSave)) {
          this.status = 'saved'
        }
      } catch (error) {
        this.status = 'failed'
        this.errorMessage = error instanceof Error ? error.message : '保存失败，请重试。'
      } finally {
        this.isSaving = false
      }
    },
  },
})

function normalizeThemePayload(payload: Record<string, unknown>): ThemePayload {
  return {
    buttonHeight: isButtonHeight(payload.buttonHeight) ? payload.buttonHeight : defaultThemePayload.buttonHeight,
    colorPrimary: typeof payload.colorPrimary === 'string' ? payload.colorPrimary : defaultThemePayload.colorPrimary,
    horizontalPadding: numberInRange(payload.horizontalPadding, 8, 24, defaultThemePayload.horizontalPadding),
    iconGap: numberInRange(payload.iconGap, 0, 16, defaultThemePayload.iconGap),
    radius: numberInRange(payload.radius, 0, 24, defaultThemePayload.radius),
    shadow: isShadow(payload.shadow) ? payload.shadow : defaultThemePayload.shadow,
  }
}

function isButtonHeight(value: unknown): value is ThemePayload['buttonHeight'] {
  return value === 32 || value === 36 || value === 40
}

function isShadow(value: unknown): value is ThemePayload['shadow'] {
  return value === 'none' || value === 'light' || value === 'medium'
}

function numberInRange(value: unknown, minimum: number, maximum: number, fallback: number): number {
  return typeof value === 'number' && value >= minimum && value <= maximum ? value : fallback
}

function samePayload(left: ThemePayload, right: ThemePayload): boolean {
  return (Object.keys(left) as Array<keyof ThemePayload>).every((key) => left[key] === right[key])
}
