import { useCallback, useEffect, useState } from 'react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useReveal } from './hooks/useReveal'
import { initScroll } from './lib/scroll'
import { initMotion } from './lib/motion'

import Navbar from './components/Navbar'
import Marquee from './components/Marquee'
import Footer from './components/Footer'
import ApplyModal from './components/ApplyModal'
import DiscordPopup from './components/DiscordPopup'

import Hero from './sections/Hero'
import PartnerStrip from './sections/PartnerStrip'
import Manifesto from './sections/Manifesto'
import CurrentEvent from './sections/CurrentEvent'
import ImpactGrid from './sections/ImpactGrid'
import BuiltFor from './sections/BuiltFor'
import PastEvents from './sections/PastEvents'
import PastSponsors from './sections/PastSponsors'
import Community from './sections/Community'

import ZeroHackPage from './pages/ZeroHackPage'
import RoadmapPage from './pages/RoadmapPage'
import AppStormPage from './pages/AppStormPage'
import EventsPage from './pages/EventsPage'
import JobsPage from './pages/JobsPage'
import ServicesPage from './pages/ServicesPage'

function normalizePath(pathname) {
  const clean = (pathname || '/').replace(/\/+$/, '').toLowerCase() || '/'
  if (clean === '/zerohack' || clean === '/zerohour') return '/zerohack'
  if (clean === '/roadmap') return '/roadmap'
  if (clean === '/appstorm') return '/appstorm'
  if (clean === '/events') return '/events'
  if (clean === '/jobs') return '/jobs'
  if (clean === '/services') return '/services'
  return '/'
}

export default function App() {
  const [route, setRoute] = useState(() => normalizePath(window.location.pathname))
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
  const isRoadmap = route === '/roadmap'
  const isAppStorm = route === '/appstorm'
  const isEvents = route === '/events'
  const isJobs = route === '/jobs'
  const isServices = route === '/services'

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
    document.title = isAppStorm
      ? 'AppStorm | Flutter & Dart Hackathon by Stackfolk × Serverpod'
      : isZeroHack
        ? 'Zero-Hack #1 | Stackfolk 8-Hour Global Build Sprint'
        : isRoadmap
          ? 'Roadmap | Stackfolk'
          : isEvents
            ? 'Events | Stackfolk'
            : isJobs
              ? 'Jobs at top tech companies | Stackfolk'
              : isServices
                ? 'Services | Stackfolk'
                : 'Stackfolk | Global Tech Organization & Builder Collective'
    const id = requestAnimationFrame(() => ScrollTrigger.refresh())
    return () => cancelAnimationFrame(id)
  }, [isAppStorm, isZeroHack, isRoadmap, isEvents, isJobs, isServices])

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
        onOpenApply={() => navigate('/appstorm')}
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
        ) : isRoadmap ? (
          <RoadmapPage onNavigate={navigate} />
        ) : isEvents ? (
          <EventsPage onNavigate={navigate} />
        ) : isJobs ? (
          <JobsPage onNavigate={navigate} />
        ) : isServices ? (
          <ServicesPage onNavigate={navigate} />
        ) : (
          <>
            <Hero onOpenApply={openApplyModal} eventStats={eventStats} onNavigate={navigate} />
            <Marquee />
            <PartnerStrip />
            <Manifesto />
            <CurrentEvent onNavigate={navigate} />
            <ImpactGrid onNavigate={navigate} />
            <BuiltFor onNavigate={navigate} />
            <PastEvents />
            <PastSponsors />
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
