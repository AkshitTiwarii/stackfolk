/* eslint-disable react/prop-types */
import { useContext, useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { toast } from 'sonner'
import { ArrowLeft, AtSign, Bug, CalendarDays, Heart, ImagePlus, Link2, MapPin, MessageCircle, MessageSquare, Search, Tag as TagIcon, Trophy, UserPlus, Users, X } from 'lucide-react'
import { setSession, useSession } from '../hooks/useSession'
import { api } from '../lib/api'
import { ROLES } from '../lib/badges'
import { countryName } from '../lib/places'
import Avatar from './Avatar'
import { FollowButton } from './Builders'
import { Badges, Entries, Medal, Missing } from './Career'
import Composer from './Composer'
import { ForYou } from './Interests'
import Link, { Navigate } from './Link'
import PostCard, { ago, KINDS } from './PostCard'
import PostList from './PostList'
import ShareButton from './ShareButton'
import { ProjectView } from './Project'
import Streak, { useActivity } from './Streak'
import { getPosts, keep, patchPost, useStore } from './store'
import Tick, { OfficialPill } from './Tick'

export function Head({ title, back, children }) {
  return (
    <div className="cm-head">
      {back && <Link to={back} className="cm-act" aria-label="Back"><ArrowLeft size={19} aria-hidden="true" /></Link>}
      <h1>{title}</h1>
      {children}
    </div>
  )
}

/* ── /feed ── */

const STARTERS = [
  {
    icon: ImagePlus,
    label: 'Share a WIP screenshot',
    kind: 'shipped',
    text: 'Work in progress on my latest build — feedback welcome:\n',
  },
  {
    icon: Bug,
    label: 'Post a bug you’re stuck on',
    kind: 'question',
    text: 'Running into this issue and could use a second pair of eyes:\n```\n// paste error or snippet here\n```\n',
  },
  {
    icon: Users,
    label: 'Find a teammate for AppStorm',
    kind: 'team',
    text: 'Building for #appstorm (Jan 1–7) and looking for teammates to ship with!\n',
    roles: ['Flutter', 'Design'],
    eventSlug: 'appstorm',
  },
]

function EmptyFeedStarters({ onPick, filter }) {
  const { user } = useSession()
  if (filter === 'following=1') return <p>Posts by the people you follow show up here.</p>
  return (
    <div className="cm-starters">
      <p>Nothing here yet.</p>
      <div className="cm-starters__list">
        {STARTERS.map(({ icon: Icon, label, ...draft }) => (
          <motion.button
            key={label}
            whileTap={{ scale: 0.97 }}
            type="button"
            className="cm-starterchip"
            onClick={() => user ? onPick({ ...draft, id: Date.now() }) : window.scrollTo({ top: 0, behavior: 'smooth' })}
          >
            <Icon size={14} aria-hidden="true" />
            <span>{label}</span>
          </motion.button>
        ))}
      </div>
    </div>
  )
}

export function Feed({ filter, setFilter, wantsFocus, draftSignal, onDraft, onPosted }) {
  const { user } = useSession()
  const dismissKey = user ? `stackfolk-dismiss-profile:${user.handle}` : ''
  const [dismissed, setDismissed] = useState(() => {
    try { return Boolean(dismissKey && localStorage.getItem(dismissKey)) } catch { return false }
  })
  const dismissProfile = () => {
    setDismissed(true)
    try { if (dismissKey) localStorage.setItem(dismissKey, '1') } catch { /* ignore */ }
  }
  const tabs = [['', 'For you'], ...(user ? [['following=1', 'Following']] : []), ...Object.entries(KINDS).map(([id, label]) => [`kind=${id}`, label])]
  return (
    <>
      <h1 className="sr-only">Feed</h1>
      <div className="cm-tabs cm-tabs--feed" role="group" aria-label="Show">
        {tabs.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>
            {label}
            {filter === id && (
              <motion.span
                layoutId="cm-feed-tab"
                className="cm-tabs__line"
                transition={{ type: 'spring', visualDuration: 0.2, bounce: 0.15 }}
                aria-hidden="true"
              />
            )}
          </button>
        ))}
      </div>
      <Composer wantsFocus={wantsFocus} draftSignal={draftSignal} onPosted={onPosted} />
      {user && user.role === '' && !dismissed && (
        <div className="cm-note cm-note--act cm-profilebar">
          <span>Tell people what you study or work on.</span>
          <span className="cm-profilebar__acts">
            <motion.span whileTap={{ scale: 0.97 }} style={{ display: 'inline-flex' }}>
              <Link to="/me/profile" className="btn btn--light btn--sm">Complete profile</Link>
            </motion.span>
            <button type="button" className="cm-act cm-profilebar__x" onClick={dismissProfile} aria-label="Dismiss reminder" title="Dismiss">
              <X size={15} aria-hidden="true" />
            </button>
          </span>
        </div>
      )}
      <PostList
        key={filter}
        query={filter}
        live
        empty={<EmptyFeedStarters filter={filter} onPick={onDraft} />}
      />
    </>
  )
}

