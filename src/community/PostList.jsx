/* eslint-disable react/prop-types */
import { useCallback, useEffect, useState } from 'react'
import { api } from '../lib/api'
import PostCard from './PostCard'
import { changed, getPosts, keep, lists, useStore } from './store'

const FRESH = 2 * 60 * 1000 // going back within this time shows the list as it was
const CHECK = 60 * 1000

/** Posts for one filter, such as "tag=go". An empty filter means everything. */
export default function PostList({ query = '', live = false, empty }) {
  useStore()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [waiting, setWaiting] = useState(0)
  const list = lists.get(query)

  const load = useCallback(async (before = '') => {
    setError('')
    setBusy(true)
    try {
      const { posts, next } = await api(`/feed?${query}${before && `&before=${before}`}`)
      const ids = keep(posts)
      const old = before ? lists.get(query)?.ids || [] : []
      lists.set(query, { ids: [...old, ...ids.filter((id) => !old.includes(id))], next, at: Date.now() })
      if (!before) setWaiting(0)
      changed()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }, [query])

  const missing = !list
  useEffect(() => {
    if (missing || Date.now() - lists.get(query).at > FRESH) load()
  }, [missing, load, query])

  // Look for new posts now and then, but let the reader decide when the list moves
  useEffect(() => {
    if (!live) return
    const timer = setInterval(async () => {
      const known = lists.get(query)?.ids
      if (document.hidden || !known) return
      const res = await api(`/feed?${query}`).catch(() => null)
      if (res) setWaiting(known[0] ? res.posts.findIndex((p) => p.id === known[0]) : res.posts.length)
    }, CHECK)
    return () => clearInterval(timer)
  }, [live, query])

  const posts = getPosts(list?.ids || [])
  return (
    <>
      {waiting > 0 && <button type="button" className="cm-new" onClick={() => load()}>Show {waiting} new {waiting === 1 ? 'post' : 'posts'}</button>}
      {error && <p className="cm-error" role="alert">{error} <button type="button" onClick={() => load()}>Try again</button></p>}
      {posts.map((p) => <PostCard key={p.id} post={p} />)}
      {list && !posts.length && !busy && (typeof empty === 'string' ? <p className="cm-empty">{empty}</p> : empty)}
      {!list && busy && <p className="cm-empty" aria-busy="true">Loading</p>}
      {list?.next && <button type="button" className="cm-more" disabled={busy} onClick={() => load(list.next)}>{busy ? 'Loading' : 'Show more'}</button>}
    </>
  )
}
