/* eslint-disable react/prop-types */
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, Bell, Bookmark, BriefcaseBusiness, CalendarDays, Compass, Flame, Gift, House, LayoutDashboard, LogOut, Menu, MessageCircle, Moon, PenLine, Sun, Users, UsersRound, X } from 'lucide-react'
import { eventPage, eventStatus } from '../data/events'
import { pageUrl } from '../data/seo'
import { useEvents } from '../hooks/useEvents'
import { refreshSession, setSession, useSession } from '../hooks/useSession'
import { api } from '../lib/api'
import { setHead } from '../lib/seo'
import QuickSearch from '../components/QuickSearch'
import Saved from './Saved'
import Avatar from './Avatar'
import Builders, { FollowList } from './Builders'
import { ChatDrafts } from './ChatParts'
import Calls from './Calls'
import Dashboard from './Dashboard'
import Host, { HostEventForm } from './Host'
import { Communities, CommunityForm, CommunityPage } from './Hub'
import Link, { Navigate } from './Link'
import { Conversation, Inbox } from './Messages'
import { ForYou } from './Interests'
import Nearby from './Nearby'
import { Explore, Feed, Head, Notifications, Profile, Tag, Thread } from './Pages'
import { Claim, Ranking, Shop } from './Rewards'
import SignIn from './SignIn'
import { forgetAll } from './store'
import './Community.css'
import './Network.css'

const TITLES = { feed: 'Feed', saved: 'Saved posts', explore: 'Explore', nearby: 'Events by city', builders: 'Builders near you', messages: 'Messages', communities: 'Communities', c: 'Community', host: 'Your event', shop: 'Shop', rank: 'Ranking', claim: 'Check in', post: 'Post', notifications: 'Notifications', me: 'Dashboard', login: 'Sign in', join: 'Create your account' }

