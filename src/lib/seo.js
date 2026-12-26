import { getSeo } from '../data/seo'

/** Keep the document head in step with the current page after client-side navigation. */
export function applySeo(route) {
  setHead(getSeo(route))
}

export function setHead({ title, description, url, jsonLd }) {
  const set = (selector, attr, value) => document.head.querySelector(selector)?.setAttribute(attr, value)
  document.title = title
  set('meta[name="description"]', 'content', description)
  set('link[rel="canonical"]', 'href', url)
  set('meta[property="og:url"]', 'content', url)
  for (const name of ['property="og:title"', 'name="twitter:title"']) set(`meta[${name}]`, 'content', title)
  for (const name of ['property="og:description"', 'name="twitter:description"']) set(`meta[${name}]`, 'content', description)
  const schema = document.getElementById('schema')
  if (schema) schema.textContent = jsonLd
}
