/* eslint-disable react/prop-types */
import { Suspense, lazy, useCallback, useEffect, useState } from 'react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useReveal } from './hooks/useReveal'
import { initScroll } from './lib/scroll'
import { initMotion } from './lib/motion'
import { applySeo } from './lib/seo'

import { Navigate } from './community/Link'
import ErrorBoundary from './components/ErrorBoundary'
import ApplyModal from './components/ApplyModal'

import HomePage, { HomeNav, HomeFooter } from './pages/HomePage'
import ZeroHackPage from './pages/ZeroHackPage'
import LocationsPage from './pages/LocationsPage'
import EventPage from './pages/EventPage'
import EventsPage from './pages/EventsPage'
import JobsPage from './pages/JobsPage'
import ServicesPage from './pages/ServicesPage'
import PartnersPage from './pages/PartnersPage'

// The feed, profiles and the member's dashboard are downloaded only when someone opens them.
const loadCommunity = () => import('./community/Community')
const CommunityApp = lazy(loadCommunity)

function CommunitySkeleton() {
  return (
    <div className="cm-preloader" role="status" aria-label="Loading Stackfolk">
      <span className="cm-preloader__s" aria-hidden="true" />
    </div>
  )
}
const COMMUNITY = /^\/(feed|explore|nearby|builders|hub\/[a-z0-9-]{1,80}|log\/\w{3,20}\/[a-z0-9-]{1,48}|messages(\/\w{3,20})?|communities(\/new)?|c\/[a-z0-9-]{1,80}(\/[a-z0-9-]{2,24})?|host\/[a-f0-9-]{36}|login|join|notifications|shop|rank|claim\/[a-z0-9-]{1,80}\/[a-z0-9-]{10,60}|me(\/(rewards|communities|streak|profile|account))?|u\/\w{3,20}(\/(followers|following))?|post\/[a-f0-9-]{36}|tag\/[^/]+)$/

function normalizePath(pathname) {
  const clean = (pathname || '/').replace(/\/+$/, '').toLowerCase() || '/'
  if (clean === '/zerohack' || clean === '/zerohour') return '/zerohack'
  if (clean === '/locations' || clean === '/roadmap') return '/locations'
  if (clean === '/events' || clean === '/appstorm') return '/events'
  if (/^\/events\/[a-z0-9-]+$/.test(clean)) return clean
  if (clean === '/jobs') return '/jobs'
  if (clean === '/services') return '/services'
  if (clean === '/partners') return '/partners'
  if (clean === '/community') return '/feed'
  if (COMMUNITY.test(clean)) return clean
  return '/'
}

