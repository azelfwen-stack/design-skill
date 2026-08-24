import { afterEach, describe, expect, it } from 'vitest'
import { createServer } from '../../apps/api/src/server.js'

describe('theme schema API', () => {
  const servers: ReturnType<typeof createServer>[] = []

  afterEach(async () => {
    await Promise.all(servers.splice(0).map((server) => server.close()))
  })

  it('returns the runtime schema with the four editable sections and field metadata', async () => {
    const server = createServer()
    servers.push(server)

    const response = await server.inject({ method: 'GET', url: '/api/v1/theme-schema' })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({
      schemaVersion: 2,
      sections: expect.arrayContaining([
        expect.objectContaining({
          id: 'colors',
          fields: expect.arrayContaining([
            expect.objectContaining({
              constraints: '#RRGGBB',
              impacts: expect.any(Array),
              path: 'tokens.color.brandPrimary',
              type: 'color',
            }),
          ]),
        }),
        expect.objectContaining({ id: 'spacing' }),
        expect.objectContaining({ id: 'shape' }),
        expect.objectContaining({
          id: 'componentDefaults',
          fields: expect.arrayContaining([
            expect.objectContaining({ path: 'components.AppButton.height' }),
          ]),
        }),
      ]),
    })
  })
})