function Around({ data }) {
  const events = useEvents().filter((ev) => eventStatus(ev) !== 'past').slice(0, 3)
  return (
    <aside className="cm-around" data-lenis-prevent aria-label="Around Stackfolk">
      <section className="cm-panel nearby-card">
        <h2>Find your <em>people.</em></h2>
        <Link to="/builders">Builders near you <ArrowRight size={16} /></Link>
        <img src="/home/builders.webp" alt="" />
      </section>
      {data.online > 0 && <p className="cm-online"><i aria-hidden="true" />{data.online} {data.online === 1 ? 'builder' : 'builders'} online now</p>}
      {data.tags.length > 0 && (
        <section className="cm-panel">
          <h2>This week</h2>
          <ul className="cm-tags">{data.tags.map((t) => <li key={t.tag}><Link to={`/tag/${encodeURIComponent(t.tag)}`}>#{t.tag}<span>{t.posts}</span></Link></li>)}</ul>
        </section>
      )}
      {events.length > 0 && (
        <section className="cm-panel">
          <h2>Upcoming events</h2>
          <ul>{events.map((ev) => {
            const page = eventPage(ev)
            const date = ev.startsAt && new Date(ev.startsAt)
            return (
              <li key={ev.slug || ev.title}>
                <Link to={page || '/events'} className="agenda-item">
                  {date && !isNaN(date) && <span className="agenda-date">
                    {date.toLocaleDateString('en-US', { month: 'short' })}
                    <b>{date.getDate()}</b>
                  </span>}
                  <span><b>{ev.title}</b><small>{ev.kind} · {ev.online ? 'Online' : ev.city || ev.place}</small></span>
                </Link>
              </li>
            )
          })}</ul>
          <Link to="/events" className="agenda-all">All events <ArrowRight size={16} /></Link>
        </section>
      )}
      <ForYou fallback={data.people.length > 0 && (
        <section className="cm-panel">
          <h2>New builders</h2>
          <ul>{data.people.map((p) => (
            <li key={p.handle}><Link to={`/u/${p.handle}`} className="cm-person"><Avatar user={p} size={34} /><span><b>{p.name}</b><span className="cm-meta">@{p.handle}</span></span></Link></li>
          ))}</ul>
        </section>
      )} />
      <div className="cm-footlinks">
        <Link to="/partners">Partners</Link><Link to="/services">Services</Link><Link to="/locations">Locations</Link>
      </div>
    </aside>
  )
}

/** The feed, profiles and the member's own dashboard. Loaded only when someone opens one of these pages. */
export default function Community({ route, theme, onToggleTheme, onNavigate }) {
  const { user, unread, messages } = useSession()
  const drafts = useMemo(() => user?.handle ? new Map() : null, [user?.handle])
  const [filter, setFilter] = useState('')
  const [search, setSearch] = useState('')
  const [around, setAround] = useState({ tags: [], people: [] })
  const wantsFocus = useRef(false)
  const menu = useRef(null)
  useEffect(() => { menu.current?.close() }, [route])
  const [, page, rest = '', sub = ''] = route.split('/')
  const arg = decodeURIComponent(rest)
  const hub = page === 'c' && !['edit', 'event'].includes(sub)
  const signing = page === 'login' || page === 'join'
  const personal = page === 'me' || page === 'notifications' || page === 'messages' || page === 'host' || (sub !== '' && !hub) || route === '/communities/new'

  useEffect(() => {
    const load = () => !document.hidden && api('/around').then(setAround, () => {}) // the page works without it
    load()
    const timer = setInterval(load, 60_000)
    return () => clearInterval(timer)
  }, [])

  // Where to go after signing in
  const returnTo = useRef('/feed')
  useEffect(() => {
    if (!signing) returnTo.current = route
  }, [route, signing])

  useEffect(() => {
    const name = page === 'u' ? `@${arg}` : page === 'tag' ? `#${arg}` : TITLES[page]
    setHead({
      title: `${name} | Stackfolk`,
      description: 'What Stackfolk builders are shipping, asking and looking for.',
      url: pageUrl(route),
      jsonLd: '{}',
    })
  }, [route, page, arg])

  useEffect(() => {
    if (signing && user) onNavigate(returnTo.current)
    if (personal && user === null) onNavigate('/login')
  }, [signing, personal, user, onNavigate])

  useEffect(() => {
    if (!user?.handle) return
    const timer = setInterval(() => !document.hidden && refreshSession(), 60_000)
    return () => clearInterval(timer)
  }, [user?.handle])

  const signOut = async () => {
    try {
      await api('/signout', { method: 'POST' })
    } catch {
      return // still signed in
    }
    forgetAll()
    setSession({ user: null, unread: 0 })
    onNavigate('/feed')
  }

  const write = () => {
    if (!user) return onNavigate('/join')
    const box = page === 'feed' && document.querySelector('.cm-composer textarea')
    if (box) { window.scrollTo({ top: 0 }); return box.focus({ preventScroll: true }) }
    wantsFocus.current = true
    onNavigate('/feed')
  }

  const nav = [
    ['/feed', 'Feed', House],
    ['/explore', 'Explore', Compass],
    ['/builders', 'Builders', Users, true],
    ['/communities', 'Communities', UsersRound],
    ['/nearby', 'Events', CalendarDays, !!user],
    ['/jobs', 'Jobs', BriefcaseBusiness, true],
    ['/saved', 'Saved', Bookmark, !!user],
    ...(user
      ? [['/notifications', 'Notifications', Bell, true], ['/messages', 'Messages', MessageCircle], ['/me/rewards', 'Rewards', Gift, true], ['/me/streak', 'Streak', Flame, true], ['/me', 'Dashboard', LayoutDashboard]]
      : [['/shop', 'Shop', Gift, true]]),
  ]
  const here = page === 'me' && !['streak', 'rewards'].includes(arg) ? '/me' : page === 'messages' ? '/messages' : page === 'c' || page === 'communities' ? '/communities' : route
  // A second click on Home loads it again
  const again = (to) => () => {
    if (to === '/feed') {
      setFilter('')
      if (route === '/feed') forgetAll()
    }
  }

  return (
    <Navigate.Provider value={onNavigate}>
      <Calls user={user}>
      <ChatDrafts.Provider value={drafts}>
      <div className={hub ? 'cm-shell is-hub' : 'cm-shell'}>
        <header className="network-bar">
          <div>
            <Link to="/" className="cm-logo" aria-label="Stackfolk home"><img src="/logo-dark.png" alt="" width="1225" height="250" /></Link>
            {!hub && <QuickSearch />}
            <div className="network-account">
              <button type="button" className="cm-act" onClick={onToggleTheme} aria-label={theme === 'dark' ? 'Use light colours' : 'Use dark colours'}>
                {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
              </button>
              {user ? (
                <>
                  <Link to="/notifications" className="cm-act" aria-label={`Notifications, ${unread} new`}><Bell size={20} />
                    {unread > 0 && <b className="cm-badge">{unread > 99 ? '99+' : unread}</b>}
                  </Link>
                  <Link to={`/u/${user.handle}`} aria-label="Your profile"><Avatar user={user} size={38} /></Link>
                </>
              ) : user === null && (
                <>
                  <Link className="bar-login" to="/login">Log in</Link>
                  <Link className="btn btn--dark btn--sm" to="/join">Join Stackfolk <ArrowUpRight size={16} /></Link>
                </>
              )}
              <button type="button" className="cm-act open-nav" onClick={() => menu.current.showModal()} aria-label="Open navigation"><Menu size={21} /></button>
            </div>
          </div>
        </header>
        <dialog className="network-menu" ref={menu} aria-label="Navigation" data-lenis-prevent>
          <button className="cm-act" onClick={() => menu.current.close()} aria-label="Close navigation"><X /></button>
          {nav.map(([to, label, Icon]) => <Link key={to} to={to} onClick={() => menu.current.close()}><Icon size={19} />{label}</Link>)}
          <button onClick={onToggleTheme}><Sun size={19} />Use {theme === 'dark' ? 'light' : 'dark'} mode</button>
          {user ? <button onClick={signOut}><LogOut size={19} />Sign out</button> : <Link to="/login">Log in</Link>}
        </dialog>
        <div className={hub ? 'cm cm--hub' : signing ? 'cm cm--auth' : 'cm'}>
          {!signing && <aside className="cm-nav">
            <nav aria-label="Community" data-lenis-prevent>
              {nav.map(([to, label, Icon, wide]) => (
                <Link key={label} to={to} onClick={again(to)} aria-current={here === to ? 'page' : undefined} className={wide ? 'cm-wide' : undefined}>
                  <Icon size={21} aria-hidden="true" /><span>{label}</span>
                  {to === '/notifications' && unread > 0 && <b className="cm-badge">{unread > 99 ? '99+' : unread}</b>}
                  {to === '/messages' && messages > 0 && <b className="cm-badge">{messages > 99 ? '99+' : messages}</b>}
                </Link>
              ))}
            </nav>
            <button type="button" className={`btn btn--dark cm-write ${page !== 'feed' ? 'cm-write--side' : ''}`} onClick={write}>
              <PenLine size={18} aria-hidden="true" /><span>New post</span>
            </button>
            {user && <div className="cm-nav__end">
              <Link to={`/u/${user.handle}`} className="cm-person cm-whoami"><Avatar user={user} size={36} /><span><b>{user.name}</b><span className="cm-meta">@{user.handle}</span></span></Link>
              <button type="button" className="cm-act" onClick={signOut} aria-label="Sign out" title="Sign out"><LogOut size={18} /></button>
            </div>}
          </aside>}
        <main key={page} className={`cm-main cm-page-${page}`}>
          {page === 'saved' && <Saved />}
          {page === 'feed' && <Feed filter={filter} setFilter={setFilter} wantsFocus={wantsFocus} />}
          {page === 'explore' && <Explore search={search} setSearch={setSearch} trending={around.tags} />}
          {page === 'nearby' && <Nearby />}
          {page === 'builders' && <Builders online={around.online} />}
          {page === 'messages' && user && (arg ? <Conversation key={arg} handle={arg} /> : <Inbox />)}
          {route === '/communities' && <Communities />}
          {route === '/communities/new' && user && <CommunityForm />}
          {hub && <CommunityPage key={arg} slug={arg} room={sub} theme={theme} onToggleTheme={onToggleTheme} />}
          {page === 'c' && !hub && user && (
            <CommunityPage key={route} slug={arg}>
              {(c, reload) => (sub === 'edit' ? <CommunityForm community={c} onSaved={reload} /> : (
                <>
                  <Head title="Host an event" back={`/c/${arg}`} />
                  <HostEventForm community={c} onSaved={() => onNavigate(`/c/${arg}`)} />
                </>
              ))}
            </CommunityPage>
          )}
          {page === 'shop' && <Shop />}
          {page === 'rank' && <Ranking />}
          {page === 'claim' && user && <Claim key={route} slug={arg} token={sub} user={user} />}
          {page === 'host' && user && <Host key={arg} id={arg} />}
          {page === 'tag' && <Tag tag={arg} />}
          {page === 'post' && <Thread key={arg} id={arg} />}
          {page === 'u' && !sub && <Profile key={arg} handle={arg} />}
          {page === 'u' && sub && user && <FollowList key={route} handle={arg} kind={sub} />}
          {page === 'notifications' && user && <Notifications />}
          {page === 'me' && user && <Dashboard user={user} tab={arg} />}
          {signing && user === null && <SignIn key={page} join={page === 'join'} returnTo={returnTo.current} />}
        </main>

        {!hub && !signing && !["me","u","communities"].includes(page) && <Around data={around} />}
        </div>
      </div>
      </ChatDrafts.Provider>
      </Calls>
    </Navigate.Provider>
  )
}
