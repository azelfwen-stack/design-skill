import Fastify from 'fastify'
import { createDatabase } from './db/schema.js'
import { seedAssets } from './db/seed.js'
import { registerAssetRoutes } from './routes/assets.js'
import { registerDraftRoutes } from './routes/drafts.js'
import { registerProfileRoutes } from './routes/profiles.js'
import { registerSkillContextRoutes } from './routes/skill-context.js'

export function createServer(databasePath = ':memory:') {
  const db = createDatabase(databasePath)
  seedAssets(db)
  const server = Fastify()

  registerAssetRoutes(server, db)
  registerDraftRoutes(server, db)
  registerProfileRoutes(server, db)
  registerSkillContextRoutes(server, db)

  server.addHook('onClose', () => {
    db.close()
  })

  return server
}
