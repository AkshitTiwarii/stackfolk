import { getSeo } from '../data/seo'

/** Keep the document head in step with the current page after client-side navigation. */
export function applySeo(route) {
  setHead(getSeo(route))
}

export function setHead({ title, description, url, image, robots, jsonLd }) {
  const set = (selector, attr, value) => {
    if (!value) return
    let el = document.head.querySelector(selector)
    if (!el && selector.startsWith('meta[')) {
      el = document.createElement('meta')
      const m = selector.match(/meta\[(name|property)="([^"]+)"\]/)
      if (m) el.setAttribute(m[1], m[2])
      document.head.appendChild(el)
    }
    el?.setAttribute(attr, value)
  }
  document.title = title
  set('meta[name="description"]', 'content', description)
  set('meta[name="robots"]', 'content', robots || 'index, follow, max-image-preview:large')
  set('link[rel="canonical"]', 'href', url)
  set('meta[property="og:url"]', 'content', url)
  if (image) {
    set('meta[property="og:image"]', 'content', image)
    set('meta[name="twitter:image"]', 'content', image)
  }
  for (const name of ['property="og:title"', 'name="twitter:title"']) set(`meta[${name}]`, 'content', title)
  for (const name of ['property="og:description"', 'name="twitter:description"']) set(`meta[${name}]`, 'content', description)
  const schema = document.getElementById('schema')
  if (schema && jsonLd !== undefined) schema.textContent = jsonLd
}
