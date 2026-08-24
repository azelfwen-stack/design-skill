import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { createServer } from './server.js'

const databasePath = resolve(process.cwd(), 'data', 'asset-platform.db')
mkdirSync(dirname(databasePath), { recursive: true })

const server = createServer(databasePath)

async function start(): Promise<void> {
  await server.listen({ host: '127.0.0.1', port: 8787 })
}

void start()
