import Fastify from 'fastify'
import { createDatabase } from './db/schema.js'
import { seedAssets } from './db/seed.js'

export function createServer(databasePath = ':memory:') {
  const db = createDatabase(databasePath)
  seedAssets(db)
  const server = Fastify()

  server.addHook('onClose', () => {
    db.close()
  })

  return server
}
