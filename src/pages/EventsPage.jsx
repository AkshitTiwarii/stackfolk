/* eslint-disable react/prop-types */
import { ArrowLeft, Lock } from 'lucide-react'
import { Rocket, SparkleFour } from 'trazo-stickers'
import eventImages from 'virtual:past-events'
import Eyebrow from '../components/Eyebrow'
import Arrow from '../components/Arrow'
import BrandIcon from '../components/BrandIcon'
import EventSpotlight from '../components/EventSpotlight'
import { activeFeaturedEvents, upcomingEvents, DISCORD_URL } from '../data/events'
import './EventsPage.css'

export default function EventsPage({ onNavigate }) {
  const events = activeFeaturedEvents()
  const next = events[0]
  const go = (path, hash = '') => (e) => {
    e.preventDefault()
    onNavigate?.(path, hash)
  }

  return (
    <div className="ev-page">
      <div className="container ev-page__top">
        <a href="/" onClick={go('/')} className="ev-page__back">
          <ArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
          <span>Back to Stackfolk</span>
        </a>
        {next && (
          <span className="chip ev-page__pill">
            <span className="live-dot" />
            Next up: {next.title} · {next.facts[0].text}
          </span>
        )}
      </div>

      {/* Header */}
      <section className="section section--ruled ev-hero">
        <span className="cross cross--l" aria-hidden="true" />
        <span className="cross cross--r" aria-hidden="true" />
        <div className="container">
          <Eyebrow>Stackfolk events</Eyebrow>
          <h1 className="h-section ev-hero__title">
            Where the <span className="mark">building</span>
            <br />
            <span className="dim">actually happens.</span>
          </h1>
          <p className="lede ev-hero__lede">
            Hackathons, sprints and programs for people who would rather ship than talk about shipping.
            Here is what is live, what is next, and where we have been.
          </p>
          <SparkleFour className="sticker ev-hero__sparkle" size={64} rotate={10} aria-hidden="true" />
        </div>
      </section>

      {/* Live now */}
      {events.length > 0 && (
      <section className="section section--ruled" id="live">
        <span className="cross cross--l" aria-hidden="true" />
        <span className="cross cross--r" aria-hidden="true" />
        <div className="container">
          <div className="ev-label">
            <Eyebrow num="01">Open for registration</Eyebrow>
          </div>
          {events.map((ev, i) => (
            <EventSpotlight key={ev.id} event={ev} onNavigate={onNavigate} headingLevel="h2" flip={i % 2 === 1} index={i} />
          ))}
        </div>
      </section>
      )}

      {/* Up next */}
      <section className="section section--ruled" id="upcoming">
        <span className="cross cross--l" aria-hidden="true" />
        <span className="cross cross--r" aria-hidden="true" />
        <div className="container">
          <div className="sec-head">
            <div>
              <Eyebrow num="02">Up next</Eyebrow>
              <h2 className="h-section">
                On the <span className="mark">calendar.</span>
              </h2>
            </div>
            <p className="lede">
              Dates and details drop in the Discord first. Join now and you will hear about them before anyone else.
            </p>
          </div>

          <div className="ev-next">
            {upcomingEvents.map((ev, i) => {
              const Card = ev.page ? 'a' : 'article'
              const linkProps = ev.page ? { href: ev.page, onClick: go(ev.page) } : {}
              return (
              <Card key={ev.id} {...linkProps} className={`ev-card ${ev.redacted ? 'ev-card--redacted' : ''} ${ev.page ? 'ev-card--link' : ''}`}>
                <div className="ev-card__top">
                  <span className="ev-card__num">0{i + 1}</span>
                  <span className="ev-card__status">
                    {ev.redacted && <Lock size={12} strokeWidth={2.2} aria-hidden="true" />}
                    {ev.status}
                  </span>
                </div>
                <span className="ev-card__kind">{ev.kind}</span>
                <h3 className="ev-card__title">{ev.title}</h3>
                <p className="ev-card__note">{ev.note}</p>
                {ev.page && (
                  <span className="ev-card__more">View event <Arrow /></span>
                )}
              </Card>
              )
            })}
          </div>

          <a href="/roadmap" onClick={go('/roadmap')} className="ev-next__road">
            See the full roadmap <Arrow />
          </a>
        </div>
      </section>

      {/* Past */}
      {eventImages.length > 0 && (
        <section className="section section--ruled" id="past">
          <span className="cross cross--l" aria-hidden="true" />
          <span className="cross cross--r" aria-hidden="true" />
          <div className="container">
            <div className="sec-head">
              <div>
                <Eyebrow num="03">Been there</Eyebrow>
                <h2 className="h-section">
                  Rooms we have <span className="dim">packed.</span>
                </h2>
              </div>
              <p className="lede">
                Summits, fireside chats and late-night builds. A few moments from the events that got us here.
              </p>
            </div>
            <div className="ev-past">
              {eventImages.slice(0, eventImages.length >= 6 ? 6 : Math.min(3, eventImages.length)).map((img, i) => (
                <figure key={img.name} className="ev-past__item" style={{ '--r': `${i % 2 ? 1.5 : -1.5}deg` }}>
                  <img src={img.src} alt={`Stackfolk past event moment ${i + 1}`} loading="lazy" decoding="async" />
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* CTA */}
      <section className="section section--ruled">
        <span className="cross cross--l" aria-hidden="true" />
        <span className="cross cross--r" aria-hidden="true" />
        <div className="container">
          <div className="ev-cta">
            <Rocket className="sticker ev-cta__sticker" size={84} rotate={14} aria-hidden="true" />
            <div>
              <h2 className="ev-cta__title">Never miss the next one.</h2>
              <p className="ev-cta__text">Every event is announced in the Stackfolk Discord first.</p>
            </div>
            <a href={DISCORD_URL} target="_blank" rel="noopener noreferrer" className="btn btn--accent">
              <BrandIcon name="discord" size={18} color="#141415" />
              Join the Discord
            </a>
          </div>
        </div>
      </section>
    </div>
  )
}
