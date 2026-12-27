/* eslint-disable react/prop-types */
import { useEffect, useMemo, useState } from 'react'
import { LocateFixed, MapPin } from 'lucide-react'
import { eventPage, eventPlace, eventStatus, registerTarget } from '../data/events'
import { api } from '../lib/api'
import { yourTime } from '../lib/eventDate'
import { citiesOf, countries, countryName, distance, findCity, guessPlace, locate, savedPlace, savePlace } from '../lib/places'
import Link from './Link'
import { Head } from './Pages'

const STATUS = { live: 'Live now', past: 'Past' }

export function EventRow({ event: ev, children }) {
  const status = eventStatus(ev)
  const page = eventPage(ev)
  const target = registerTarget(ev)
  const local = status !== 'past' && yourTime(ev)
  return (
    <li className={`cm-event ${status === 'past' ? 'is-past' : ''}`}>
      {ev.image
        ? <img src={ev.image} alt="" loading="lazy" style={{ objectPosition: ev.imagePos }} />
        : <span className={`cm-event__blank evk__cover--${ev.cover || 'web3'}`} aria-hidden="true">{ev.title[0]}</span>}
      <div className="cm-event__info">
        <h3>{page ? <Link to={page}>{ev.title}</Link> : ev.title}{STATUS[status] && <span className="cm-status">{STATUS[status]}</span>}</h3>
        <p>{[ev.date, local].filter(Boolean).join(' · ')}</p>
        <p>{eventPlace(ev) && `${eventPlace(ev)} · `}{ev.community ? <Link to={`/c/${ev.community.slug}`}>{ev.host}</Link> : ev.host}</p>
        {children}
      </div>
      {!children && target && (target.external
        ? <a href={target.href} target="_blank" rel="noopener noreferrer" className="btn btn--dark btn--sm" aria-label={`Register for ${ev.title}`}>Register</a>
        : <Link to={page} className="btn btn--dark btn--sm" aria-label={`Register for ${ev.title}`}>Register</Link>)}
    </li>
  )
}

const upcoming = (list) => list.filter((ev) => eventStatus(ev) !== 'past').length

/** Events grouped by city or country: the ones with something coming up first. */
function Groups({ groups, empty }) {
  if (!groups.length) return <p className="cm-empty">{empty}</p>
  return groups.map(({ name, list, note }) => (
    <section key={name} className="cm-place" aria-label={name}>
      <h2>{name}<span className="cm-meta">{[upcoming(list) ? `${upcoming(list)} coming up` : 'Nothing planned', note].filter(Boolean).join(' · ')}</span></h2>
      <ul className="cm-events">{list.map((ev) => <EventRow key={ev.slug} event={ev} />)}</ul>
    </section>
  ))
}

const groupBy = (list, key) => {
  const map = new Map()
  for (const ev of list) map.set(key(ev), [...(map.get(key(ev)) || []), ev])
  return [...map].map(([name, items]) => ({ name, list: items }))
}

export default function Nearby() {
  const [events, setEvents] = useState(null)
  const [place, setPlace] = useState(savedPlace)
  const [tab, setTab] = useState('country')
  const [error, setError] = useState('')
  const [locating, setLocating] = useState(false)

  useEffect(() => {
    api('/discover').then((res) => setEvents(res.events), (err) => setError(err.message))
    if (!savedPlace()) guessPlace().then((p) => setPlace((now) => now || p))
  }, [])

  const choose = (next) => {
    setPlace(next)
    savePlace(next)
    setTab('country')
  }
  const find = async () => {
    setError('')
    setLocating(true)
    try {
      choose(await locate())
    } catch (err) {
      setError(err.message)
    } finally {
      setLocating(false)
    }
  }

  const { here, abroad, online } = useMemo(() => {
    const all = (events || []).filter((ev) => ev.country && !ev.online)
    const me = place?.city && findCity(place.city, place.country)
    const far = (name) => {
      const c = findCity(name, place?.country)
      return me && c ? distance(me, c) : null
    }
    const cities = groupBy(all.filter((ev) => ev.country === place?.country), (ev) => ev.city || 'City to be announced')
      .map((g) => ({ ...g, km: far(g.name) }))
      .map((g) => ({ ...g, note: g.km === null ? '' : g.km < 1 ? 'your city' : `${Math.round(g.km)} km away` }))
    return {
      here: cities.sort((a, b) => (me ? (a.km ?? 1e6) - (b.km ?? 1e6) : upcoming(b.list) - upcoming(a.list)) || a.name.localeCompare(b.name)),
      abroad: groupBy(all.filter((ev) => ev.country !== place?.country), (ev) => countryName(ev.country)).sort((a, b) => upcoming(b.list) - upcoming(a.list) || a.name.localeCompare(b.name)),
      online: (events || []).filter((ev) => ev.online),
    }
  }, [events, place])

  const total = (groups) => groups.reduce((n, g) => n + upcoming(g.list), 0)
  const name = place ? countryName(place.country) : ''
  const cityHasNone = place?.city && events && !here.some((g) => g.name === place.city)

  return (
    <>
      <Head title="Events by city"><Link to="/communities" className="cm-textbtn cm-head__end">Communities</Link></Head>
      <div className="cm-where cm-form">
        <label>Country
          <select value={place?.country || ''} onChange={(e) => choose({ country: e.target.value, city: '' })}>
            {!place && <option value="">Finding you</option>}
            {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
        </label>
        <label>Your city
          <select value={place?.city || ''} disabled={!place} onChange={(e) => choose({ ...place, city: e.target.value })}>
            <option value="">Any city</option>
            {citiesOf(place?.country).map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
          </select>
        </label>
        <button type="button" className="btn btn--light btn--sm" onClick={find} disabled={locating}><LocateFixed size={17} aria-hidden="true" /> {locating ? 'Finding you' : 'Use my location'}</button>
      </div>
      {error && <p className="cm-error" role="alert">{error}</p>}

      <div className="cm-tabs" role="group" aria-label="Where">
        {[['country', `In ${name || 'your country'}`, total(here)], ['abroad', 'Other countries', total(abroad)], ['online', 'Online', upcoming(online)]].map(([id, label, n]) => (
          <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>{label}{events && ` (${n})`}</button>
        ))}
      </div>

      {events && place && (
        <>
          {tab === 'country' && cityHasNone && <p className="cm-note"><MapPin size={16} aria-hidden="true" /> No events in {place.city} yet. {here.length > 0 && 'These are the closest.'}</p>}
          {tab === 'country' && <Groups groups={here} empty={`No events in ${name} yet. Look at other countries, or join one online.`} />}
          {tab === 'abroad' && <Groups groups={abroad} empty="No events in other countries yet." />}
          {tab === 'online' && (online.length ? <ul className="cm-events cm-events--flat">{online.map((ev) => <EventRow key={ev.slug} event={ev} />)}</ul> : <p className="cm-empty">No online events yet.</p>)}
        </>
      )}
    </>
  )
}
