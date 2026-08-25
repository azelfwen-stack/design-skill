import Fastify from 'fastify'
import { COMPONENT_DEFINITIONS } from '../../../packages/contracts/src/components.js'
import { createDatabase } from './db/schema.js'
import { seedAssets } from './db/seed.js'
import { registerAssetRoutes } from './routes/assets.js'
import { registerDraftRoutes } from './routes/drafts.js'
import { registerProfileRoutes } from './routes/profiles.js'
import { registerSkillContextRoutes } from './routes/skill-context.js'
import { registerThemePackageRoutes } from './routes/theme-packages.js'
import { registerThemeSchemaRoutes } from './routes/theme-schema.js'

export function createServer(databasePath = ':memory:') {
  const db = createDatabase(databasePath)
  seedAssets(db)
  const server = Fastify()

  server.get('/api/v1/component-schemas', () => ({ components: COMPONENT_DEFINITIONS }))

  registerThemeSchemaRoutes(server)
  registerAssetRoutes(server, db)
  registerDraftRoutes(server, db)
  registerThemePackageRoutes(server, db)
  registerProfileRoutes(server, db)
  registerSkillContextRoutes(server, db)

  server.addHook('onClose', () => {
    db.close()
  })

  return server
}
