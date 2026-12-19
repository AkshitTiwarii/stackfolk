import { useCallback, useEffect, useState } from 'react'
import { useReveal } from './hooks/useReveal'
import { initScroll } from './lib/scroll'
import { initMotion } from './lib/motion'

import Navbar from './components/Navbar'
import Marquee from './components/Marquee'
import Footer from './components/Footer'
import ApplyModal from './components/ApplyModal'

import Hero from './sections/Hero'
import Manifesto from './sections/Manifesto'
import EventTicket from './sections/EventTicket'
import WhyStackfolk from './sections/WhyStackfolk'
import Program from './sections/Program'
import ZeroHack from './sections/ZeroHack'
import Sponsors from './sections/Sponsors'
import PastEvents from './sections/PastEvents'
import PastSponsors from './sections/PastSponsors'
import Community from './sections/Community'
import FAQ from './sections/FAQ'

export default function App() {
  const [applyOpen, setApplyOpen] = useState(false)
  const [selectedTrack, setSelectedTrack] = useState('AI Agents')
  const [draftIdea, setDraftIdea] = useState('')
  const [eventStats, setEventStats] = useState(null)

  useReveal()

  useEffect(() => {
    const stopScroll = initScroll()
    const stopMotion = initMotion()
    return () => {
      stopMotion()
      stopScroll()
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
      <Navbar onOpenApply={() => openApplyModal('AI Agents')} />

      <main>
        <div className="guides" aria-hidden="true" />
        <Hero onOpenApply={openApplyModal} eventStats={eventStats} />
        <Marquee />
        <Manifesto />
        <EventTicket eventStats={eventStats} />
        <WhyStackfolk />
        <Program />
        <ZeroHack onOpenApply={openApplyModal} eventStats={eventStats} />
        <Sponsors />
        <PastEvents />
        <PastSponsors />
        <Community />
        <FAQ />
      </main>

      <Footer onOpenApply={() => openApplyModal('AI Agents')} />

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
