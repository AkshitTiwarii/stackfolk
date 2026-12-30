import fs from 'node:fs/promises'
import path from 'node:path'
import { createServer } from 'vite'

const escapeHtml = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function headTags({ title, description, url, image, jsonLd }) {
  const t = escapeHtml(title)
  const d = escapeHtml(description)
  return [
    `<title>${t}</title>`,
    `<meta name="description" content="${d}" />`,
    `<link rel="canonical" href="${url}" />`,
    '<meta property="og:type" content="website" />',
    '<meta property="og:locale" content="en_US" />',
    '<meta property="og:site_name" content="Stackfolk" />',
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:title" content="${t}" />`,
    `<meta property="og:description" content="${d}" />`,
    `<meta property="og:image" content="${image}" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    `<meta property="og:image:alt" content="${t}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    '<meta name="twitter:site" content="@stackfolk_" />',
    `<meta name="twitter:title" content="${t}" />`,
    `<meta name="twitter:description" content="${d}" />`,
    `<meta name="twitter:image" content="${image}" />`,
    `<script type="application/ld+json" id="schema">${jsonLd}</script>`,
  ].join('\n    ')
}

/** Vite plugin: after the build, write full HTML for every page plus sitemap.xml. */
export default function prerender() {
  let config
  return {
    name: 'stackfolk-prerender',
    apply: 'build',
    configResolved(resolved) {
      config = resolved
    },
    // Only once the bundle has really been written, so a failed build never gets here.
    async writeBundle() {
      const outDir = path.resolve(config.root, config.build.outDir)
      const template = await fs.readFile(path.join(outDir, 'index.html'), 'utf8')
      if (!/<!--seo-->[\s\S]*<!--\/seo-->/.test(template) || !template.includes('<div id="root"></div>')) {
        throw new Error('index.html is missing the seo markers or an empty #root')
      }
      const server = await createServer({
        root: config.root,
        logLevel: 'error',
        appType: 'custom',
        server: { middlewareMode: true, hmr: false, watch: null },
        optimizeDeps: { noDiscovery: true, include: [] },
      })
      try {
        const { render, getSeo, pages, pageUrl } = await server.ssrLoadModule('/src/entry-server.jsx')
        const routes = Object.keys(pages)
        for (const route of routes) {
          const html = template
            .replace(/<!--seo-->[\s\S]*<!--\/seo-->/, () => headTags(getSeo(route)))
            .replace('<div id="root"></div>', () => `<div id="root">${render(route)}</div>`)
          const file = path.join(outDir, route, 'index.html')
          await fs.mkdir(path.dirname(file), { recursive: true })
          await fs.writeFile(file, html)
        }
        // Pages that only exist in the browser (/admin, /events/<name> and the community) start from this empty page.
        await fs.writeFile(
          path.join(outDir, 'shell.html'),
          template.replace(/<!--seo-->[\s\S]*<!--\/seo-->/, () => headTags(getSeo('/events'))),
        )
        const today = new Date().toISOString().slice(0, 10)
        const extraPublic = ['/feed', '/nearby', '/builders', '/communities', '/hub/appstorm', '/shop', '/rank']
        const allUrls = [...new Set([...routes, ...extraPublic])]
        const urls = allUrls
          .map((r) => {
            const priority = r === '/' ? '1.0' : ['/events', '/feed', '/hub/appstorm', '/jobs'].includes(r) ? '0.9' : '0.7'
            const freq = ['/feed', '/events', '/jobs', '/hub/appstorm'].includes(r) ? 'daily' : 'weekly'
            return `  <url><loc>${pageUrl(r)}</loc><lastmod>${today}</lastmod><changefreq>${freq}</changefreq><priority>${priority}</priority></url>`
          })
          .join('\n')
        await fs.writeFile(
          path.join(outDir, 'sitemap.xml'),
          `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
        )
        config.logger.info(`prerendered ${routes.length} pages + sitemap.xml`)
      } finally {
        await server.close()
      }
    },
  }
}
