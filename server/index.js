// Local API server, started by `npm run dev`. On Vercel the same routes run from api/index.js.
import http from 'node:http'
import { existsSync } from 'node:fs'
import { getDb } from './db.js'
import { handleApi } from './app.js'

if (existsSync('.env.local')) process.loadEnvFile('.env.local')

// API_PORT (not PORT) so hosts/tools that set PORT for the web server don't collide with the API.
const PORT = Number(process.env.API_PORT) || 5000

http.createServer(handleApi).listen(PORT, async () => {
  await getDb()
  console.log(`[stackfolk-api] http://localhost:${PORT} · dashboard at http://localhost:5173/admin`)
})
