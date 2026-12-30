/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react'
import { Check, Mail } from 'lucide-react'
import Arrow from '../components/Arrow'
import ServiceDoodle from '../components/ServiceDoodle'
import { eventPlace, eventStatus } from '../data/events'
import { steps } from '../data/services'
import { useContent, useSettings } from '../hooks/useContent'
import { useEvents } from '../hooks/useEvents'
import CrewScene from '../sections/CrewScene'
import './ServicesPage.css'

function PastWork({ go }) {
  const photos = useContent('photos').slice(0, 10)
  const past = useEvents().filter((ev) => eventStatus(ev) === 'past').slice(0, 6)
  // The photos move, so the browser's own lazy loading starts too late for them
  const [near, setNear] = useState(false)
  const section = useRef(null)
  useEffect(() => {
    const seen = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: '900px' })
    if (section.current) seen.observe(section.current)
    return () => seen.disconnect()
  }, [])
  return (
    <section className="sv-past" id="past-work" ref={section}>
      <div className="container sv-head">
        <h2 className="h-section">From past <span className="mark">events.</span></h2>
        <p className="lede">Workshops and hackathons by Stackfolk and our partners.</p>
      </div>
      {photos.length > 0 && (
        <div className="sv-reel" tabIndex={0} role="group" aria-label="Photos from past events">
          {[0, 1].map((copy) => (
            <ul key={copy} aria-hidden={copy === 1 || undefined}>
              {photos.map((p) => <li key={p.src}><img src={p.src} alt={copy ? '' : p.alt || p.title} loading={near ? 'eager' : 'lazy'} decoding="async" /></li>)}
            </ul>
          ))}
        </div>
      )}
      <div className="container">
        <ul className="sv-list">
          {past.map((ev) => (
            <li key={ev.slug || ev.id}>
              <div><h3>{ev.title}</h3><p>{[ev.kind, ev.host && `by ${ev.host}`].filter(Boolean).join(' ')}</p></div>
              <p>{[eventPlace(ev), ev.date].filter(Boolean).join(' · ')}</p>
              <b>{ev.stat}</b>
            </li>
          ))}
        </ul>
        <a href="/events#past-events" onClick={go('/events', '#past-events')} className="btn btn--light">See all events <Arrow /></a>
      </div>
    </section>
  )
}

export default function ServicesPage({ onNavigate }) {
  const { email, mailto } = useSettings()
  const services = useContent('services')
  const go = (path, hash = '') => (e) => {
    e.preventDefault()
    onNavigate?.(path, hash)
  }

  return (
    <div className="sv-page">
      <section className="sv-hero">
        <div className="container">
          <h1>Bring the idea.<br />We bring the <span className="mark">builders.</span></h1>
          <p>We plan and run hackathons, workshops, tech events and founder dinners that put your company in the same room as developers.</p>
          <div className="sv-hero__actions">
            <a href={mailto('Stackfolk Services Inquiry')} className="btn btn--dark">Start a conversation <Arrow /></a>
            <a href="#services" className="btn btn--light">See our services</a>
          </div>
        </div>
        <CrewScene />
      </section>

      <section className="section" id="services">
        <div className="container">
          <div className="sv-head">
            <h2 className="h-section">What we <span className="mark">do.</span></h2>
            <p className="lede">Pick one or combine them. If your idea does not fit any of these, email us anyway.</p>
          </div>
          <div className="sv-grid">
            {services.map((s) => {
              const [page, hash] = (s.exampleLink || '').split('#')
              return (
                <article key={s.id || s.title} className="sv-card">
                  <div className="sv-card__art"><ServiceDoodle kind={s.icon} /></div>
                  <div className="sv-card__body">
                    <h3>{s.title}</h3>
                    {s.kind && <p className="sv-card__kind">{s.kind}</p>}
                    <p>{s.text}</p>
                    <ul>
                      {(s.points || []).map((p) => <li key={p}><Check size={16} strokeWidth={2.6} aria-hidden="true" />{p}</li>)}
                    </ul>
                    <div className="sv-card__foot">
                      <a href={mailto(`${s.title} inquiry`)} className="btn btn--dark btn--sm" aria-label={`Enquire about ${s.title}`}>Enquire <Arrow /></a>
                      {page && s.exampleLabel && <a href={s.exampleLink} onClick={go(page, hash && `#${hash}`)} className="sv-card__more">{s.exampleLabel}</a>}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      </section>

      <PastWork go={go} />

      <section className="section" id="process">
        <div className="container">
          <h2 className="h-section">How it <span className="mark">works.</span></h2>
          <ol className="sv-steps">
            {steps.map((s, i) => (
              <li key={s.title}>
                <span aria-hidden="true">{i + 1}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="sv-cta" id="contact">
        <h2 className="h-section">Have something <span className="mark">in mind?</span></h2>
        <p>Write to us with the idea, however rough it is.</p>
        <a href={mailto('Stackfolk Services Inquiry')} className="btn"><Mail size={18} aria-hidden="true" />{email}</a>
      </section>
    </div>
  )
}
