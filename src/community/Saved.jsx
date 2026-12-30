/* eslint-disable react/prop-types */
import { useEffect, useState } from 'react'
import { Bookmark } from 'lucide-react'
import { api } from '../lib/api'
import { useBookmarks } from './bookmarks'
import EmptyState from './EmptyState'
import { Head } from './Pages'
import PostCard from './PostCard'
import { getPosts, keep, useStore } from './store'

function SavedPost({ id }) {
  useStore()
  const [post] = getPosts([id])
  const [error, setError] = useState('')
  const [loaded, setLoaded] = useState(false)
  const { toggle } = useBookmarks()
  useEffect(() => {
    let current = true
    api('/posts/' + id).then(
      data => {
        if (!current) return
        keep([data.post])
        setLoaded(true)
      },
      err => current && setError(err.status === 404 ? 'Post no longer available.' : err.message),
    )
    return () => { current = false }
  }, [id])
  if (error) return <p className="cm-empty">{error} <button className="cm-textbtn" onClick={() => toggle(id)}>Remove</button></p>
  if (!loaded || !post) return <p className="cm-empty">Loading post…</p>
  return <PostCard post={post} onRemoved={() => toggle(id)} />
}

export default function Saved() {
  const { bookmarks } = useBookmarks()
  const [limit, setLimit] = useState(6)
  return (
    <>
      <Head title="Saved posts" />
      <p className="saved-note"><Bookmark size={16} />Saved in this browser</p>
      {bookmarks.slice(0, limit).map(id => <SavedPost key={id} id={id} />)}
      {bookmarks.length > limit && <button className="cm-more" onClick={() => setLimit(limit + 6)}>Show more</button>}
      {!bookmarks.length && <EmptyState icon={Bookmark} title="Keep a post for later" to="/feed" action="Explore the feed">Select the bookmark on any post to save it here.</EmptyState>}
    </>
  )
}
