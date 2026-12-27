import { useSyncExternalStore } from 'react'
import { defaults } from '../data/content'

const NONE = {}
let saved = NONE // the parts that were edited in the dashboard
let loading = false
const listeners = new Set()

function subscribe(listener) {
  listeners.add(listener)
  if (!loading) {
    loading = true
    fetch('/api/content')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data?.content) return
        saved = data.content
        listeners.forEach((l) => l())
      })
      .catch(() => {}) // keep the built-in content
  }
  return () => listeners.delete(listener)
}

/** One editable part of the site, as a list. See src/data/content.js for the names. */
export function useContent(id) {
  const all = useSyncExternalStore(subscribe, () => saved, () => NONE)
  return Array.isArray(all[id]) ? all[id] : defaults[id]
}

/** Contact address and social links, plus `mailto(subject)`. */
export function useSettings() {
  const settings = useContent('settings')[0]
  const mailto = (subject) => `mailto:${settings.email}${subject ? `?subject=${encodeURIComponent(subject)}` : ''}`
  return { ...settings, mailto }
}
