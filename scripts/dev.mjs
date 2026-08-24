import { spawn } from 'node:child_process'

const children = [
  spawn(process.execPath, ['./node_modules/vite-node/vite-node.mjs', '--script', 'apps/api/src/entry.ts'], { stdio: 'inherit' }),
  spawn(process.execPath, ['./node_modules/vite/bin/vite.js', '--config', 'apps/web/vite.config.ts'], { stdio: 'inherit' }),
]

let stopping = false

function stop(exitCode = 0) {
  if (stopping) return
  stopping = true
  for (const child of children) child.kill()
  process.exitCode = exitCode
}

process.on('SIGINT', () => stop())
process.on('SIGTERM', () => stop())
for (const child of children) child.on('exit', (code) => {
  if (!stopping) stop(code ?? 1)
})
