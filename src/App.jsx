/* eslint-disable react/prop-types */
import { useCallback, useEffect, useState } from 'react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useReveal } from './hooks/useReveal'
import { initScroll } from './lib/scroll'
import { initMotion } from './lib/motion'
import { applySeo } from './lib/seo'

import Navbar from './components/Navbar'
import Marquee from './components/Marquee'
import Footer from './components/Footer'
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

  const isZeroHack = route === '/zerohack'
  const isLocations = route === '/locations'
  const isAppStorm = route === '/appstorm'
  const isEvents = route === '/events'
  const eventSlug = route.startsWith('/events/') ? route.slice('/events/'.length) : ''
  const isJobs = route === '/jobs'
  const isServices = route === '/services'
  const isPartners = route === '/partners'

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
    const onPop = () => {
      setRoute(normalizePath(window.location.pathname))
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  useEffect(() => {
    if (!route.startsWith('/events/')) applySeo(route) // event pages set their own once loaded
    const id = requestAnimationFrame(() => ScrollTrigger.refresh())
    return () => cancelAnimationFrame(id)
  }, [route])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0b0c0b' : '#f1f0ec')
    try {
      localStorage.setItem('stackfolk-theme', theme)
    } catch {
      // Ignore storage access errors
    }
  }, [theme])

  const toggleTheme = useCallback(() => {
    document.documentElement.classList.add('theme-anim')
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
    setTimeout(() => document.documentElement.classList.remove('theme-anim'), 320)
  }, [])

  const navigate = useCallback((to, hash = '') => {
    const nextPath = normalizePath(to)
    const url = hash ? `${nextPath}${hash}` : nextPath
    if (window.location.pathname !== nextPath || hash) {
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
