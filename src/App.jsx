/* eslint-disable react/prop-types */
import { Suspense, lazy, useCallback, useEffect, useState } from 'react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useReveal } from './hooks/useReveal'
import { initScroll } from './lib/scroll'
import { initMotion } from './lib/motion'
import { applySeo } from './lib/seo'

import Navbar from './components/Navbar'
import Marquee from './components/Marquee'
import Footer from './components/Footer'
import ErrorBoundary from './components/ErrorBoundary'
import ApplyModal from './components/ApplyModal'
import DiscordPopup from './components/DiscordPopup'

import Hero from './sections/Hero'
import PartnerStrip from './sections/PartnerStrip'
import Manifesto from './sections/Manifesto'
import ImpactGrid from './sections/ImpactGrid'
import BuiltFor from './sections/BuiltFor'
import PastSponsors from './sections/PastSponsors'
import Community from './sections/Community'
import Locations from './sections/Locations'

import ZeroHackPage from './pages/ZeroHackPage'
import LocationsPage from './pages/LocationsPage'
import AppStormPage from './pages/AppStormPage'
import EventPage from './pages/EventPage'
import EventsPage from './pages/EventsPage'
import JobsPage from './pages/JobsPage'
import ServicesPage from './pages/ServicesPage'
import PartnersPage from './pages/PartnersPage'

// The feed, profiles and the member's dashboard are downloaded only when someone opens them.
const CommunityApp = lazy(() => import('./community/Community'))
const COMMUNITY = /^\/(feed|explore|nearby|communities(\/new)?|c\/[a-z0-9-]{1,80}(\/(edit|event))?|host\/[a-f0-9-]{36}|login|join|notifications|me(\/(communities|streak|profile|account))?|u\/\w{3,20}|post\/[a-f0-9-]{36}|tag\/[^/]+)$/

function normalizePath(pathname) {
  const clean = (pathname || '/').replace(/\/+$/, '').toLowerCase() || '/'
  if (clean === '/zerohack' || clean === '/zerohour') return '/zerohack'
  if (clean === '/locations' || clean === '/roadmap') return '/locations'
  if (clean === '/appstorm') return '/appstorm'
  if (clean === '/events') return '/events'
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

  const isZeroHack = route === '/zerohack'
  const isLocations = route === '/locations'
  const isAppStorm = route === '/appstorm'
  const isEvents = route === '/events'
  const eventSlug = route.startsWith('/events/') ? route.slice('/events/'.length) : ''
  const isJobs = route === '/jobs'
  const isServices = route === '/services'
  const isPartners = route === '/partners'
  const isCommunity = COMMUNITY.test(route)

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
    document.documentElement.setAttribute('data-theme', shown)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', shown === 'dark' ? '#0b0c0b' : '#f1f0ec')
    try {
      localStorage.setItem('stackfolk-theme', theme)
      localStorage.setItem('stackfolk-community-theme', communityTheme)
    } catch {
      // Ignore storage access errors
    }
  }, [theme, communityTheme, isCommunity])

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
    refreshEventStats()
  }, [refreshEventStats])

  const openApplyModal = useCallback((track = 'AI Agents', idea = '') => {
    setSelectedTrack(typeof track === 'string' ? track : 'AI Agents')
    setDraftIdea(typeof idea === 'string' ? idea : '')
    setApplyOpen(true)
  }, [])

  const closeApplyModal = useCallback(() => setApplyOpen(false), [])

  if (isCommunity) {
    return (
      <ErrorBoundary route={route}>
        <Suspense fallback={null}>
          <CommunityApp route={route} theme={communityTheme} onToggleTheme={toggleTheme} onNavigate={navigate} />
        </Suspense>
      </ErrorBoundary>
    )
  }

  return (
    <>
      <Navbar
        theme={theme}
        route={route}
        onNavigate={navigate}
      />

      <main>
        <div className="guides" aria-hidden="true" />
        {isAppStorm ? (
          <AppStormPage onNavigate={navigate} />
        ) : isZeroHack ? (
          <ZeroHackPage
            onOpenApply={openApplyModal}
            eventStats={eventStats}
            onNavigate={navigate}
          />
        ) : isLocations ? (
          <LocationsPage onNavigate={navigate} />
        ) : isEvents ? (
          <EventsPage onNavigate={navigate} />
        ) : eventSlug ? (
          <EventPage key={eventSlug} slug={eventSlug} onNavigate={navigate} />
        ) : isJobs ? (
          <JobsPage onNavigate={navigate} />
        ) : isServices ? (
          <ServicesPage onNavigate={navigate} />
        ) : isPartners ? (
          <PartnersPage onNavigate={navigate} />
        ) : (
          <>
            <Hero onOpenApply={openApplyModal} eventStats={eventStats} onNavigate={navigate} />
            <Marquee />
            <PartnerStrip />
            <Manifesto />
            <ImpactGrid onNavigate={navigate} />
            <BuiltFor onNavigate={navigate} />
            <PastSponsors />
            <Locations id="locations" className="section section--ruled loc--home" eyebrow={{ num: '03', label: 'Where we operate' }} />
            <Community />
          </>
        )}
      </main>

      <Footer
        onOpenApply={() => openApplyModal('AI Agents')}
        theme={theme}
        onToggleTheme={toggleTheme}
        onNavigate={navigate}
      />

      <DiscordPopup suppressed={applyOpen} />

      <ApplyModal
        isOpen={applyOpen}
        initialTrack={selectedTrack}
        initialIdea={draftIdea}
        eventStats={eventStats}
        onClose={closeApplyModal}
        onSuccess={refreshEventStats}
      />
    </>
  )
}
