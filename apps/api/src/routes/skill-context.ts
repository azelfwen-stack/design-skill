import type { FastifyInstance } from 'fastify'
import type { AssetPlatformDatabase } from '../db/schema.js'
import { createProfileLockfile, resolveSkillContext } from '../services/lockfile-service.js'

export function registerSkillContextRoutes(server: FastifyInstance, db: AssetPlatformDatabase): void {
  server.get('/api/v1/skill-context', (request, reply) => {
    const result = resolveSkillContext(db, (request.query as { designProfile?: unknown }).designProfile)
    return 'error' in result
      ? reply.code(result.error.statusCode).send(result.error)
      : result.value
  })

  server.post('/api/v1/skill-context/lockfile', (request, reply) => {
    const result = createProfileLockfile(db, (request.body as { designProfile?: unknown } | undefined)?.designProfile)
    return 'error' in result
      ? reply.code(result.error.statusCode).send(result.error)
      : result.value
  })
}
