/* eslint-disable react/prop-types */
import Eyebrow from '../components/Eyebrow'
import Arrow from '../components/Arrow'
import EventSpotlight from '../components/EventSpotlight'
import { currentEvent } from '../data/events'
import './CurrentEvent.css'

export default function CurrentEvent({ onNavigate }) {
  const goEvents = (e) => {
    if (!onNavigate) return
    e.preventDefault()
    onNavigate('/events')
  }

  return (
    <section className="current section section--ruled" id="current-event">
      <span className="cross cross--l" aria-hidden="true" />
      <span className="cross cross--r" aria-hidden="true" />
      <div className="container">
        <div className="sec-head">
          <div>
            <Eyebrow num="01" data-reveal>Current event</Eyebrow>
            <h2 className="h-section" data-reveal="rise" style={{ '--d': '60ms' }}>
              Happening <span className="mark">right now.</span>
            </h2>
          </div>
          <p className="lede" data-reveal style={{ '--d': '120ms' }}>
            {currentEvent.summary}
          </p>
        </div>

        <div className="current__stage" data-reveal style={{ '--d': '160ms' }}>
          <EventSpotlight event={currentEvent} onNavigate={onNavigate} />
        </div>

        <div className="current__foot" data-reveal>
          <span className="current__foot-text">Hackathons, programs and meetups, all in one place.</span>
          <a href="/events" onClick={goEvents} className="btn btn--light">
            See all events
            <Arrow />
          </a>
        </div>
      </div>
    </section>
  )
}
