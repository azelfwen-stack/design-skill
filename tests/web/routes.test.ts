import { describe, expect, it } from 'vitest'
import { profileCreateDrawerOpen, resolveRoute } from '../../apps/web/src/routes.js'

describe('application hash routes', () => {
  it('opens Profile creation for the dedicated new route but keeps the base route as the list', () => {
    expect(resolveRoute('#/profiles/new')).toEqual({ kind: 'profiles', openCreate: true })
    expect(resolveRoute('#/profiles')).toEqual({ kind: 'profiles', openCreate: false })
  })

  it('closes an open Profile creation drawer when the route returns to the list', () => {
    let isDrawerOpen = profileCreateDrawerOpen(true, true)

    isDrawerOpen = profileCreateDrawerOpen(false, true)

    expect(isDrawerOpen).toBe(false)
  })
})
