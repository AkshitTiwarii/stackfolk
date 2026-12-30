/* eslint-disable react/prop-types */
import { useEffect, useMemo, useRef, useState } from 'react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { CalendarClock, History, LayoutGrid, Search, X } from 'lucide-react'
import Arrow from '../components/Arrow'
import BrandIcon from '../components/BrandIcon'
import EventCard from '../components/EventCard'
import EventCarousel from '../components/EventCarousel'
import PastEvents from '../sections/PastEvents'
import { useEvents } from '../hooks/useEvents'
import { eventStatus, sortedEvents } from '../data/events'
import { useSettings } from '../hooks/useContent'
import './EventsPage.css'

const FILTERS = [
  { id: 'all', label: 'All', Icon: LayoutGrid },
  { id: 'upcoming', label: 'Upcoming', Icon: CalendarClock },
  { id: 'past', label: 'Past', Icon: History },
]

const inFilter = (ev, filter) => filter === 'all' || (eventStatus(ev) === 'past') === (filter === 'past')

const haystack = (ev) => [ev.title, ev.kind, ev.host, ev.place, ev.city, ev.date, ev.tagline].filter(Boolean).join(' ').toLowerCase()

export default function EventsPage({ onNavigate }) {
  const { discord } = useSettings()
  const list = useEvents()
  const events = useMemo(() => sortedEvents(list), [list])
  const featured = events.filter((ev) => ev.featured && ev.image)
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const inputRef = useRef(null)
  const listRef = useRef(null)

  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    return events.filter((ev) => inFilter(ev, filter) && words.every((w) => haystack(ev).includes(w)))
  }, [events, filter, query])

  // The photo section below animates on scroll, so it needs to know when the grid changes height.
  useEffect(() => {
    const id = requestAnimationFrame(() => ScrollTrigger.refresh())
    return () => cancelAnimationFrame(id)
  }, [shown])

  // "/" jumps to the search box
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.target.closest?.('input, textarea, select, [contenteditable]')) return
      e.preventDefault()
      inputRef.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const go = (path, hash = '') => (e) => {
    e.preventDefault()
    onNavigate?.(path, hash)
  }

  const seePast = () => {
    setQuery('')
    setFilter('past')
    listRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  const reset = () => {
    setQuery('')
    setFilter('all')
  }

  return (
    <div className="ev-page">
      <section className="ev-top" id="featured">
        <div className="container">
          <div className="ev-top__head">
            <h1 className="ev-top__title">
              Find your next <span className="mark">hackathon.</span>
            </h1>
            <div className="ev-top__acts">
              <a href="/nearby" onClick={go('/nearby')} className="btn btn--light">Events by city</a>
              <a href="/services" onClick={go('/services')} className="btn btn--dark">
                Host an event <Arrow />
              </a>
            </div>
          </div>
          {featured.length > 0 && (
            <EventCarousel key={featured.map((ev) => ev.id).join()} events={featured} onNavigate={onNavigate} onSeePast={seePast} />
          )}
        </div>
      </section>

      <section className="ev-all" id="all-events" ref={listRef} aria-labelledby="ev-all-title">
        <div className="container">
          <h2 id="ev-all-title" className="sr-only">All events</h2>

          <div className="ev-bar" role="search">
            <label className="ev-bar__search">
              <Search size={20} strokeWidth={1.8} aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Escape' && setQuery('')}
                placeholder="Search by name, city or host"
                aria-label="Search events"
              />
              {!query && <kbd aria-hidden="true">/</kbd>}
            </label>
            {query && (
              <button type="button" className="ev-bar__clear" aria-label="Clear search" onClick={() => { setQuery(''); inputRef.current?.focus() }}>
                <X size={16} strokeWidth={2} aria-hidden="true" />
              </button>
            )}
            <div className="ev-bar__filters" role="group" aria-label="Filter events">
              {FILTERS.map(({ id, label, Icon }) => (
                <button key={id} type="button" className="ev-bar__filter" aria-pressed={filter === id} onClick={() => setFilter(id)}>
                  <Icon size={16} strokeWidth={1.8} aria-hidden="true" />
                  {label}
                  <span className="ev-bar__count">{events.filter((ev) => inFilter(ev, id)).length}</span>
                </button>
              ))}
            </div>
          </div>

          <p className="sr-only" role="status">{shown.length} events shown</p>

          {shown.length > 0 ? (
            <div className="ev-grid">
              {shown.map((ev) => <EventCard key={ev.id} event={ev} onNavigate={onNavigate} />)}
              {filter === 'all' && !query && (
                <a href="/services" onClick={go('/services')} className="ev-host">
                  <span className="ev-host__title">Your event could be here.</span>
                  <span className="ev-host__text">We plan and run hackathons and workshops with companies and campuses.</span>
                  <span className="ev-host__more">Host an event <Arrow /></span>
                </a>
              )}
            </div>
          ) : (
            <div className="ev-empty">
              <p className="ev-empty__title">
                {query ? `No events match “${query}”.` : 'Nothing scheduled right now.'}
              </p>
              <button type="button" className="btn btn--light" onClick={reset}>Show all events</button>
            </div>
          )}
        </div>
      </section>

      <PastEvents />

      <section className="section section--ruled">
        <span className="cross cross--l" aria-hidden="true" />
        <span className="cross cross--r" aria-hidden="true" />
        <div className="container">
          <div className="ev-cta">
            <div>
              <h2 className="ev-cta__title">Never miss the next one.</h2>
              <p className="ev-cta__text">Every event is announced in the Stackfolk Discord first.</p>
            </div>
            <a href={discord} target="_blank" rel="noopener noreferrer" className="btn btn--accent">
              <BrandIcon name="discord" size={18} color="#141415" />
              Join the Discord
            </a>
          </div>
        </div>
      </section>
    </div>
  )
}
