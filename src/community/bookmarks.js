import { useSyncExternalStore } from 'react'
import { useSession } from '../hooks/useSession'

const subscribers = new Set()
function subscribe(fn) {
  subscribers.add(fn)
  window.addEventListener('storage', fn)
  return () => {
    subscribers.delete(fn)
    window.removeEventListener('storage', fn)
  }
}

function read(key) {
  try { return localStorage.getItem(key) } catch { return null }
}

function ids(raw) {
  try {
    const data = JSON.parse(raw)
    if (Array.isArray(data)) return data.filter(id => typeof id === 'string' && /^[a-f0-9-]{36}$/.test(id))
  } catch { /* Ignore malformed local data. */ }
  return []
}

export function useBookmarks() {
  const { user } = useSession()
  const key = 'stackfolk-saved:' + (user ? '@' + user.handle : 'visitor')
  const raw = useSyncExternalStore(subscribe, () => read(key))
  const toggle = id => {
    const before = ids(read(key))
    const next = before.includes(id) ? before.filter(x => x !== id) : [id, ...before]
    try { localStorage.setItem(key, JSON.stringify(next)) } catch { return false }
    subscribers.forEach(fn => fn())
    return true
  }
  return { bookmarks: ids(raw), toggle }
}
