/* eslint-disable react/prop-types */
import { useContext, useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { toast } from 'sonner'
import { Award, BadgeCheck, CheckCircle2, Clock, Ellipsis, EyeOff, Flag, FolderGit2, GitBranch, Globe, Heart, Link2, MessageCircle, MessageSquare, ShieldCheck, Star, Tag, Trash2, Users } from 'lucide-react'
import { useSession } from '../hooks/useSession'
import { api } from '../lib/api'
import Avatar from './Avatar'
import BuilderHover from './BuilderHoverCard'
import { Medal } from './Career'
import { confirmDialog, promptDialog } from './Dialog'
import Link, { Navigate } from './Link'
import PostText from './PostText'
import RollingNumber from './RollingNumber'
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
    toast.success('Link copied')
    say('')
  })
  const remove = run(async () => {
    const ok = await confirmDialog({
      title: 'Delete post?',
      message: 'This permanently removes your post and cannot be undone.',
      confirmLabel: 'Delete',
      danger: true,
    })
    if (!ok) return
    await api(`/posts/${post.id}`, { method: 'DELETE' })
    onRemoved?.()
    dropPost(post.id)
    toast.success('Post deleted')
  })
  const report = run(async () => {
    if (!user) return navigate('/login')
    const reason = await promptDialog({
      title: 'Report post',
      message: 'What is wrong with this post? The Stackfolk team will review it.',
      placeholder: 'Optional details…',
      confirmLabel: 'Send report',
    })
    if (reason === null) return
    await api(`/posts/${post.id}/report`, { method: 'POST', body: { reason } })
    toast.success('Report sent to the team')
    say('')
  })
  const notInterested = run(async () => {
    if (!user) return navigate('/login')
    await api('/feed/signal', { method: 'POST', body: { postId: post.id, event: 'not_interested' } })
    onRemoved?.()
    dropPost(post.id)
    toast.success('Got it — we’ll show fewer posts like this')
  })
  const lessTopic = run(async () => {
    if (!user) return navigate('/login')
    const tag = post.tags?.[0] || ''
    await api('/feed/signal', { method: 'POST', body: { postId: post.id, event: 'less_topic', tag } })
    toast.success(tag ? `Muted #${tag} in For you for 30 days` : 'Adjusted your For you feed')
  })

  return (
    <div className="cm-menu" ref={box}>
      <button type="button" className="cm-act" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label="More"><Ellipsis size={18} aria-hidden="true" /></button>
      {open && (
        <div className="cm-menu__list">
          <button type="button" onClick={copy}><Link2 size={16} aria-hidden="true" /> Copy link</button>
          {!post.mine && user && (
            <>
              <button type="button" onClick={notInterested}><EyeOff size={16} aria-hidden="true" /> Not interested</button>
              {post.tags?.length > 0 && <button type="button" onClick={lessTopic}><Tag size={16} aria-hidden="true" /> Less #{post.tags[0]}</button>}
            </>
          )}
          {post.mine
            ? <button type="button" onClick={remove}><Trash2 size={16} aria-hidden="true" /> Delete</button>
            : <button type="button" onClick={report}><Flag size={16} aria-hidden="true" /> Report</button>}
        </div>
      )}
    </div>
  )
}

