/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ExternalLink, ImagePlus, Trash2 } from 'lucide-react'
import EventCard from '../components/EventCard'
import PlaceFields from '../components/PlaceFields'
import { eventPage } from '../data/events'
import { formatEventDate, fromInputValue, toInputValue } from '../lib/eventDate'
import { zoneOf } from '../lib/places'
import { api, uploadImage } from './api'

const BLANK = {
  title: '', slug: '', kind: 'Hackathon', host: 'Stackfolk', tagline: '', description: '', startsAt: '', endsAt: '',
  dateTba: false, place: '', city: '', country: '', online: false, stat: '', image: '', imagePos: '50% 50%', alt: '', cover: 'web3', page: '',
  registration: 'form', registerUrl: '', capacity: '', needsApproval: false, onlineRound: false, coins: 100, featured: false, published: false,
}

const COVERS = [['web3', 'Purple'], ['sec', 'Blue'], ['ai', 'Orange'], ['iot', 'Green'], ['open', 'Red']]

const toForm = (ev) => ({
  ...BLANK,
  ...ev,
  startsAt: toInputValue(ev?.startsAt, ev?.timezone),
  endsAt: toInputValue(ev?.endsAt, ev?.timezone),
  capacity: ev?.capacity ?? '',
})

export default function EventEditor({ event, onSaved }) {
  const [form, setForm] = useState(() => toForm(event))
  const [saved, setSaved] = useState(() => JSON.stringify(toForm(event)))
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState('')
  const fileRef = useRef(null)
  const dirty = JSON.stringify(form) !== saved

  useEffect(() => {
    if (!dirty) return
    const warn = (e) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const set = (patch) => {
    setForm((f) => ({ ...f, ...patch }))
    setError(null)
    setNotice('')
  }
  const bind = (name) => ({
    id: `ev-${name}`,
    value: form[name],
    'aria-invalid': error?.field === name || undefined,
    onChange: (e) => set({ [name]: e.target.value }),
  })
  const check = (name) => ({ type: 'checkbox', checked: form[name], onChange: (e) => set({ [name]: e.target.checked }) })

  const fail = (err) => {
    setError(err)
    if (err.field) document.getElementById(`ev-${err.field}`)?.focus()
  }

  const zone = form.online ? 'Asia/Kolkata' : zoneOf(form.city, form.country)
  const clock = zone === 'Asia/Kolkata' ? 'Indian time' : `${form.city || 'local'} time`

  const save = async (e) => {
    e.preventDefault()
    setBusy('save')
    setError(null)
    try {
      const body = { ...form, startsAt: fromInputValue(form.startsAt, zone), endsAt: fromInputValue(form.endsAt, zone) }
      const res = await api(event ? `/events/${event.id}` : '/events', { method: event ? 'PUT' : 'POST', body })
      const next = toForm(res.event)
      setForm(next)
      setSaved(JSON.stringify(next))
      await onSaved()
      if (event) setNotice('Saved')
      else window.location.hash = `#events/${res.event.id}`
    } catch (err) {
      fail(err)
    } finally {
      setBusy('')
    }
  }

  const upload = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy('image')
    setError(null)
    try {
      set({ image: await uploadImage(file) })
    } catch (err) {
      fail(err)
    } finally {
      setBusy('')
    }
  }

  const remove = async () => {
    if (!window.confirm(`Delete “${event.title}”? This cannot be undone.`)) return
    setBusy('delete')
    try {
      await api(`/events/${event.id}`, { method: 'DELETE' })
      setSaved(JSON.stringify(form))
      window.location.hash = '#events'
      await onSaved()
    } catch (err) {
      fail(err)
      setBusy('')
    }
  }

  const leave = (e) => {
    if (dirty && !window.confirm('Leave without saving your changes?')) e.preventDefault()
  }

  const startsAt = fromInputValue(form.startsAt, zone)
  const endsAt = fromInputValue(form.endsAt, zone)
  const preview = {
    ...form,
    // Until a date is typed in, preview the event as upcoming
    dateTba: form.dateTba || (!event && !startsAt),
    startsAt,
    endsAt,
    title: form.title || 'Event name',
    date: form.dateTba ? 'Date to be announced' : formatEventDate(startsAt, endsAt, zone),
    registerUrl: form.registration === 'link' ? form.registerUrl : '',
    registrationOpen: form.registration === 'form',
  }
  const focusY = Number.parseInt(form.imagePos.split(' ')[1], 10)
  const live = event?.published && eventPage(event)

  return (
    <form onSubmit={save} className="adm-edit">
      <div className="adm-head">
        <div>
          <a href="#events" onClick={leave} className="adm-back"><ArrowLeft size={16} aria-hidden="true" /> Events</a>
          <h1>{event ? event.title : 'New event'}</h1>
        </div>
        {live && <a href={live} target="_blank" rel="noopener noreferrer" className="adm-quiet"><ExternalLink size={16} aria-hidden="true" /> Open event page</a>}
      </div>

      <div className="adm-edit__grid">
        <div className="adm-edit__fields">
          <fieldset>
            <legend>Basics</legend>
            <label className="adm-field">Name<input {...bind('title')} required maxLength={100} /></label>
            <div className="adm-row">
              <label className="adm-field">Type<input {...bind('kind')} list="ev-kinds" maxLength={40} /></label>
              <label className="adm-field">Hosted by<input {...bind('host')} maxLength={80} /></label>
            </div>
            <datalist id="ev-kinds">{['Hackathon', 'Workshop', 'Meetup', 'Dinner', 'Summit'].map((k) => <option key={k} value={k} />)}</datalist>
            <label className="adm-field">One-line summary<input {...bind('tagline')} maxLength={240} /></label>
            <label className="adm-field">Full details<textarea {...bind('description')} rows={7} maxLength={6000} /></label>
            <label className="adm-field">
              Highlight
              <input {...bind('stat')} maxLength={60} placeholder="$2,500 prize pool" />
            </label>
          </fieldset>

          <fieldset>
            <legend>When and where</legend>
            <label className="adm-check"><input {...check('online')} /> This event is online</label>
            {!form.online && <div className="adm-row"><PlaceFields className="adm-field" country={form.country} city={form.city} onChange={set} invalid={error?.field} idPrefix="ev" /></div>}
            <label className="adm-check"><input {...check('dateTba')} /> Date not announced yet</label>
            {!form.dateTba && (
              <div className="adm-row">
                <label className="adm-field">Starts ({clock})<input {...bind('startsAt')} type="datetime-local" /></label>
                <label className="adm-field">Ends ({clock})<input {...bind('endsAt')} type="datetime-local" min={form.startsAt || undefined} /></label>
              </div>
            )}
            <label className="adm-field">{form.online ? 'Platform' : 'Venue'}<input {...bind('place')} maxLength={120} placeholder={form.online ? 'Online' : 'Building and area'} /></label>
          </fieldset>

          <fieldset>
            <legend>Registration</legend>
            <div className="adm-choices" role="radiogroup" aria-label="How people register">
              {[['form', 'On this site', 'People fill in our form and you see them here.'],
                ['link', 'On another site', 'The button opens a link, such as Luma.'],
                ['closed', 'Closed', 'No register button.']].map(([id, label, help]) => (
                  <label key={id} className={form.registration === id ? 'is-on' : ''}>
                    <input type="radio" name="registration" checked={form.registration === id} onChange={() => set({ registration: id })} />
                    <span><strong>{label}</strong>{help}</span>
                  </label>
              ))}
            </div>
            {form.registration === 'link' && (
              <label className="adm-field">Registration link<input {...bind('registerUrl')} type="url" placeholder="https://luma.com/" /></label>
            )}
            {form.registration === 'form' && (
              <>
                <label className="adm-field adm-field--short">Seats (leave empty for no limit)<input {...bind('capacity')} type="number" min={1} max={100000} /></label>
                <label className="adm-check"><input {...check('needsApproval')} /> I approve each registration myself</label>
                <label className="adm-check"><input {...check('onlineRound')} /> There is an online round first, and only selected people come to the venue</label>
                <label className="adm-field adm-field--short">Coins for attending<input {...bind('coins')} type="number" min={0} max={10000} /></label>
              </>
            )}
          </fieldset>

          <fieldset>
            <legend>Picture</legend>
            <div className="adm-upload">
              <button type="button" className="btn btn--light btn--sm" onClick={() => fileRef.current?.click()} disabled={busy === 'image'}>
                <ImagePlus size={17} aria-hidden="true" /> {busy === 'image' ? 'Uploading' : form.image ? 'Change picture' : 'Upload picture'}
              </button>
              {form.image && <button type="button" className="adm-quiet" onClick={() => set({ image: '' })}>Remove</button>}
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} hidden aria-label="Event picture" />
            </div>
            {form.image ? (
              <>
                <label className="adm-field">
                  Which part to show, top to bottom
                  <input type="range" min={0} max={100} value={focusY} onChange={(e) => set({ imagePos: `50% ${e.target.value}%` })} />
                </label>
                <label className="adm-field">Describe the picture (for people who cannot see it)<input {...bind('alt')} maxLength={240} /></label>
              </>
            ) : (
              <div className="adm-swatches" role="radiogroup" aria-label="Cover colour when there is no picture">
                {COVERS.map(([id, label]) => (
                  <button key={id} type="button" role="radio" aria-checked={form.cover === id} aria-label={label} title={label}
                    className={`evk__cover--${id}`} onClick={() => set({ cover: id })} />
                ))}
              </div>
            )}
          </fieldset>

          <details className="adm-more">
            <summary>Links</summary>
            <label className="adm-field">
              Event link
              <span className="adm-prefix"><span>/events/</span><input {...bind('slug')} maxLength={80} placeholder="made from the name" disabled={event?.slug === 'zerohack'} /></span>
            </label>
            <label className="adm-field">Use an existing page instead<input {...bind('page')} maxLength={120} placeholder="/zerohack" /></label>
          </details>
        </div>

        <aside className="adm-edit__side">
          <div className="adm-edit__preview" inert=""><EventCard event={preview} /></div>
          <label className="adm-check"><input {...check('published')} /> Show on the events page</label>
          <label className="adm-check"><input {...check('featured')} /> Feature in the top slider</label>
          {error && <p className="adm-error" role="alert">{error.message}</p>}
          <button type="submit" className="btn btn--accent" disabled={Boolean(busy)}>
            {busy === 'save' ? 'Saving' : event ? 'Save changes' : 'Create event'}
          </button>
          <p className="adm-muted" role="status">{notice || (dirty && event ? 'You have unsaved changes.' : '')}</p>
          {event && (
            <button type="button" className="adm-quiet adm-quiet--danger" onClick={remove} disabled={Boolean(busy)}>
              <Trash2 size={16} aria-hidden="true" /> Delete event
            </button>
          )}
        </aside>
      </div>
    </form>
  )
}