export function Tag({ tag }) {
  return (
    <>
      <Head title={`#${tag}`} back="/feed" />
      <PostList key={tag} query={`tag=${encodeURIComponent(tag)}`} empty="Nobody has used this tag yet." />
    </>
  )
}

/* ── /explore ── */

export function SearchBox({ value, onChange, onSubmit, autoFocus }) {
  return (
    <form className="cm-search" role="search" onSubmit={(e) => { e.preventDefault(); onSubmit?.() }}>
      <Search size={18} aria-hidden="true" />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder="Search people and posts" aria-label="Search people and posts" maxLength={60} autoFocus={autoFocus} />
    </form>
  )
}

export function Explore({ search, setSearch, trending }) {
  useStore()
  const [found, setFound] = useState(null) // { people, ids }
  const [error, setError] = useState('')
  const q = search.trim()

  useEffect(() => {
    setError('')
    if (q.length < 2) return setFound(null)
    let on = true
    const timer = setTimeout(() => {
      api(`/search?q=${encodeURIComponent(q)}`).then(
        (res) => on && setFound({ people: res.people, ids: keep(res.posts) }),
        (err) => on && setError(err.message),
      )
    }, 300)
    return () => {
      on = false
      clearTimeout(timer)
    }
  }, [q])

  const posts = getPosts(found?.ids || [])
  return (
    <>
      <div className="cm-head cm-head--search"><h1 className="sr-only">Explore</h1><SearchBox value={search} onChange={setSearch} autoFocus /></div>
      {error && <p className="cm-error" role="alert">{error}</p>}
      {!found && <div className="cm-narrow"><ForYou /></div>}
      {!found && (trending.length ? (
        <section className="cm-found">
          <h2>Tags this week</h2>
          <ul className="cm-tags">{trending.map((t) => <li key={t.tag}><Link to={`/tag/${encodeURIComponent(t.tag)}`}>#{t.tag}<span>{t.posts} {t.posts === 1 ? 'post' : 'posts'}</span></Link></li>)}</ul>
        </section>
      ) : <p className="cm-empty">Search for a person, a tool or a topic.</p>)}
      {!found && <p className="cm-empty"><Link to="/builders" className="cm-textbtn">See builders near you</Link></p>}
      {found?.people.length > 0 && (
        <section className="cm-found">
          <h2>People</h2>
          <ul>{found.people.map((p) => <li key={p.handle}><Link to={`/u/${p.handle}`} className="cm-person"><Avatar user={p} size={40} /><span><b>{p.name}<Tick user={p} size={15} /></b><span className="cm-meta">@{p.handle}</span></span></Link></li>)}</ul>
        </section>
      )}
      {posts.map((p) => <PostCard key={p.id} post={p} />)}
      {found && !found.people.length && !posts.length && <p className="cm-empty">Nothing found for “{q}”.</p>}
    </>
  )
}

/* ── /post/<id> ── */

export function Thread({ id }) {
  useStore()
  const navigate = useContext(Navigate)
  const [ids, setIds] = useState(null) // { parent, replies }
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let on = true
    api(`/posts/${id}`).then(
      ({ post, parent, replies }) => {
        if (!on) return
        keep([post])
        setIds({ parent: parent ? keep([parent]) : [], replies: keep(replies) })
      },
      (err) => on && setError(err.message),
    )
    return () => { on = false }
  }, [id])

  const [post] = getPosts([id])
  const [parent] = getPosts(ids?.parent || [])
  const rawReplies = getPosts(ids?.replies || [])
  // Keep accepted answer pinned at the very top
  const replies = post?.solvedReplyId
    ? [...rawReplies].sort((a, b) => (a.id === post.solvedReplyId ? -1 : b.id === post.solvedReplyId ? 1 : 0))
    : rawReplies

  const canSolve = Boolean(post && post.kind === 'question' && post.mine)
  const solve = async (replyId) => {
    try {
      const nextId = post.solvedReplyId === replyId ? '' : replyId
      const res = await api(`/posts/${post.id}/solve`, { method: 'POST', body: { replyId: nextId } })
      patchPost(post.id, { solvedReplyId: res.solvedReplyId })
      const msg = res.solvedReplyId
        ? (res.awarded ? `Marked as solved · +${res.awarded} pts awarded` : 'Marked as solved and pinned')
        : 'Unmarked accepted answer'
      toast.success(msg)
      setNotice('')
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <>
      <Head title="Post" back="/feed" />
      {error && <p className="cm-empty" role="alert">{error}</p>}
      {notice && <p className="cm-note" role="status">{notice}</p>}
      {!error && post && (
        <>
          {parent && <div className="cm-parent"><PostCard post={parent} /></div>}
          <PostCard post={post} main onRemoved={() => navigate(post.replyTo ? `/post/${post.replyTo}` : '/feed')} />
          <Composer key={id} replyTo={id} onPosted={(p) => setIds((v) => v && { ...v, replies: [...v.replies.filter((x) => x !== p.id), p.id] })} />
          {replies.map((p) => (
            <PostCard
              key={p.id}
              post={p}
              inThread
              isSolved={post.solvedReplyId === p.id}
              canSolve={canSolve}
              onSolve={() => solve(p.id)}
            />
          ))}
          {ids && !replies.length && <p className="cm-empty">No replies yet.</p>}
        </>
      )}
    </>
  )
}

/* ── /u/<handle> ── */

export function Profile({ handle }) {
  const { user } = useSession()
  const [member, setMember] = useState(null)
  const [activity] = useActivity(handle)
  const [error, setError] = useState('')
  const me = user?.handle

  useEffect(() => {
    let on = true
    setError('')
    api(`/members/${handle}`).then((res) => on && setMember(res.member), (err) => on && setError(err.message))
    return () => { on = false }
  }, [handle, me])

  const unblock = async () => {
    try {
      const res = await api(`/members/${handle}/block`, { method: 'DELETE' })
      setMember((m) => ({ ...m, ...res }))
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <>
      <Head title={member ? <span className="cm-head__verified">{member.name}<Tick user={member} size={16} /></span> : `@${handle}`} back="/feed" />
      {error && <p className="cm-empty" role="alert">{error}</p>}
      {member && (
        <>
          <section className="cm-profile cm-profile--person">
            <div className="cm-cover" style={member.cover ? { backgroundImage: `url(${member.cover})` } : undefined} />
            <div className="cm-profile__top">
              <Avatar user={member} size={112} />
              {member.mine
                ? <span className="cm-builder__acts"><ShareButton path={`/u/${member.handle}`} title={member.name} text={`Connect with me on Stackfolk${member.headline ? `: ${member.headline}` : ''}`} /><Link to="/me/profile" className="btn btn--light btn--sm">Edit profile</Link></span>
                : member.blocked ? <button type="button" className="btn btn--light btn--sm" onClick={unblock}>Unblock</button> : (
                  <span className="cm-builder__acts">
                    <ShareButton path={`/u/${member.handle}`} title={member.name} text={`Meet ${member.name} on Stackfolk${member.headline ? `: ${member.headline}` : ''}`} />
                    <Link to={`/messages/${handle}`} className="btn btn--light btn--sm"><MessageCircle size={16} aria-hidden="true" /> Message</Link>
                    <FollowButton person={member} onChange={(now) => setMember((m) => ({ ...m, ...now }))} onError={setError} />
                  </span>
                )}
            </div>
            <h2>{member.name}<Tick user={member} size={22} />{member.badge && <Medal badge={member.badge} small />}</h2>
            <OfficialPill user={member} />
            {member.headline && <p className="cm-profile__headline">{member.headline}</p>}
            <p className="cm-meta">@{member.handle}{ROLES[member.role] && ` · ${ROLES[member.role]}`}{member.followsYou && ' · Follows you'}</p>
            <p className="cm-profile__facts">
              {member.link && <a href={member.link} target="_blank" rel="noopener noreferrer nofollow ugc"><Link2 size={15} aria-hidden="true" />{member.link.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}</a>}
              {member.country && <span><MapPin size={15} aria-hidden="true" />{[member.city, countryName(member.country)].filter(Boolean).join(', ')}</span>}
              <span><CalendarDays size={15} aria-hidden="true" />Joined {new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(new Date(member.joined))}</span>
            </p>
            <p className="cm-profile__facts"><Link to={`/u/${handle}/followers`}><span><b>{member.followers}</b> {member.followers === 1 ? 'follower' : 'followers'}</span></Link><Link to={`/u/${handle}/following`}><span><b>{member.following}</b> following</span></Link>{member.earned > 0 && <Link to="/rank"><Trophy size={15} aria-hidden="true" />{member.level}</Link>}</p>
          </section>
          {member.mine && <Missing member={member} />}
          {member.bio && <section className="cm-found"><h2>About</h2><p className="cm-profile__bio">{member.bio}</p></section>}
          <Entries kind="experience" list={member.experience} />
          <Entries kind="education" list={member.education} />
          {member.stack.length > 0 && <section className="cm-found"><h2>Skills</h2><ul className="cm-stack">{member.stack.map((s) => <li key={s}>{s}</li>)}</ul></section>}
          <Badges member={member} onChange={(now) => setMember((m) => ({ ...m, ...now }))} onError={setError} />
          {activity?.total > 0 && <section className="cm-streak cm-streak--profile" aria-label="Streak"><Streak data={activity} /></section>}
          {member.attended?.length > 0 && (
            <section className="cm-found" aria-label="Events attended">
              <h2>Events attended ({member.attended.length})</h2>
              <ul>{member.attended.map((e, i) => <li key={i}>{e.page ? <Link to={e.page} className="cm-around__event">{e.event}</Link> : <b className="cm-around__event">{e.event}</b>}<span className="cm-muted">{[e.date, e.city, e.country && countryName(e.country)].filter(Boolean).join(', ')}</span>{e.project && <ProjectView project={e.project} />}</li>)}</ul>
            </section>
          )}
          <h2 className="cm-found cm-found--head">Posts</h2>
          <PostList key={handle} query={`by=${handle}`} empty={member.mine ? 'You have not posted yet.' : 'No posts yet.'} />
        </>
      )}
    </>
  )
}

/* ── /notifications ── */

const NEWS = {
  like: [Heart, 'liked your post'],
  reply: [MessageSquare, 'replied to you'],
  mention: [AtSign, 'mentioned you'],
  collab: [Users, 'added you as a collaborator'],
  tag: [TagIcon, 'tagged you in a post'],
  follow: [UserPlus, 'followed you'],
}

export function Notifications() {
  const [list, setList] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api('/me/notifications').then(
      (res) => {
        setList(res.notifications)
        setSession({ unread: 0 })
      },
      (err) => setError(err.message),
    )
  }, [])

  return (
    <>
      <Head title="Notifications" />
      {error && <p className="cm-error" role="alert">{error}</p>}
      {list?.length === 0 && <p className="cm-empty">Likes, replies, mentions and new followers show up here.</p>}
      {list?.map((n) => {
        const [Icon, words] = NEWS[n.kind]
        return (
          <Link key={n.id} to={n.postId ? `/post/${n.postId}` : `/u/${n.actor.handle}`} className={`cm-news ${n.read ? '' : 'is-new'}`}>
            <Icon size={18} aria-hidden="true" />
            <Avatar user={n.actor} size={34} />
            <span><b>{n.actor.name}<Tick user={n.actor} size={15} /></b> {words} <span className="cm-meta">{ago(n.createdAt)}</span>{n.text.trim() && <span className="cm-news__text">{n.text.replace(/```\w*/g, ' ')}</span>}</span>
          </Link>
        )
      })}
    </>
  )
}
