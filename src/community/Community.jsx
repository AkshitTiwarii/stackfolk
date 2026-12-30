/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react'
import { motion, MotionConfig } from 'motion/react'
import { toast, Toaster } from 'sonner'
import { ArrowRight, Bell, Building2, CalendarDays, Gift, House, LayoutDashboard, LogIn, LogOut, MessageCircle, Moon, PenLine, Plus, Search, Snowflake, Sun, Users } from 'lucide-react'
import { eventStatus } from '../data/events'
import { pageUrl } from '../data/seo'
import { useEvents } from '../hooks/useEvents'
import { clearSession, refreshSession, useSession } from '../hooks/useSession'
import { api } from '../lib/api'
import { setHead } from '../lib/seo'
import QuickSearch from '../components/QuickSearch'
import Avatar from './Avatar'
import BuilderHover from './BuilderHoverCard'
import Builders, { FollowButton, FollowList } from './Builders'
import Calls from './Calls'
import Dashboard from './Dashboard'
import { DialogHost } from './Dialog'
import EventHub, { countdownLabel } from './EventHub'
import Host, { HostEventForm } from './Host'
import { Communities, CommunityForm, CommunityPage } from './Hub'
import { ForYou } from './Interests'
import Link, { Navigate } from './Link'
import { Conversation, Inbox } from './Messages'
import Nearby from './Nearby'
import { Explore, Feed, Head, Notifications, Profile, Tag, Thread } from './Pages'
import ProjectLog from './ProjectLog'
import { Claim, Ranking, Shop } from './Rewards'
import SignIn from './SignIn'
import { StreakCard, useActivity } from './Streak'
import WinterFrost from './WinterFrost'
import { forgetAll } from './store'
import Tick from './Tick'
import './Community.css'

const SPRING = { type: 'spring', visualDuration: 0.2, bounce: 0.15 }
const TITLES = { feed: 'Community', explore: 'Explore', nearby: 'Events by city', builders: 'Builders near you', hub: 'Event Hub', log: 'Build Log', messages: 'Messages', communities: 'Communities', c: 'Community', host: 'Your event', shop: 'Shop', rank: 'Ranking', claim: 'Check in', post: 'Post', notifications: 'Notifications', me: 'Dashboard', login: 'Sign in', join: 'Create your account' }

