import { describe, expect, it } from 'vitest'
import * as themeContract from '../../packages/contracts/src/theme.js'

type ThemePayloadV2 = {
  schemaVersion: 2
  tokens: {
    color: Record<string, string>
    spacing: Record<string, number>
    radius: Record<string, number>
    shadow: Record<string, 'none' | 'light' | 'medium'>
  }
  components: { AppButton: { height: 32 | 36 | 40; horizontalPadding: number; iconGap: number } }
}

const normalizeThemePayload = (payload: unknown): ThemePayloadV2 => {
  const normalizer = (themeContract as { normalizeThemePayload?: (value: unknown) => ThemePayloadV2 })
    .normalizeThemePayload
  return normalizer!(payload)
}

const validateThemePayload = (payload: unknown): { valid: boolean; errors: Record<string, string> } => {
  const validator = (themeContract as {
    validateThemePayload?: (value: unknown) => { valid: boolean; errors: Record<string, string> }
  }).validateThemePayload
  return validator!(payload)
}

describe('Theme v2 contract', () => {
  it('exports the v2 normalizer contract', () => {
    expect(themeContract).toHaveProperty('normalizeThemePayload', expect.any(Function))
    expect(themeContract).toHaveProperty('validateThemePayload', expect.any(Function))
  })

  it('maps the immutable v1 Button payload to a complete v2 theme without changing its source object', () => {
    const legacy = { buttonHeight: 36, colorPrimary: '#1677FF', horizontalPadding: 20, iconGap: 12, radius: 8, shadow: 'light' }
    expect(normalizeThemePayload(legacy)).toMatchObject({
      schemaVersion: 2,
      tokens: {
        color: { brandPrimary: '#1677FF' },
        radius: { md: 8 },
        shadow: { card: 'light', raised: 'medium' },
      },
      components: { AppButton: { height: 36, horizontalPadding: 20, iconGap: 12 } },
    })
    expect(legacy).toEqual({ buttonHeight: 36, colorPrimary: '#1677FF', horizontalPadding: 20, iconGap: 12, radius: 8, shadow: 'light' })
  })

  it('rejects unknown v2 paths and non-ascending radius values', () => {
    const invalid = normalizeThemePayload({ buttonHeight: 32, colorPrimary: '#409EFF', radius: 8 })
    invalid.tokens.radius = { sm: 12, md: 8, lg: 16 }
    ;(invalid as Record<string, unknown>).extra = true
    expect(validateThemePayload(invalid)).toMatchObject({ valid: false })
  })

  it('rejects unsupported legacy keys and non-object legacy inputs', () => {
    expect(() => normalizeThemePayload({ buttonHeight: 32, freeCss: 'body{}' })).toThrow()
    expect(() => normalizeThemePayload(null)).toThrow()
  })
})
