/* eslint-disable react/prop-types */
import Eyebrow from '../components/Eyebrow'
import Arrow from '../components/Arrow'
import EventSpotlight from '../components/EventSpotlight'
import { activeFeaturedEvents } from '../data/events'
import './CurrentEvent.css'

export default function CurrentEvent({ onNavigate }) {
  const events = activeFeaturedEvents()
  if (!events.length) return null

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
            <Eyebrow num="01" data-reveal>Current events</Eyebrow>
            <h2 className="h-section" data-reveal="rise" style={{ '--d': '60ms' }}>
              Happening <span className="mark">right now.</span>
            </h2>
          </div>
          <p className="lede" data-reveal style={{ '--d': '120ms' }}>
            Workshops, meetups and hackathons you can sign up for today. Grab a spot before they fill up.
          </p>
        </div>

        <div className="current__stage" data-reveal style={{ '--d': '160ms' }}>
          {events.map((ev, i) => (
            <EventSpotlight key={ev.id} event={ev} onNavigate={onNavigate} flip={i % 2 === 1} index={i} />
          ))}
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
