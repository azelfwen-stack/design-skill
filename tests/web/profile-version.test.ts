import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('Profile version detail', () => {
  it('shows the locked Theme schema version and concise v2 token summary', async () => {
    const source = await readFile(resolve('apps/web/src/pages/ProfileVersionPage.vue'), 'utf8')

    expect(source).toContain('theme.schemaVersion')
    expect(source).toContain('brandPrimary')
    expect(source).toContain('AppButton')
  })
})
