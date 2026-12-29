/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react'
import { Bell, Building2, CalendarDays, Flame, Gift, House, LayoutDashboard, LogIn, LogOut, MessageCircle, Moon, PenLine, Search, Sun, Users } from 'lucide-react'
import { eventPage, eventStatus } from '../data/events'
import { pageUrl } from '../data/seo'
import { useEvents } from '../hooks/useEvents'
import { refreshSession, setSession, useSession } from '../hooks/useSession'
import { api } from '../lib/api'
import { setHead } from '../lib/seo'
import Avatar from './Avatar'
import Builders, { FollowList } from './Builders'
import Calls from './Calls'
import Dashboard from './Dashboard'
import Host, { HostEventForm } from './Host'
import { Communities, CommunityForm, CommunityPage } from './Hub'
import Link, { Navigate } from './Link'
import { Conversation, Inbox } from './Messages'
import { ForYou } from './Interests'
import Nearby from './Nearby'
import { Explore, Feed, Head, Notifications, Profile, SearchBox, Tag, Thread } from './Pages'
import { Claim, Ranking, Shop } from './Rewards'
import SignIn from './SignIn'
import { forgetAll } from './store'
import './Community.css'

const TITLES = { feed: 'Community', explore: 'Explore', nearby: 'Events by city', builders: 'Builders near you', messages: 'Messages', communities: 'Communities', c: 'Community', host: 'Your event', shop: 'Shop', rank: 'Ranking', claim: 'Check in', post: 'Post', notifications: 'Notifications', me: 'Dashboard', login: 'Sign in', join: 'Create your account' }

function Around({ data, children }) {
  const events = useEvents().filter((ev) => eventStatus(ev) !== 'past').slice(0, 3)
  return (
    <aside className="cm-around" aria-label="Around Stackfolk">
      {children}
      {data.online > 0 && <p className="cm-online"><i aria-hidden="true" />{data.online} {data.online === 1 ? 'builder' : 'builders'} online now</p>}
      {data.tags.length > 0 && (
        <section className="cm-panel">
          <h2>This week</h2>
          <ul className="cm-tags">{data.tags.map((t) => <li key={t.tag}><Link to={`/tag/${encodeURIComponent(t.tag)}`}>#{t.tag}<span>{t.posts}</span></Link></li>)}</ul>
        </section>
      )}
      {events.length > 0 && (
        <section className="cm-panel">
          <h2>Coming up</h2>
          <ul>{events.map((ev) => {
            const page = eventPage(ev)
            return <li key={ev.slug || ev.title}>{page ? <Link to={page} className="cm-around__event">{ev.title}</Link> : <span className="cm-around__event">{ev.title}</span>}<span className="cm-meta">{ev.date}</span></li>
          })}</ul>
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
    </aside>
  )
}

/** The feed, profiles and the member's own dashboard. Loaded only when someone opens one of these pages. */
export default function Community({ route, theme, onToggleTheme, onNavigate }) {
  const { user, unread, messages } = useSession()
  const [filter, setFilter] = useState('')
  const [search, setSearch] = useState('')
  const [around, setAround] = useState({ tags: [], people: [] })
  const wantsFocus = useRef(false)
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
    if (!user) return onNavigate('/login')
    const box = page === 'feed' && document.querySelector('.cm-composer textarea')
    if (box) return box.focus()
    wantsFocus.current = true
    onNavigate('/feed')
  }

  // The last value: left out of the bar on phones, where it does not fit
  const nav = [
    ['/feed', 'Home', House],
    ['/explore', 'Explore', Search],
    ['/nearby', 'Events', CalendarDays],
    ['/builders', 'Builders', Users, true],
    ['/communities', 'Communities', Building2, true],
    ...(user
      ? [['/notifications', 'Notifications', Bell], ['/messages', 'Messages', MessageCircle, true], ['/me/rewards', 'Rewards', Gift, true], ['/me/streak', 'Streak', Flame, true], ['/me', 'Dashboard', LayoutDashboard]]
      : [['/shop', 'Shop', Gift, true]]),
    ...(user === null ? [['/login', 'Sign in', LogIn]] : []),
  ]
  const here = page === 'me' && !['streak', 'rewards'].includes(arg) ? '/me' : page === 'messages' ? '/messages' : page === 'c' ? '/communities' : route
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
      <div className={`cm ${hub ? 'cm--hub' : signing ? 'cm--auth' : ''}`}>
        <header className="cm-nav">
          <Link to="/" className="cm-logo" aria-label="Stackfolk home"><img src={theme === 'dark' ? '/logo-light.png' : '/logo-dark.png'} alt="" width="1225" height="250" /></Link>
          <nav aria-label="Community">
            {nav.map(([to, label, Icon, wide]) => (
              <Link key={label} to={to} onClick={again(to)} aria-current={here === to ? 'page' : undefined} className={wide ? 'cm-wide' : undefined}>
                <Icon size={24} aria-hidden="true" /><span>{label}</span>
                {to === '/notifications' && unread > 0 && <b className="cm-badge" aria-label={`${unread} new`}>{unread > 99 ? '99+' : unread}</b>}
                {to === '/messages' && messages > 0 && <b className="cm-badge" aria-label={`${messages} new`}>{messages > 99 ? '99+' : messages}</b>}
              </Link>
            ))}
          </nav>
          {!signing && <button type="button" className={`btn btn--accent cm-write ${['claim', 'shop', 'builders', 'messages', 'c'].includes(page) ? 'cm-write--side' : ''}`} onClick={write}><PenLine size={20} aria-hidden="true" /><span>Post</span></button>}
          <div className="cm-nav__end">
            {user && <Link to={`/u/${user.handle}`} className="cm-person cm-whoami"><Avatar user={user} size={40} /><span><b>{user.name}</b><span className="cm-meta">@{user.handle}</span></span></Link>}
            {user && <Link to="/messages" className="cm-act cm-inbox" aria-label={messages > 0 ? `Messages, ${messages} new` : 'Messages'}><MessageCircle size={20} aria-hidden="true" />{messages > 0 && <b className="cm-badge" aria-hidden="true">{messages > 99 ? '99+' : messages}</b>}</Link>}
            <button type="button" className="cm-act" onClick={onToggleTheme} aria-label={theme === 'dark' ? 'Use light colours' : 'Use dark colours'}>{theme === 'dark' ? <Sun size={19} aria-hidden="true" /> : <Moon size={19} aria-hidden="true" />}</button>
            {user && <button type="button" className="cm-act" onClick={signOut} aria-label="Sign out" title="Sign out"><LogOut size={19} aria-hidden="true" /></button>}
          </div>
        </header>

        <main className="cm-main">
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

        {!hub && !signing && (
          <Around data={around}>
            {page !== 'explore' && <SearchBox value={search} onChange={setSearch} onSubmit={() => search.trim() && onNavigate('/explore')} />}
          </Around>
        )}
      </div>
      </Calls>
    </Navigate.Provider>
  )
}
