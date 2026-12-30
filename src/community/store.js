import { useSyncExternalStore } from 'react'

// Every loaded post, once. Lists hold only ids, so a like shows up wherever the post is on screen,
// and going back to a list finds it as it was left. First-page snapshots persist locally for instant loads.
const CACHE_KEY = 'stackfolk-feed-cache'
const posts = new Map()
export const lists = new Map()
const listeners = new Set()
let version = 0

// Hydrate initial feed snapshot for zero-latency repeat visits
if (typeof window !== 'undefined') {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (raw) {
      const snap = JSON.parse(raw)
      if (Array.isArray(snap?.posts)) {
        for (const p of snap.posts) {
          if (p?.id) posts.set(p.id, p)
        }
        if (Array.isArray(snap?.ids) && snap.ids.length) {
          lists.set('', { ids: snap.ids, next: snap.next || '', at: snap.at || 0 })
        }
      }
    }
  } catch {
    // Ignore storage errors
  }
}

function saveSnapshot() {
  if (typeof window === 'undefined') return
  const main = lists.get('')
  if (!main?.ids?.length) return
  try {
    const ids = main.ids.slice(0, 20)
    const snap = {
      ids,
      next: main.next || '',
      at: main.at || Date.now(),
      posts: ids.map((id) => posts.get(id)).filter(Boolean),
    }
    localStorage.setItem(CACHE_KEY, JSON.stringify(snap))
  } catch {
    // Ignore quota errors
  }
}

export function changed() {
  version += 1
  listeners.forEach((l) => l())
}

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Draws the component again whenever a post or a list changes. */
export const useStore = () => useSyncExternalStore(subscribe, () => version)

export const getPosts = (ids) => ids.map((id) => posts.get(id)).filter(Boolean)

export function keep(list) {
  list.forEach((p) => posts.set(p.id, p))
  return list.map((p) => p.id)
}

export function patchPost(id, changes) {
  const post = posts.get(id)
  if (post) {
    posts.set(id, { ...post, ...changes })
    saveSnapshot()
  }
  changed()
}

export function dropPost(id) {
  const parent = posts.get(posts.get(id)?.replyTo)
  if (parent) posts.set(parent.id, { ...parent, replies: Math.max(0, parent.replies - 1) })
  posts.delete(id)
  for (const [, list] of lists) {
    if (list?.ids) list.ids = list.ids.filter((x) => x !== id)
  }
  saveSnapshot()
  changed()
}

/** Put a post that was just written at the top of the lists it belongs in. */
export function addPost(post) {
  const known = posts.has(post.id)
  keep([post])
  const parent = posts.get(post.replyTo)
  if (parent && !known) posts.set(parent.id, { ...parent, replies: parent.replies + 1 })
  if (!post.replyTo) {
    const keys = ['', 'following=1', `kind=${post.kind}`, `by=${post.author.handle}`]
    if (post.eventSlug) keys.push(`event=${post.eventSlug}`)
    for (const key of keys) {
      const list = lists.get(key)
      if (list?.ids) list.ids = [post.id, ...list.ids.filter((id) => id !== post.id)]
    }
    saveSnapshot()
  }
  changed()
}

/** Save feed cache after a fetch completes. */
export function persistFeed() {
  saveSnapshot()
}

/** Signing in or out changes what every list looks like. */
export function forgetAll() {
  posts.clear()
  lists.clear()
  if (typeof window !== 'undefined') {
    try { localStorage.removeItem(CACHE_KEY) } catch { /* ignore */ }
  }
  changed()
}
