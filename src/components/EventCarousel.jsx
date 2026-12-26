/* eslint-disable react/prop-types */
import { useState } from 'react'
import { ArrowLeft, ArrowRight, CalendarDays, Gift, MapPin, Users } from 'lucide-react'
import Arrow from './Arrow'
import { eventPage, eventStatus, registerTarget } from '../data/events'
import './EventCarousel.css'

const PILL = { live: 'Live now', upcoming: 'Upcoming', past: 'Past event' }

export default function EventCarousel({ events, onNavigate, onSeePast }) {
  const [active, setActive] = useState(0)
  // Slides advance on their own until the visitor picks one.
  const [auto, setAuto] = useState(true)
  const many = events.length > 1

  const pick = (i) => {
    setAuto(false)
    setActive((i + events.length) % events.length)
  }

  return (
    <div className={`evc ${auto && many ? 'evc--auto' : ''}`} role="group" aria-roledescription="carousel" aria-label="Featured events">
      <div className="evc__stage">
        {events.map((ev, i) => {
          const status = eventStatus(ev)
          const on = i === active
          const target = registerTarget(ev)
          const page = eventPage(ev)
          const go = (path) => (e) => {
            e.preventDefault()
            const [to, hash] = path.split('#')
            onNavigate?.(to, hash ? `#${hash}` : '')
          }
          return (
            <article key={ev.id} className={`evc__slide ${on ? 'is-on' : ''}`} aria-hidden={!on}>
              <img className="evc__glow" src={ev.image} alt="" aria-hidden="true" />
              <div className="evc__media">
                <img src={ev.image} alt={ev.alt} style={{ objectPosition: ev.imagePos }} />
              </div>
              <div className="evc__body">
                <div className="evc__meta">
                  <span className={`evc__pill evc__pill--${status}`}>
                    {status !== 'past' && <span className="live-dot" />}
                    {status === 'upcoming' && target ? 'Registrations open' : PILL[status]}
                  </span>
                  <span>{ev.kind} by {ev.host}</span>
                </div>
                <h2 className="evc__title">{ev.title}</h2>
                <p className="evc__tagline">{ev.tagline}</p>
                <ul className="evc__facts">
                  {ev.date && <li><CalendarDays size={16} strokeWidth={1.8} aria-hidden="true" />{ev.date}</li>}
                  {ev.place && <li><MapPin size={16} strokeWidth={1.8} aria-hidden="true" />{ev.place}</li>}
                  {ev.stat && <li>
                    {status !== 'past'
                      ? <Gift size={16} strokeWidth={1.8} aria-hidden="true" />
                      : <Users size={16} strokeWidth={1.8} aria-hidden="true" />}
                    {ev.stat}
                  </li>}
                </ul>
                <div className="evc__actions">
                  {target && (
                    <a
                      href={target.href}
                      {...(target.external ? { target: '_blank', rel: 'noopener noreferrer' } : { onClick: go(target.href) })}
                      className="btn btn--accent"
                    >
                      Register now <Arrow diagonal={target.external} />
                    </a>
                  )}
                  {status === 'past' && (
                    <button type="button" className="evc__link" onClick={onSeePast}>
                      See all past events <Arrow />
                    </button>
                  )}
                  {page && (
                    <a href={page} className="evc__link" onClick={go(page)}>
                      Event details <Arrow />
                    </a>
                  )}
                </div>
              </div>
            </article>
          )
        })}
      </div>

      {many && (
        <div className="evc__rail">
          <div className="evc__tabs">
            {events.map((ev, i) => (
              <button
                key={ev.id}
                type="button"
                className={`evc__tab ${i === active ? 'is-on' : ''}`}
                aria-label={`Show ${ev.title}`}
                aria-current={i === active}
                onClick={() => pick(i)}
              >
                <img src={ev.image} alt="" style={{ objectPosition: ev.imagePos }} />
                <span className="evc__tab-name">{ev.title}</span>
                <span className="evc__bar" aria-hidden="true">
                  {i === active && (
                    <span
                      className="evc__bar-fill"
                      onAnimationEnd={() => setActive((a) => (a + 1) % events.length)}
                    />
                  )}
                </span>
              </button>
            ))}
          </div>
          <div className="evc__arrows">
            <button type="button" aria-label="Previous event" onClick={() => pick(active - 1)}>
              <ArrowLeft size={18} strokeWidth={1.8} aria-hidden="true" />
            </button>
            <button type="button" aria-label="Next event" onClick={() => pick(active + 1)}>
              <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