function ShippedMeta({ post }) {
  const hasRepo = post.repo || post.repoUrl
  const hasProof = Boolean(post.proof)
  if (!post.demoUrl && !hasRepo && !hasProof && !post.techStack?.length) return null
  return (
    <div className="cm-structured" onClick={(e) => e.stopPropagation()}>
      {hasProof && (
        <a href={post.proof.url} target="_blank" rel="noopener noreferrer nofollow ugc" className="cm-proof">
          <ShieldCheck size={14} aria-hidden="true" />
          <div className="cm-repo__body">
            <b>{post.proof.repo || post.proof.label}</b>
            {post.proof.title && <span className="cm-meta cm-repo__commit">{post.proof.title}</span>}
          </div>
          <span className="cm-proof__label">{post.proof.label}</span>
          {(post.proof.additions > 0 || post.proof.deletions > 0) && (
            <span className="cm-proof__diff">
              <em className="is-add">+{post.proof.additions}</em>
              <em className="is-del">-{post.proof.deletions}</em>
            </span>
          )}
          {post.proof.status && <span className="cm-meta">{post.proof.status}</span>}
        </a>
      )}
      {!hasProof && hasRepo && (
        <a href={post.repo?.url || post.repoUrl} target="_blank" rel="noopener noreferrer nofollow ugc" className="cm-repo">
          <GitBranch size={15} aria-hidden="true" />
          <div className="cm-repo__body">
            <b>{post.repo ? `${post.repo.owner}/${post.repo.name}` : post.repoUrl.replace(/^https?:\/\/github\.com\//i, '')}</b>
            {post.repo?.commit && <span className="cm-meta cm-repo__commit">{post.repo.commit}</span>}
          </div>
          {post.repo?.language && <span className="cm-repo__lang">{post.repo.language}</span>}
          {typeof post.repo?.stars === 'number' && <span className="cm-repo__stars"><Star size={12} aria-hidden="true" /> {post.repo.stars}</span>}
        </a>
      )}
      <div className="cm-structured__row">
        {post.demoUrl && (
          <a href={post.demoUrl} target="_blank" rel="noopener noreferrer nofollow ugc" className="cm-demobtn">
            <Globe size={14} aria-hidden="true" /> Live Demo
          </a>
        )}
        {post.techStack?.length > 0 && (
          <ul className="cm-stack" aria-label="Tech stack">
            {post.techStack.map((t) => <li key={t}>{t}</li>)}
          </ul>
        )}
      </div>
    </div>
  )
}

function TeamMeta({ post, mine }) {
  const { user } = useSession()
  const navigate = useContext(Navigate)
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const hasRoles = post.roles?.length > 0
  if (!hasRoles && !post.timeline && !post.eventSlug && mine) return null

  const requestJoin = async () => {
    if (!user) return navigate('/login')
    setBusy(true)
    try {
      await api(`/posts/${post.id}/apply-team`, { method: 'POST', body: {} })
      setSent(true)
      toast.success(`Builder card sent to @${post.author.handle}`)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="cm-structured cm-structured--team" onClick={(e) => e.stopPropagation()}>
      <div className="cm-structured__row">
        {hasRoles && post.roles.map((r) => <span key={r} className="cm-rolepill">{r}</span>)}
        {post.timeline && <span className="cm-meta cm-timelinepill"><Clock size={12} aria-hidden="true" /> {post.timeline}</span>}
        {post.eventSlug && <Link to={`/hub/${post.eventSlug}`} className="cm-eventpill">#{post.eventSlug}</Link>}
        {!mine && (
          <span className="cm-teamacts">
            <motion.button whileTap={{ scale: 0.97 }} type="button" className="btn btn--accent btn--sm cm-applybtn" disabled={busy || sent} onClick={requestJoin}>
              <Users size={13} aria-hidden="true" /> {sent ? 'Requested' : busy ? 'Sending…' : 'Request to Join'}
            </motion.button>
            <Link to={`/messages/${post.author.handle}`} className="cm-act" aria-label={`DM @${post.author.handle}`} title="Message">
              <MessageCircle size={15} aria-hidden="true" />
            </Link>
          </span>
        )}
      </div>
    </div>
  )
}

export default function PostCard({ post, main = false, inThread = false, isSolved = false, canSolve = false, onSolve, onRemoved }) {
  const navigate = useContext(Navigate)
  const { user } = useSession()
  const [note, setNote] = useState('')
  const busy = useRef(false)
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
    if (main || e.target.closest('a, button, pre, .cm-hovercard, .cm-embed') || window.getSelection()?.toString()) return
    if (user) api('/feed/signal', { method: 'POST', body: { postId: post.id, event: 'open' } }).catch(() => {})
    navigate(page)
  }

  const inlineText = (post.text || '').toLowerCase()
  const extraTags = (post.tags || []).filter((t) => t !== post.eventSlug && !inlineText.includes(`#${t.toLowerCase()}`))

  return (
    <article className={`cm-post ${main ? 'cm-post--main' : ''} ${isSolved ? 'is-solved' : ''}`} onClick={open}>
      <BuilderHover handle={post.author.handle} user={post.author}>
        <Link to={`/u/${post.author.handle}`} tabIndex={-1} aria-hidden="true"><Avatar user={post.author} /></Link>
      </BuilderHover>
      <div className="cm-post__body">
        {isSolved && (
          <p className="cm-solvedbanner"><CheckCircle2 size={14} aria-hidden="true" /> Accepted answer · <b>+25 pts</b> awarded</p>
        )}
        <header className="cm-post__head">
          <BuilderHover handle={post.author.handle} user={post.author}>
            <Link to={`/u/${post.author.handle}`} className="cm-post__name">{post.author.name}</Link>
          </BuilderHover>
          {post.author.badge && <Medal badge={post.author.badge} small />}
          <BuilderHover handle={post.author.handle} user={post.author}>
            <Link to={`/u/${post.author.handle}`} className="cm-meta">@{post.author.handle}</Link>
          </BuilderHover>
          {(post.author.handle === 'stackfolk' || post.author.badge?.id === 'official') && (
            <BadgeCheck size={14} className="cm-official-icon" aria-label="Official Stackfolk account" />
          )}
          {post.collaborators?.length > 0 && (
            <span className="cm-collabmeta" onClick={(e) => e.stopPropagation()}>
              with{' '}
              {post.collaborators.map((c, idx) => (
                <span key={c.handle}>
                  {idx > 0 && ', '}
                  <BuilderHover handle={c.handle} user={c}>
                    <Link to={`/u/${c.handle}`} className={c.handle === 'stackfolk' ? 'cm-mention cm-mention--official' : undefined}>
                      @{c.handle}{c.handle === 'stackfolk' && <BadgeCheck size={12} className="cm-official-icon" aria-hidden="true" />}
                    </Link>
                  </BuilderHover>
                </span>
              ))}
            </span>
          )}
          <Link to={page} className="cm-meta" title={exact(post.createdAt)}><time dateTime={post.createdAt}>{main ? exact(post.createdAt) : ago(post.createdAt)}</time></Link>
          {post.kind && <span className={`cm-kind cm-kind--${post.kind}`}>{KINDS[post.kind]}</span>}
          {post.kind === 'question' && post.bounty > 0 && <span className="cm-rolepill"><Award size={12} aria-hidden="true" /> {post.bounty} XP</span>}
          {post.kind === 'question' && post.pairOffer && <span className="cm-rolepill">Pair 15m</span>}
          {post.kind === 'question' && post.solvedReplyId && <span className="cm-solvedchip"><CheckCircle2 size={12} aria-hidden="true" /> Solved</span>}
          {post.project && (
            <Link to={`/log/${post.author.handle}/${post.project}`} className="cm-eventpill" onClick={(e) => e.stopPropagation()}>
              <FolderGit2 size={12} aria-hidden="true" /> {post.projectName || post.project}
            </Link>
          )}
          {post.eventSlug && post.kind !== 'team' && <Link to={`/hub/${post.eventSlug}`} className="cm-eventpill">#{post.eventSlug}</Link>}
        </header>
        {post.replyTo && !main && !inThread && <Link to={`/post/${post.replyTo}`} className="cm-meta cm-post__reply">in reply to a post</Link>}
        <PostText text={post.text} preview={post.preview} skipPreview={Boolean(post.image || (post.kind === 'shipped' && (post.proof || post.repo || post.repoUrl)))} />
        {post.kind === 'shipped' && <ShippedMeta post={post} />}
        {post.kind === 'team' && <TeamMeta post={post} mine={post.mine} />}
        {post.image && <img className="cm-photo" src={post.image} alt={post.imageAlt || `Photo by ${post.author.name}`} loading="lazy" />}
        {(extraTags.length > 0 || post.tagged?.length > 0) && (
          <div className="cm-post__meta-rows" onClick={(e) => e.stopPropagation()}>
            {extraTags.length > 0 && (
              <div className="cm-post__tags">
                {extraTags.map((t) => (
                  <Link
                    key={t}
                    to={`/tag/${encodeURIComponent(t)}`}
                    className="cm-posttag"
                    onClick={() => { if (user) api('/feed/signal', { method: 'POST', body: { postId: post.id, event: 'tag_click' } }).catch(() => {}) }}
                  >#{t}</Link>
                ))}
              </div>
            )}
            {post.tagged?.length > 0 && (
              <p className="cm-post__tagged">
                <Tag size={12} aria-hidden="true" />
                <span>Tagged </span>
                {post.tagged.map((p, idx) => (
                  <span key={p.handle}>
                    {idx > 0 && ', '}
                    <BuilderHover handle={p.handle} user={p}>
                      <Link to={`/u/${p.handle}`} className={p.handle === 'stackfolk' ? 'cm-mention cm-mention--official' : undefined}>
                        @{p.handle}{p.handle === 'stackfolk' && <BadgeCheck size={11} className="cm-official-icon" aria-hidden="true" />}
                      </Link>
                    </BuilderHover>
                  </span>
                ))}
              </p>
            )}
          </div>
        )}
        <footer className="cm-post__acts">
          <Link to={page} className="cm-act" aria-label={`${post.replies} replies`}><MessageSquare size={17} aria-hidden="true" />{post.replies || ''}</Link>
          <button type="button" className={`cm-act cm-act--like ${post.liked ? 'is-on' : ''}`} onClick={like} aria-pressed={post.liked} aria-label={`Like, ${post.likes} so far`}>
            <Heart size={17} aria-hidden="true" fill={post.liked ? 'currentColor' : 'none'} />
            {post.likes > 0 && <RollingNumber value={post.likes} />}
          </button>
          {canSolve && (
            <button type="button" className={`cm-act cm-solvebtn ${isSolved ? 'is-on' : ''}`} onClick={onSolve}>
              <CheckCircle2 size={15} aria-hidden="true" /> {isSolved ? 'Solved' : 'Mark as Solved'}
            </button>
          )}
          <Menu post={post} onRemoved={onRemoved} say={setNote} />
          <span className="cm-post__note" role="status">{note}</span>
        </footer>
      </div>
    </article>
  )
}
