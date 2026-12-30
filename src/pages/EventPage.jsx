import SpaceCover from '../components/SpaceCover'
/* eslint-disable react/prop-types */
import { useEffect, useState } from 'react'
import { ArrowLeft, CalendarDays, Check, Coins, ListChecks, MapPin, Sparkles, Users } from 'lucide-react'
import Arrow from '../components/Arrow'
import { eventPlace, eventStatus } from '../data/events'
import { yourTime } from '../lib/eventDate'
import { useSession } from '../hooks/useSession'
import { pageUrl, SITE_URL } from '../data/seo'
import { setHead } from '../lib/seo'
import './EventPage.css'

const EMPTY = { name: '', email: '', phone: '', organisation: '', link: '', note: '', website: '' }

function headFor(ev) {
  const url = pageUrl(`/events/${ev.slug}`)
  const absolute = (src) => (src.startsWith('/') ? `${SITE_URL}${src}` : src)
  const online = ev.online || /^online/i.test(ev.place)
  const schema = ev.startsAt && {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: ev.title,
    description: ev.tagline || ev.title,
    startDate: ev.startsAt,
    endDate: ev.endsAt,
    eventAttendanceMode: `https://schema.org/${online ? 'Online' : 'Offline'}EventAttendanceMode`,
    location: online ? { '@type': 'VirtualLocation', url } : { '@type': 'Place', name: ev.place, address: eventPlace(ev, true) },
    ...(ev.image && { image: [absolute(ev.image)] }),
    organizer: { '@type': 'Organization', name: ev.host },
    url,
  }
  return {
    title: `${ev.title} | Stackfolk`,
    description: ev.tagline || `${ev.kind} by ${ev.host}. ${[ev.date, eventPlace(ev, true)].filter(Boolean).join(', ')}.`,
    url,
    jsonLd: JSON.stringify(schema || {}).replace(/</g, '\\u003c'),
  }
}

