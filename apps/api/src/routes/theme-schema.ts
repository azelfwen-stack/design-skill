import { themeSchema } from '../../../../packages/contracts/src/theme.js'
import type { FastifyInstance } from 'fastify'

export function registerThemeSchemaRoutes(server: FastifyInstance): void {
  server.get('/api/v1/theme-schema', () => ({
    schemaVersion: 2,
    sections: Object.entries(themeSchema).map(([id, section]) => ({ id, ...section })),
  }))
}
