// `npm run dev`: builds the Go API, then runs it together with Vite. With --api, only the API.
import { spawn, spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const options = { cwd: rootDir, stdio: 'inherit' }

const apiBin = path.join(rootDir, 'backend', 'bin', process.platform === 'win32' ? 'api.exe' : 'api')
const built = spawnSync('go', ['build', '-o', apiBin, './backend'], options)
if (built.error) console.error('Go is needed to run the API. Get it from https://go.dev/dl/')
if (built.status !== 0) process.exit(1)

const children = [spawn(apiBin, [], options)]
if (!process.argv.includes('--api')) {
  children.push(spawn(process.execPath, [path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js')], options))
}

function stop(code) {
  for (const child of children) child.kill()
  process.exit(code)
}

process.on('SIGINT', () => stop(0))
process.on('SIGTERM', () => stop(0))
for (const child of children) child.on('exit', (code) => stop(code ?? 0))