// `initialPath` is only passed when the pages are rendered at build time.
export default function App({ initialPath }) {
  const [route, setRoute] = useState(() => normalizePath(initialPath ?? window.location.pathname))
  const [applyOpen, setApplyOpen] = useState(false)
  const [selectedTrack, setSelectedTrack] = useState('AI Agents')
  const [draftIdea, setDraftIdea] = useState('')
  const [eventStats, setEventStats] = useState(null)
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('stackfolk-theme') === 'dark' ? 'dark' : 'light'
    } catch {
      return 'light'
    }
  })

  // The community has its own choice, and starts dark
  const [communityTheme, setCommunityTheme] = useState(() => {
    try {
      return localStorage.getItem('stackfolk-community-theme') === 'light' ? 'light' : 'dark'
    } catch {
      return 'dark'
    }
  })

  const isHome = route === '/'
  const isZeroHack = route === '/zerohack'
  const isLocations = route === '/locations'
  const isEvents = route === '/events'
  const eventSlug = route.startsWith('/events/') ? route.slice('/events/'.length) : ''
  const isJobs = route === '/jobs'
  const isServices = route === '/services'
  const isCommunity = COMMUNITY.test(route)

  useEffect(() => {
    if (COMMUNITY.test(window.location.pathname.replace(/\/+$/, '').toLowerCase() || '/')) {
      loadCommunity()
      return
    }
    const idle = window.requestIdleCallback || ((cb) => setTimeout(cb, 800))
    const handle = idle(() => loadCommunity())
    return () => { if (window.cancelIdleCallback) window.cancelIdleCallback(handle); else clearTimeout(handle) }
  }, [])

  useReveal(route)

  useEffect(() => {
    const stopScroll = initScroll()
    const stopMotion = initMotion()
    return () => {
      stopMotion()
      stopScroll()
    }
  }, [])

  useEffect(() => {
    const onPop = (e) => {
      const back = normalizePath(window.location.pathname)
      setRoute(back)
      if (COMMUNITY.test(back)) requestAnimationFrame(() => window.scrollTo(0, e.state?.y || 0)) // where they left the feed
      else window.scrollTo({ top: 0 })
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  useEffect(() => {
    if (!route.startsWith('/events/') && !COMMUNITY.test(route)) applySeo(route) // these set their own
    const id = requestAnimationFrame(() => ScrollTrigger.refresh())
    return () => cancelAnimationFrame(id)
  }, [route])

  useEffect(() => {
    const shown = isCommunity ? communityTheme : theme
    if (isCommunity) document.documentElement.setAttribute('data-surface', 'community')
    else document.documentElement.removeAttribute('data-surface')
    document.documentElement.setAttribute('data-theme', shown)
    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      'content',
      isCommunity
        ? (shown === 'dark' ? '#0b0c0b' : '#f1f0ec')
        : isHome
          ? '#fffcf5'
          : (shown === 'dark' ? '#000000' : '#fffcf5'),
    )
    try {
      localStorage.setItem('stackfolk-theme', theme)
      localStorage.setItem('stackfolk-community-theme', communityTheme)
    } catch {
      // Ignore storage access errors
    }
  }, [theme, communityTheme, isCommunity, isHome])

  const toggleTheme = useCallback(() => {
    document.documentElement.classList.add('theme-anim')
    const set = isCommunity ? setCommunityTheme : setTheme
    set((prev) => (prev === 'dark' ? 'light' : 'dark'))
    setTimeout(() => document.documentElement.classList.remove('theme-anim'), 320)
  }, [isCommunity])

  const navigate = useCallback((to, hash = '') => {
    const nextPath = normalizePath(to)
    const url = hash ? `${nextPath}${hash}` : nextPath
    if (window.location.pathname !== nextPath || hash) {
      window.history.replaceState({ ...window.history.state, y: window.scrollY }, '')
      window.history.pushState({}, '', url)
    }
    setRoute(nextPath)

    if (hash) {
      setTimeout(() => {
        const el = document.querySelector(hash)
        if (el) el.scrollIntoView({ behavior: 'smooth' })
      }, 60)
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' })
    }
  }, [])

  const refreshEventStats = useCallback(async () => {
    try {
      const res = await fetch('/api/event')
      if (res.ok) setEventStats(await res.json())
    } catch {
      // Backend optional in static preview mode
    }
  }, [])

  useEffect(() => {
    if (isZeroHack) refreshEventStats()
  }, [isZeroHack, refreshEventStats])

  const openApplyModal = useCallback((track = 'AI Agents', idea = '') => {
    setSelectedTrack(typeof track === 'string' ? track : 'AI Agents')
    setDraftIdea(typeof idea === 'string' ? idea : '')
    setApplyOpen(true)
  }, [])

  const closeApplyModal = useCallback(() => setApplyOpen(false), [])

  if (isHome) return <HomePage onNavigate={navigate} />

  if (isCommunity) {
    return (
      <ErrorBoundary route={route}>
        <Suspense fallback={<CommunitySkeleton />}>
          <CommunityApp route={route} theme={communityTheme} onToggleTheme={toggleTheme} onNavigate={navigate} />
        </Suspense>
      </ErrorBoundary>
    )
  }

  return (
    <Navigate.Provider value={navigate}>
      <HomeNav key={'nav-' + route} />

      <main key={route} className="site-page">
        {isZeroHack ? (
          <ZeroHackPage
            onOpenApply={openApplyModal}
            eventStats={eventStats}
          />
        ) : isLocations ? (
          <LocationsPage onNavigate={navigate} />
        ) : isEvents ? (
          <EventsPage onNavigate={navigate} />
        ) : eventSlug ? (
          <EventPage key={eventSlug} slug={eventSlug} onNavigate={navigate} />
        ) : isJobs ? (
          <JobsPage />
        ) : isServices ? (
          <ServicesPage onNavigate={navigate} />
        ) : (
          <PartnersPage />
        )}
      </main>

      <HomeFooter onToggleTheme={toggleTheme} theme={theme} />

      <ApplyModal
        isOpen={applyOpen}
        initialTrack={selectedTrack}
        initialIdea={draftIdea}
        eventStats={eventStats}
        onClose={closeApplyModal}
        onSuccess={refreshEventStats}
      />
    </Navigate.Provider>
  )
}
