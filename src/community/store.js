import { useSyncExternalStore } from 'react'

// Every loaded post, once. Lists hold only ids, so a like shows up wherever the post is on screen,
// and going back to a list finds it as it was left.
const posts = new Map()
export const lists = new Map()
const listeners = new Set()
let version = 0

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
  if (post) posts.set(id, { ...post, ...changes })
  changed()
}

export function dropPost(id) {
  const parent = posts.get(posts.get(id)?.replyTo)
  if (parent) posts.set(parent.id, { ...parent, replies: Math.max(0, parent.replies - 1) })
  posts.delete(id)
  changed()
}

/** Put a post that was just written at the top of the lists it belongs in. */
export function addPost(post) {
  const known = posts.has(post.id) // a thread that loaded meanwhile has already counted it
  keep([post])
  const parent = posts.get(post.replyTo)
  if (parent && !known) posts.set(parent.id, { ...parent, replies: parent.replies + 1 })
  if (!post.replyTo) {
    for (const key of ['', 'following=1', `kind=${post.kind}`, `by=${post.author.handle}`]) {
      const list = lists.get(key)
      if (list?.ids) list.ids = [post.id, ...list.ids.filter((id) => id !== post.id)]
    }
  }
  changed()
}

/** Signing in or out changes what every list looks like. */
export function forgetAll() {
  posts.clear()
  lists.clear()
  changed()
}