function Around({ data, setData, activity, onDraftCommit, children }) {
  const { user } = useSession()
  const events = useEvents().filter((ev) => eventStatus(ev) !== 'past').slice(0, 3)
  const [followErr, setFollowErr] = useState('')
  return (
    <aside className="cm-around" aria-label="Around Stackfolk">
      {children}
      {data.online >= 5 && <p className="cm-online"><i aria-hidden="true" />{data.online} builders online</p>}
      {user && <StreakCard data={activity} onDraftCommit={onDraftCommit} />}
      {events.length > 0 && (
        <section className="cm-panel">
          <h2>Coming up</h2>
          <ul className="cm-upcoming">
            {events.map((ev) => {
              const slug = ev.slug || ev.id || ev.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')
              const cd = countdownLabel(ev.startsAt, ev.endsAt)
              const live = eventStatus(ev) === 'live'
              return (
                <li key={slug} className="cm-upcoming__item">
                  <div className="cm-upcoming__top">
                    <Link to={`/hub/${slug}`} className="cm-around__event">{ev.title}</Link>
                    <span className={`cm-countdown ${live ? 'is-live' : ''}`}>{cd}</span>
                  </div>
                  <div className="cm-upcoming__foot">
                    <span className="cm-meta">{ev.date}</span>
                    <Link to={`/hub/${slug}`} className="cm-hublink">Hub <ArrowRight size={12} aria-hidden="true" /></Link>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      )}
      {data.tags.length > 0 && (
        <section className="cm-panel">
          <h2>This week</h2>
          <ul className="cm-tags">{data.tags.map((t) => <li key={t.tag}><Link to={`/tag/${encodeURIComponent(t.tag)}`}>#{t.tag}<span>{t.posts}</span></Link></li>)}</ul>
        </section>
      )}
      <ForYou fallback={data.people.length > 0 && (
        <section className="cm-panel">
          <h2>New builders</h2>
          <ul>{data.people.map((p) => (
            <li key={p.handle} className="cm-personrow">
              <BuilderHover handle={p.handle} user={p}>
                <Link to={`/u/${p.handle}`} className="cm-person">
                  <Avatar user={p} size={32} />
                  <span><b>{p.name}<Tick user={p} size={15} /></b><span className="cm-meta">@{p.handle}</span></span>
                </Link>
              </BuilderHover>
              <FollowButton
                person={p}
                onChange={(now) => setData((d) => ({ ...d, people: d.people.map((x) => (x.handle === p.handle ? { ...x, ...now } : x)) }))}
                onError={setFollowErr}
              />
            </li>
          ))}</ul>
          {followErr && <p className="cm-error" role="alert">{followErr}</p>}
        </section>
      )} />
    </aside>
  )
}

/** The feed, profiles and the member's own dashboard. Loaded only when someone opens one of these pages. */
export default function Community({ route, theme, onToggleTheme, onNavigate }) {
  const { user, unread, messages } = useSession()
  const [activity, reloadActivity] = useActivity(user?.handle)
  const [filter, setFilter] = useState('')
  const [search, setSearch] = useState('')
  const [around, setAround] = useState({ tags: [], people: [] })
  const [servers, setServers] = useState([])
  const [draftSignal, setDraftSignal] = useState(null)
  const [winter, setWinter] = useState(() => {
    try { return localStorage.getItem('stackfolk-winter') !== '0' } catch { return true }
  })
  const toggleWinter = () => {
    setWinter((prev) => {
      const next = !prev
      try { localStorage.setItem('stackfolk-winter', next ? '1' : '0') } catch { /* ignore */ }
      toast.success(next ? 'Winter frost on' : 'Winter frost off')
      return next
    })
  }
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
  }, [user?.handle])

  useEffect(() => {
    if (!user?.handle) return setServers([])
    api('/me/communities').then(
      (res) => setServers([...(res.own || []).filter((x) => x.status === 'approved'), ...(res.joined || [])].slice(0, 6)),
      () => {},
    )
  }, [user?.handle, route])

  // Where to go after signing in
  const returnTo = useRef('/feed')
  useEffect(() => {
    if (!signing) returnTo.current = route
  }, [route, signing])

  const totalBadge = (unread || 0) + (messages || 0)
  useEffect(() => {
    const baseName = page === 'u' ? `@${arg}` : page === 'tag' ? `#${arg}` : page === 'hub' ? `${arg} Hub` : TITLES[page]
    const prefix = totalBadge > 0 ? `(${totalBadge > 99 ? '99+' : totalBadge}) ` : ''
    const isPrivate = ['me', 'notifications', 'messages', 'host', 'claim', 'login', 'join'].includes(page)
    const isAppStorm = page === 'hub' && arg === 'appstorm'
    setHead({
      title: `${prefix}${baseName} | Stackfolk`,
      description: isAppStorm
        ? 'AppStorm Event Hub: connect with Flutter builders, form a team, check rules & prizes ($2,500 pool), and ship before 7 Jan 2027.'
        : 'What Stackfolk builders are shipping, asking and looking for.',
      url: pageUrl(route),
      image: isAppStorm ? 'https://www.stackfolk.org/posters/appstorm.jpg' : 'https://www.stackfolk.org/og.jpg',
      robots: isPrivate ? 'noindex, nofollow' : 'index, follow, max-image-preview:large',
      jsonLd: isAppStorm
        ? JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'Event',
          name: 'AppStorm: Flutter & Dart Hackathon',
          startDate: '2027-01-01T00:00:00+05:30',
          endDate: '2027-01-07T23:59:59+05:30',
          eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode',
          location: { '@type': 'VirtualLocation', url: pageUrl(route) },
          image: ['https://www.stackfolk.org/posters/appstorm.jpg'],
        })
        : '{}',
    })
  }, [route, page, arg, totalBadge])

  useEffect(() => {
    if (signing && user) onNavigate(returnTo.current || '/feed')
    if (personal && user === null) onNavigate('/login')
  }, [signing, personal, user, onNavigate])

  // Faster message/notification polling (15s + instant on tab focus)
  useEffect(() => {
    if (!user?.handle) return
    const check = () => !document.hidden && refreshSession()
    const timer = setInterval(check, 15_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [user?.handle])

  // Real-time in-app toast & optional browser notification when new messages or notifications arrive
  const prevCounts = useRef(null)
  useEffect(() => {
    if (!user?.handle) {
      prevCounts.current = null
      return
    }
    if (prevCounts.current === null) {
      prevCounts.current = { messages, unread }
      return
    }
    const prev = prevCounts.current
    prevCounts.current = { messages, unread }

    if (messages > prev.messages) {
      api('/me/messages').then((res) => {
        const newest = res.chats?.find((c) => c.unread > 0)
        const target = newest ? `/messages/${newest.person.handle}` : '/messages'
        const sender = newest?.person?.name || 'New message'
        const preview = newest?.text ? newest.text.replace(/^> @\w+: [^\n]*\n\n/, '↩ ').slice(0, 70) : 'You have a new direct message.'
        // Skip duplicate toast if already viewing this exact chat
        if (route !== target) {
          toast(sender, {
            description: preview,
            action: { label: 'Reply', onClick: () => onNavigate(target) },
          })
        }
        // Native browser notification when tab is hidden and user opted in
        try {
          if (document.hidden && 'Notification' in window && Notification.permission === 'granted' && localStorage.getItem('stackfolk-dm-alerts') !== '0') {
            const n = new Notification(sender, { body: preview, icon: '/apple-touch-icon.png', tag: target })
            n.onclick = () => { window.focus(); onNavigate(target); n.close() }
          }
        } catch { /* ignore */ }
      }).catch(() => {
        if (page !== 'messages') {
          toast('New message', { action: { label: 'View', onClick: () => onNavigate('/messages') } })
        }
      })
    } else if (unread > prev.unread && page !== 'notifications') {
      toast('New notification', { action: { label: 'View', onClick: () => onNavigate('/notifications') } })
    }
  }, [messages, unread, user?.handle, route, page, onNavigate])

  const signOut = async () => {
    try {
      await api('/signout', { method: 'POST' })
    } catch {
      return // still signed in
    }
    forgetAll()
    clearSession()
    onNavigate('/feed')
  }

  const write = () => {
    if (!user) return onNavigate('/login')
    const box = page === 'feed' && document.querySelector('.cm-composer textarea')
    if (box) return box.focus()
    wantsFocus.current = true
    onNavigate('/feed')
  }

  const draftShipped = () => {
    if (!user) return onNavigate('/login')
    setDraftSignal({ id: Date.now(), kind: 'shipped', text: '' })
    if (page !== 'feed') onNavigate('/feed')
  }

  const draftFromCommit = (commit) => {
    setDraftSignal({
      id: Date.now(),
      kind: 'shipped',
      text: `Just pushed to ${commit.repo}: "${commit.message}"\n`,
      repoUrl: commit.url || `https://github.com/${commit.repo}`,
    })
    if (page !== 'feed') onNavigate('/feed')
  }

  const discoverNav = [
    ['/feed', 'Home', House],
    ['/explore', 'Explore', Search],
    ['/nearby', 'Events', CalendarDays],
    ['/builders', 'Builders', Users, true],
    ['/communities', 'Communities', Building2],
  ]
  const personalNav = user
    ? [['/notifications', 'Notifications', Bell], ['/messages', 'Messages', MessageCircle], ['/me', 'Dashboard', LayoutDashboard]]
    : [['/shop', 'Shop', Gift, true], ...(user === null ? [['/login', 'Sign in', LogIn]] : [])]

  const here = page === 'me' ? '/me' : page === 'messages' ? '/messages' : page === 'c' ? '/communities' : page === 'hub' ? '/nearby' : route
  const again = (to) => () => {
    if (to === '/feed') {
      setFilter('')
      if (route === '/feed') forgetAll()
    }
  }

  const renderLink = ([to, label, Icon, wide]) => {
    const active = here === to
    return (
      <Link key={label} to={to} onClick={again(to)} aria-current={active ? 'page' : undefined} className={wide ? 'cm-wide' : undefined}>
        {active && <motion.span layoutId="cm-nav-pill" className="cm-nav__pill" transition={SPRING} aria-hidden="true" />}
        <Icon size={19} aria-hidden="true" /><span>{label}</span>
        {to === '/notifications' && unread > 0 && <b className="cm-badge" aria-label={`${unread} new`}>{unread > 99 ? '99+' : unread}</b>}
        {to === '/messages' && messages > 0 && <b className="cm-badge" aria-label={`${messages} new`}>{messages > 99 ? '99+' : messages}</b>}
      </Link>
    )
  }

  return (
    <MotionConfig reducedMotion="user">
    <Navigate.Provider value={onNavigate}>
      <Toaster
        theme={theme}
        position="bottom-right"
        toastOptions={{ className: 'cm-toast' }}
      />
      <DialogHost />
      <Calls user={user}>
      <div className={`cm ${hub ? 'cm--hub' : signing ? 'cm--auth' : ''} ${page === 'messages' && arg ? 'cm--in-chat' : ''}`}>
        <header className="cm-nav">
          <Link to="/" className="cm-logo" aria-label="Stackfolk home"><img src={theme === 'dark' ? '/logo-light.png' : '/logo-dark.png'} alt="" width="1225" height="250" /></Link>
          <nav aria-label="Community">
            {discoverNav.map(renderLink)}
            <hr className="cm-nav__hr" aria-hidden="true" />
            {personalNav.map(renderLink)}
          </nav>
          {user && !signing && !hub && (
            <div className="cm-srvstrip" aria-label="Your servers">
              <span className="cm-srvstrip__label">Servers</span>
              <div className="cm-srvstrip__row">
                {servers.map((sv) => (
                  <Link key={sv.slug} to={`/c/${sv.slug}/general`} className="cm-srvstrip__item" title={sv.name} aria-label={`Open ${sv.name} channels`}>
                    {sv.logo
                      ? <img src={sv.logo} alt="" width={30} height={30} />
                      : <span aria-hidden="true">{(sv.name || '?')[0].toUpperCase()}</span>}
                  </Link>
                ))}
                <Link to="/communities" className="cm-srvstrip__item cm-srvstrip__add" title="Browse or create a server" aria-label="Browse communities">
                  <Plus size={15} aria-hidden="true" />
                </Link>
              </div>
            </div>
          )}
          {!signing && <motion.button whileTap={{ scale: 0.97 }} type="button" className={`btn btn--accent cm-write ${['claim', 'shop', 'builders', 'messages', 'c'].includes(page) ? 'cm-write--side' : ''}`} onClick={write}><PenLine size={16} aria-hidden="true" /><span>Post</span></motion.button>}
          <div className="cm-nav__end">
            {user && <Link to={`/u/${user.handle}`} className="cm-person cm-whoami"><Avatar user={user} size={32} /><span><b>{user.name}<Tick user={user} size={15} /></b><span className="cm-meta">@{user.handle}</span></span></Link>}
            {user && <Link to="/messages" className="cm-act cm-inbox" aria-label={messages > 0 ? `Messages, ${messages} new` : 'Messages'}><MessageCircle size={18} aria-hidden="true" />{messages > 0 && <b className="cm-badge" aria-hidden="true">{messages > 99 ? '99+' : messages}</b>}</Link>}
            <button type="button" className={`cm-act ${winter ? 'is-frost' : ''}`} onClick={toggleWinter} aria-pressed={winter} aria-label={winter ? 'Turn off winter frost' : 'Turn on winter frost'} title={winter ? 'Winter frost on' : 'Winter frost off'}><Snowflake size={15} aria-hidden="true" /></button>
            <button type="button" className="cm-act" onClick={onToggleTheme} aria-label={theme === 'dark' ? 'Use light colours' : 'Use dark colours'}>{theme === 'dark' ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}</button>
            {user && <button type="button" className="cm-act" onClick={signOut} aria-label="Sign out" title="Sign out"><LogOut size={16} aria-hidden="true" /></button>}
          </div>
        </header>

        <main className={`cm-main ${winter ? 'has-frost' : ''}`}>
          <WinterFrost active={winter && !hub && !signing} />
          {page === 'feed' && <Feed filter={filter} setFilter={setFilter} wantsFocus={wantsFocus} draftSignal={draftSignal} onDraft={setDraftSignal} onPosted={reloadActivity} />}
          {page === 'explore' && <Explore search={search} setSearch={setSearch} trending={around.tags} />}
          {page === 'nearby' && <Nearby />}
          {page === 'hub' && <EventHub key={arg} slug={arg} />}
          {page === 'log' && <ProjectLog key={route} handle={arg} slug={sub} />}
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
          {page === 'me' && user && <Dashboard user={user} tab={arg} onActivityChanged={reloadActivity} />}
          {signing && user === null && <SignIn key={page} join={page === 'join'} returnTo={returnTo.current} />}
        </main>

        {!hub && !signing && (
          <Around data={around} setData={setAround} activity={activity} onDraftCommit={draftFromCommit}>
            <QuickSearch placeholder="Search people and posts" hint="⌘K" onNewShipped={draftShipped} />
          </Around>
        )}
      </div>
      </Calls>
    </Navigate.Provider>
    </MotionConfig>
  )
}