function RegisterForm({ event, onDone }) {
  const { user } = useSession()
  const [form, setForm] = useState(() => ({ ...EMPTY, name: user?.name || '', email: user?.email || '' }))
  const [editing, setEditing] = useState(false)
  const quick = !editing && user?.email && form.email === user.email && form.name === user.name
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  // Signed-in members do not type their name and email again
  useEffect(() => {
    if (user) setForm((f) => ({ ...f, name: f.name || user.name, email: f.email || user.email }))
  }, [user])

  const bind = (name) => ({
    id: `reg-${name}`,
    name,
    value: form[name],
    'aria-invalid': error?.field === name || undefined,
    onChange: (e) => {
      setForm((f) => ({ ...f, [name]: e.target.value }))
      setError(null)
    },
  })

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await fetch(`/api/events/${event.slug}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json().catch(() => ({}))
      if (res.ok) onDone({ ...data.registration, email: form.email.trim() })
      else {
        setError({ message: data.error || 'We could not save that. Please try again.', field: data.field })
        if (data.field) setEditing(true)
        if (data.field) document.getElementById(`reg-${data.field}`)?.focus()
      }
    } catch {
      setError({ message: 'We could not reach the server. Check your connection and try again.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="evp-form" onSubmit={submit}>
      <h2 className="evp-panel__title">Register</h2>
      {quick ? <div className="evp-identity">
        <strong>{form.name}</strong><span>{form.email}</span>
        <button type="button" onClick={() => setEditing(true)}>Edit or add details</button>
      </div> : <>
      <label>Full name<input {...bind('name')} required minLength={2} maxLength={80} autoComplete="name" /></label>
      <label>Email<input {...bind('email')} type="email" required maxLength={254} autoComplete="email" /></label>
      <label><span>Phone <small>optional</small></span><input {...bind('phone')} type="tel" maxLength={20} autoComplete="tel" /></label>
      <label><span>College or company <small>optional</small></span><input {...bind('organisation')} maxLength={120} autoComplete="organization" /></label>
      <label><span>GitHub or LinkedIn link <small>optional</small></span><input {...bind('link')} type="url" maxLength={300} placeholder="https://" /></label>
      <label><span>Anything we should know? <small>optional</small></span><textarea {...bind('note')} rows={3} maxLength={600} /></label>
      </>}
      <label className="evp-form__trap" aria-hidden="true">Website<input {...bind('website')} tabIndex={-1} autoComplete="off" /></label>
      {error && <p className="evp-form__error" role="alert">{error.message}</p>}
      <button type="submit" className="btn btn--accent" disabled={busy}>{busy ? 'Registering…' : event.needsApproval ? 'Request a seat' : quick ? 'Register in one click' : 'Register'}</button>
      <p className="evp-form__small">
        {event.needsApproval ? `${event.community ? event.host : 'The team'} reviews every registration. ` : ''}
        {event.community ? `Your details go to ${event.host}, who run this event.` : 'We use your details only to run this event.'}
      </p>
    </form>
  )
}

function Panel({ event, done, onDone, onNavigate }) {
  const { user } = useSession()
  const status = eventStatus(event)
  if (done) {
    return (
      <div className="evp-done" role="status">
        <span className="evp-done__tick"><Check size={22} strokeWidth={2.6} aria-hidden="true" /></span>
        <h2 className="evp-panel__title">{done.status === 'pending' ? 'We have your request' : 'You are registered'}</h2>
        <p>
          {done.status === 'pending'
            ? `Your place is not confirmed yet. The team will look at it and write to ${done.email}.`
            : user ? 'Show this code at check-in.' : 'Take a screenshot of this code and show it at check-in.'}
        </p>
        <p className="evp-done__code">{done.code}</p>
        {user && <a href="/me" className="btn btn--dark" onClick={(e) => { e.preventDefault(); onNavigate?.('/me') }}>See it in your dashboard</a>}
      </div>
    )
  }
  if (status !== 'past' && event.registerUrl) {
    return (
      <>
        <h2 className="evp-panel__title">Register</h2>
        <p>Registration for this event is on another site.</p>
        <a href={event.registerUrl} target="_blank" rel="noopener noreferrer" className="btn btn--accent">Register now <Arrow diagonal /></a>
      </>
    )
  }
  if (event.registrationOpen) return <RegisterForm key={user?.handle || "guest"} event={event} onDone={onDone} />
  const full = event.registration === 'form' && event.seatsLeft === 0
  return (
    <>
      <h2 className="evp-panel__title">
        {status === 'past' ? 'This event is over' : full ? 'All seats are taken' : 'Registration is closed'}
      </h2>
      <p>{status === 'past' ? 'See what is coming up next on the events page.' : 'Join the Discord to hear about the next one first.'}</p>
    </>
  )
}

export default function EventPage({ slug, onNavigate }) {
  const [event, setEvent] = useState(null)
  const [failed, setFailed] = useState('')
  const [done, setDone] = useState(null)

  useEffect(() => {
    const abort = new AbortController()
    fetch(`/api/events/${slug}`, { signal: abort.signal })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}))
        if (!res.ok || !data.event) {
          setFailed(res.status === 404 && data.error ? data.error : 'We could not load this event right now.')
          return
        }
        setEvent(data.event)
        setHead(headFor(data.event))
        if (window.location.hash === '#register') {
          setTimeout(() => document.getElementById('register')?.scrollIntoView({ block: 'center' }), 80)
        }
      })
      .catch((err) => err.name !== 'AbortError' && setFailed('We could not load this event right now.'))
    return () => abort.abort()
  }, [slug])

  const back = (e) => {
    e.preventDefault()
    onNavigate?.('/events')
  }

  if (!event) {
    return (
      <div className="evp container evp--empty" aria-busy={!failed}>
        {failed && (
          <>
            <h1 className="evp__title">{failed}</h1>
            <a href="/events" onClick={back} className="btn btn--dark">See all events <Arrow /></a>
          </>
        )}
      </div>
    )
  }

  const seats = event.registrationOpen && event.seatsLeft !== null
  return (
    <div className="evp container">
      <a href="/events" onClick={back} className="evp__back"><ArrowLeft size={16} aria-hidden="true" /> All events</a>
      <div className="evp__grid">
        <div className="evp__main">
          {event.image ? (
            <img className="evp__image" src={event.image} alt={event.alt} style={{ objectPosition: event.imagePos }} />
          ) : <SpaceCover seed={event.slug || event.title} />}
          <p className="evp__kind">{event.kind} by {event.community ? <a href={`/c/${event.community.slug}`} onClick={(e) => { e.preventDefault(); onNavigate?.(`/c/${event.community.slug}`) }}>{event.host}</a> : event.host}</p>
          <h1 className="evp__title">{event.title}</h1>
          {event.tagline && <p className="evp__tagline">{event.tagline}</p>}
          <ul className="evp__facts">
            {event.date && <li><CalendarDays size={18} aria-hidden="true" />{[event.date, yourTime(event)].filter(Boolean).join(' · ')}</li>}
            {event.place && <li><MapPin size={18} aria-hidden="true" />{eventPlace(event, true)}</li>}
            {event.stat && <li><Sparkles size={18} aria-hidden="true" />{event.stat}</li>}
            {event.onlineRound && <li><ListChecks size={18} aria-hidden="true" />Online round first, then the venue for those selected</li>}
            {event.coins > 0 && event.registration === 'form' && eventStatus(event) !== 'past' && <li><Coins size={18} aria-hidden="true" />{event.coins} coins for attending</li>}
            {seats && <li><Users size={18} aria-hidden="true" />{event.seatsLeft} of {event.capacity} seats left</li>}
          </ul>
          {event.description && <div className="evp__text">{event.description}</div>}
        </div>
        <aside className="evp-panel" id="register">
          <Panel event={event} done={done} onDone={setDone} onNavigate={onNavigate} />
        </aside>
      </div>
    </div>
  )
}
