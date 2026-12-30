/* eslint-disable react/prop-types */
import { useContext, useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Bell, AtSign, CalendarDays, Heart, Link2, MapPin, MessageCircle, MessageSquare, RefreshCw, Search, Trophy, UserPlus } from 'lucide-react'
import { setSession, useSession } from '../hooks/useSession'
import { api } from '../lib/api'
import { ROLES } from '../lib/badges'
import { countryName } from '../lib/places'
import EmptyState from './EmptyState'
import Avatar from './Avatar'
import { FollowButton } from './Builders'
import { Badges, Entries, Medal, Missing } from './Career'
import Composer from './Composer'
import { ForYou } from './Interests'
import Link, { Navigate } from './Link'
import PostCard, { ago, KINDS } from './PostCard'
import PostList from './PostList'
import { ProjectView } from './Project'
import Streak, { StreakCard, useActivity } from './Streak'
import { changed, getPosts, keep, lists, useStore } from './store'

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

function Welcome({ user }) {
  return (
    <section className="feed-welcome">
      <img src="/home/crew.webp" alt="" width="1440" height="554" />
      <div>
        <h2>{user ? <>What are you <em>building?</em></> : <>Welcome to <em>Stackfolk.</em></>}</h2>
        <p>Be the first to share a project, ask a question, or find a teammate. Your post will start the conversation here.</p>
        {user ? <button className="btn btn--dark" onClick={() => document.querySelector('.cm-composer textarea')?.focus()}>Start a post <ArrowRight size={17} /></button>
          : <Link className="btn btn--dark" to="/join">Join for free <ArrowRight size={17} /></Link>}
      </div>
    </section>
  )
}

export function Feed({ filter, setFilter, wantsFocus }) {
  const { user } = useSession()
  const [activity, reload] = useActivity(user?.handle)
  useStore()
  const populated = lists.get(filter)?.ids.length
  const tabs = [['', 'For you'], ...(user ? [['following=1', 'Following']] : []), ...Object.entries(KINDS).map(([id, label]) => [`kind=${id}`, label])]
  return (
    <>
      <div className="feed-title">
        <h1>Community <em>feed</em></h1>
        <button className="cm-act" aria-label="Refresh feed" title="Refresh feed" onClick={e => {
          if (!matchMedia('(prefers-reduced-motion: reduce)').matches) e.currentTarget.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], 480)
          lists.delete(filter)
          changed()
        }}><RefreshCw size={18} /></button>
      </div>
      <div className="cm-tabs cm-tabs--feed" role="group" aria-label="Show">
        {tabs.map(([id, label]) => <button key={id} type="button" aria-pressed={filter === id} onClick={e => { setFilter(id); e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }}>{label}</button>)}
      </div>
      {(user || !!populated) && <Composer wantsFocus={wantsFocus} onPosted={reload} />}
      {user && user.role === '' && <p className="cm-note cm-note--act"><span>Tell people what you study or work on.</span><Link to="/me/profile" className="btn btn--light btn--sm">Complete your profile</Link></p>}
      {user && <StreakCard data={activity} />}
      <PostList
        key={filter}
        query={filter}
        live
        empty={!filter ? <Welcome user={user} /> : filter === 'following=1' ? 'Posts by the people you follow show up here.' :
          <div className="cm-empty">No posts in this category yet. <button className="cm-textbtn" onClick={() => setFilter('')}>See all posts</button></div>}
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
      ) : <div className="explore-art"><h2>Find your <em>people.</em></h2><img src="/home/builders.webp" alt="" /></div>)}
      {!found && <div className="explore-links">
        <Link to="/builders">Builders near you <ArrowRight size={18} /></Link>
        <Link to="/communities">Find a community <ArrowRight size={18} /></Link>
        <Link to="/events">Browse hackathons <ArrowRight size={18} /></Link>
      </div>}
      {found?.people.length > 0 && (
        <section className="cm-found">
          <h2>People</h2>
          <ul>{found.people.map((p) => <li key={p.handle}><Link to={`/u/${p.handle}`} className="cm-person"><Avatar user={p} size={40} /><span><b>{p.name}</b><span className="cm-meta">@{p.handle}</span></span></Link></li>)}</ul>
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
  const replies = getPosts(ids?.replies || [])
  return (
    <>
      <Head title="Post" back="/feed" />
      {error && <p className="cm-empty" role="alert">{error}</p>}
      {!error && post && (
        <>
          {parent && <div className="cm-parent"><PostCard post={parent} /></div>}
          <PostCard post={post} main onRemoved={() => navigate(post.replyTo ? `/post/${post.replyTo}` : '/feed')} />
          <Composer key={id} replyTo={id} onPosted={(p) => setIds((v) => v && { ...v, replies: [...v.replies.filter((x) => x !== p.id), p.id] })} />
          {replies.map((p) => <PostCard key={p.id} post={p} inThread />)}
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
      <Head title={member?.name || `@${handle}`} back="/feed" />
      {error && <p className="cm-empty" role="alert">{error}</p>}
      {member && (
        <>
          <section className="cm-profile cm-profile--person">
            <div className="cm-cover" style={member.cover ? { backgroundImage: `url(${member.cover})` } : undefined} />
            <div className="cm-profile__top">
              <Avatar user={member} size={112} />
              {member.mine
                ? <Link to="/me/profile" className="btn btn--light btn--sm">Edit profile</Link>
                : member.blocked ? <button type="button" className="btn btn--light btn--sm" onClick={unblock}>Unblock</button> : (
                  <span className="cm-builder__acts">
                    <Link to={`/messages/${handle}`} className="btn btn--light btn--sm"><MessageCircle size={16} aria-hidden="true" /> Message</Link>
                    <FollowButton person={member} onChange={(now) => setMember((m) => ({ ...m, ...now }))} onError={setError} />
                  </span>
                )}
            </div>
            <h2>{member.name}{member.badge && <Medal badge={member.badge} small />}</h2>
            {member.headline && <p className="cm-profile__headline">{member.headline}</p>}
            <p className="cm-meta">@{member.handle}{member.role && ` · ${ROLES[member.role]}`}{member.followsYou && ' · Follows you'}</p>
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
      {list?.length === 0 && <EmptyState icon={Bell} title="All caught up" to="/feed" action="Explore the feed">Replies, mentions, likes and new followers will appear here.</EmptyState>}
      {list?.map((n) => {
        const [Icon, words] = NEWS[n.kind]
        return (
          <Link key={n.id} to={n.postId ? `/post/${n.postId}` : `/u/${n.actor.handle}`} className={`cm-news ${n.read ? '' : 'is-new'}`}>
            <Icon size={18} aria-hidden="true" />
            <Avatar user={n.actor} size={34} />
            <span><b>{n.actor.name}</b> {words} <span className="cm-meta">{ago(n.createdAt)}</span>{n.text.trim() && <span className="cm-news__text">{n.text.replace(/```\w*/g, ' ')}</span>}</span>
          </Link>
        )
      })}
    </>
  )
}
