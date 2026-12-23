/* global process */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import prerender from './scripts/prerender.js'

const VIRTUAL_EVENTS_ID = 'virtual:past-events'
const RESOLVED_EVENTS_ID = `\0${VIRTUAL_EVENTS_ID}`
const IMAGE_RE = /\.(jpe?g|png|webp|avif|gif)$/i
const rootDir = path.dirname(fileURLToPath(import.meta.url))
const eventsDir = path.join(rootDir, 'public', 'events')

function listEventImages() {
  try {
    return fs
      .readdirSync(eventsDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && IMAGE_RE.test(entry.name))
      .map((entry) => entry.name)
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
      .map((name) => ({
        name,
        src: `/events/${encodeURIComponent(name)}`,
      }))
  } catch {
    return []
  }
}

function pastEventsPlugin() {
  return {
    name: 'stackfolk-past-events',
    resolveId(id) {
      if (id === VIRTUAL_EVENTS_ID) return RESOLVED_EVENTS_ID
    },
    load(id) {
      if (id === RESOLVED_EVENTS_ID) {
        return `export default ${JSON.stringify(listEventImages())}`
      }
    },
    configureServer(server) {
      const reloadIfEventImage = (filePath) => {
        const rel = path.relative(eventsDir, filePath)
        if (!rel.startsWith('..') && !path.isAbsolute(rel) && IMAGE_RE.test(filePath)) {
          const mod = server.moduleGraph.getModuleById(RESOLVED_EVENTS_ID)
          if (mod) server.moduleGraph.invalidateModule(mod)
          server.ws.send({ type: 'full-reload' })
        }
      }
      server.watcher.on('add', reloadIfEventImage)
      server.watcher.on('unlink', reloadIfEventImage)
    },
  }
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), pastEventsPlugin(), prerender()],
  ssr: { noExternal: ['gsap', 'trazo-stickers'] },
  server: {
    proxy: {
      '/api': {
        target: `http://localhost:${process.env.API_PORT || 5000}`,
        changeOrigin: true,
      },
    },
  },
})
