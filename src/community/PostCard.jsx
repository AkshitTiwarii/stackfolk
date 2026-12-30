/* eslint-disable react/prop-types */
import { useContext, useEffect, useRef, useState } from 'react'
import { Bookmark, Ellipsis, Flag, Heart, Link2, MessageSquare, Trash2 } from 'lucide-react'
import { useSession } from '../hooks/useSession'
import { api } from '../lib/api'
import { useBookmarks } from './bookmarks'
import Avatar from './Avatar'
import Link, { Navigate } from './Link'
import PostText from './PostText'
import { dropPost, patchPost } from './store'

export const KINDS = { shipped: 'Shipped', question: 'Question', team: 'Looking for team' }

export function ago(iso) {
  const s = Math.max(0, (Date.now() - new Date(iso)) / 1000)
  if (s < 60) return 'now'
  if (s < 3600) return `${Math.floor(s / 60)}m`
  if (s < 86400) return `${Math.floor(s / 3600)}h`
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d`
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: s > 300 * 86400 ? 'numeric' : undefined }).format(new Date(iso))
}

const exact = (iso) => new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))

function Menu({ post, onRemoved, say }) {
  const [open, setOpen] = useState(false)
  const box = useRef(null)
  const navigate = useContext(Navigate)
  const { user } = useSession()

  useEffect(() => {
    if (!open) return
    const close = (e) => {
      if (e.type === 'keydown' ? e.key === 'Escape' : !box.current?.contains(e.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  const run = (action) => async () => {
    setOpen(false)
    try {
      await action()
    } catch (err) {
      say(err.message)
    }
  }
  const copy = run(async () => {
    await navigator.clipboard.writeText(`${window.location.origin}/post/${post.id}`)
    say('Link copied.')
  })
  const remove = run(async () => {
    if (!window.confirm('Delete this post? This cannot be undone.')) return
    await api(`/posts/${post.id}`, { method: 'DELETE' })
    onRemoved?.()
    dropPost(post.id)
  })
  const report = run(async () => {
    if (!user) return navigate('/login')
    const reason = window.prompt('What is wrong with this post? The Stackfolk team will look at it.')
    if (reason === null) return
    await api(`/posts/${post.id}/report`, { method: 'POST', body: { reason } })
    say('Thank you. The team will look at it.')
  })

  return (
    <div className="cm-menu" ref={box}>
      <button type="button" className="cm-act" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label="More"><Ellipsis size={18} aria-hidden="true" /></button>
      {open && (
        <div className="cm-menu__list">
          <button type="button" onClick={copy}><Link2 size={16} aria-hidden="true" /> Copy link</button>
          {post.mine
            ? <button type="button" onClick={remove}><Trash2 size={16} aria-hidden="true" /> Delete</button>
            : <button type="button" onClick={report}><Flag size={16} aria-hidden="true" /> Report</button>}
        </div>
      )}
    </div>
  )
}

export default function PostCard({ post, main = false, inThread = false, onRemoved }) {
  const navigate = useContext(Navigate)
  const { user } = useSession()
  const [note, setNote] = useState('')
  const busy = useRef(false)
  const { bookmarks, toggle } = useBookmarks()
  const saved = bookmarks.includes(post.id)
  const page = `/post/${post.id}`

  const like = async () => {
    if (!user) return navigate('/login')
    if (busy.current) return
    busy.current = true
    const { liked, likes } = post
    patchPost(post.id, { liked: !liked, likes: likes + (liked ? -1 : 1) })
    try {
      patchPost(post.id, await api(`/posts/${post.id}/like`, { method: liked ? 'DELETE' : 'POST' }))
    } catch (err) {
      patchPost(post.id, { liked, likes })
      setNote(err.message)
    } finally {
      busy.current = false
    }
  }

  // The whole card opens the post, except its links and buttons, and not while text is being selected
  const open = (e) => {
    if (main || e.target.closest('a, button, pre') || window.getSelection()?.toString()) return
    navigate(page)
  }

  return (
    <article className={`cm-post ${main ? 'cm-post--main' : ''}`} onClick={open}>
      <Link to={`/u/${post.author.handle}`} tabIndex={-1} aria-hidden="true"><Avatar user={post.author} /></Link>
      <div className="cm-post__body">
        <header className="cm-post__head">
          <Link to={`/u/${post.author.handle}`} className="cm-post__name">{post.author.name}</Link>
          <Link to={`/u/${post.author.handle}`} className="cm-meta">@{post.author.handle}</Link>
          <Link to={page} className="cm-meta" title={exact(post.createdAt)}><time dateTime={post.createdAt}>{main ? exact(post.createdAt) : ago(post.createdAt)}</time></Link>
          {post.kind && <span className={`cm-kind cm-kind--${post.kind}`}>{KINDS[post.kind]}</span>}
        </header>
        {post.replyTo && !main && !inThread && <Link to={`/post/${post.replyTo}`} className="cm-meta cm-post__reply">in reply to a post</Link>}
        <PostText text={post.text} />
        {post.image && <img className="cm-photo" src={post.image} alt={post.imageAlt || `Photo by ${post.author.name}`} loading="lazy" />}
        <footer className="cm-post__acts">
          <Link to={page} className="cm-act" aria-label={`${post.replies} replies`}><MessageSquare size={17} aria-hidden="true" />{post.replies || ''}</Link>
          <button type="button" className={`cm-act cm-act--like ${post.liked ? 'is-on' : ''}`} onClick={like} aria-pressed={post.liked} aria-label={`Like, ${post.likes} so far`}>
            <Heart size={17} aria-hidden="true" fill={post.liked ? 'currentColor' : 'none'} />{post.likes || ''}
          </button>
          <button className="cm-act cm-save" type="button" aria-pressed={saved}
            aria-label={saved ? 'Remove from saved' : 'Save post'} title={saved ? 'Remove from saved' : 'Save in this browser'}
            onClick={() => setNote(toggle(post.id) ? '' : 'Could not save in this browser.')}>
            <Bookmark size={18} fill={saved ? 'currentColor' : 'none'} />
          </button>
          <Menu post={post} onRemoved={onRemoved} say={setNote} />
          <span className="cm-post__note" role="status">{note}</span>
        </footer>
      </div>
    </article>
  )
}
