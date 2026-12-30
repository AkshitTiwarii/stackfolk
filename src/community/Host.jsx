/* eslint-disable react/prop-types */
import { toast } from 'sonner'
import { useCallback, useContext, useEffect, useState } from 'react'
import { Check, Download, ExternalLink } from 'lucide-react'
import PlaceFields from '../components/PlaceFields'
import { api } from '../lib/api'
import { fromInputValue, toInputValue } from '../lib/eventDate'
import { zoneOf } from '../lib/places'
import { Picture } from './Hub'
import { confirmDialog } from './Dialog'
import Link, { Navigate } from './Link'
import { Head } from './Pages'
import { ProjectView } from './Project'
import Select from './Select'
import { useForm } from './SignIn'

const toForm = (ev, community) => ({
  title: '', kind: 'Meetup', tagline: '', description: '', dateTba: false, online: false, place: '', image: '', alt: '',
  registration: 'form', registerUrl: '', needsApproval: false, onlineRound: false, published: true, cover: 'web3', imagePos: '50% 50%',
  city: community?.city || '', country: community?.country || '',
  ...ev,
  startsAt: toInputValue(ev?.startsAt, ev?.timezone),
  endsAt: toInputValue(ev?.endsAt, ev?.timezone),
  capacity: ev?.capacity ?? '',
})

/** Adds an event to a community, or changes one. Times are those of the city. */
export function HostEventForm({ event, community, onSaved }) {
  const { form, setForm, error, busy, bind, send } = useForm(() => toForm(event, community))
  const [saved, setSaved] = useState(false)
  const set = (patch) => {
    setSaved(false)
    setForm((f) => ({ ...f, ...patch }))
  }
  const check = (name) => ({ type: 'checkbox', checked: form[name], onChange: (e) => set({ [name]: e.target.checked }) })
  const zone = form.online ? 'Asia/Kolkata' : zoneOf(form.city, form.country)
  const clock = form.online ? 'Indian time' : form.city ? `${form.city} time` : 'local time'

  const save = send(async () => {
    const body = { ...form, startsAt: fromInputValue(form.startsAt, zone), endsAt: fromInputValue(form.endsAt, zone) }
    const res = await api(event ? `/host/events/${event.id}` : `/communities/${community.slug}/events`, { method: event ? 'PUT' : 'POST', body })
    setSaved(true)
    onSaved(res.event)
  })

  return (
    <form className="cm-dash cm-form" onSubmit={save} onChange={() => setSaved(false)}>
      <div className="cm-form__row">
        <label>Name<input {...bind('title')} required minLength={2} maxLength={100} /></label>
        <label>Type<input {...bind('kind')} maxLength={40} list="host-kinds" /></label>
      </div>
      <datalist id="host-kinds">{['Meetup', 'Workshop', 'Hackathon', 'Talk', 'Conference'].map((k) => <option key={k} value={k} />)}</datalist>
      <label>In one line<input {...bind('tagline')} maxLength={240} /></label>
      <label>Details<textarea {...bind('description')} rows={7} maxLength={6000} placeholder="Programme, speakers, what to bring" /></label>
      <label className="cm-check"><input {...check('online')} /> This event is online</label>
      {!form.online && <div className="cm-form__row"><PlaceFields country={form.country} city={form.city} onChange={set} invalid={error?.field} idPrefix="host" required /></div>}
      <label>{form.online ? 'Platform' : 'Venue'}<input {...bind('place')} maxLength={120} placeholder={form.online ? 'Online, on Discord' : 'Building and area'} /></label>
      <label className="cm-check"><input {...check('dateTba')} /> Date not announced yet</label>
      {!form.dateTba && (
        <div className="cm-form__row">
          <label>Starts ({clock})<input {...bind('startsAt')} type="datetime-local" required /></label>
          <label>Ends ({clock})<input {...bind('endsAt')} type="datetime-local" required min={form.startsAt || undefined} /></label>
        </div>
      )}
      <div className="cm-form__row">
        <label>Registration
          <Select
            name="registration"
            value={form.registration}
            options={[{ value: 'form', label: 'On this site' }, { value: 'link', label: 'On another site' }, { value: 'closed', label: 'No registration' }]}
            onChange={(e) => bind('registration').onChange(e)}
          />
        </label>
        {form.registration === 'form' && <label>Seats<input {...bind('capacity')} type="number" min={1} max={100000} placeholder="No limit" /></label>}
        {form.registration === 'link' && <label>Registration link<input {...bind('registerUrl')} type="url" required maxLength={500} placeholder="https://" /></label>}
      </div>
      {form.registration === 'form' && <label className="cm-check"><input {...check('needsApproval')} /> I approve each registration myself</label>}
      {form.registration === 'form' && !form.online && <label className="cm-check"><input {...check('onlineRound')} /> There is an online round first, and only selected people come to the venue</label>}
      {form.registration === 'link' && <p>People who register on another site do not show up in your list here, and their attendance is not tracked.</p>}
      <Picture value={form.image} onChange={(image) => set({ image })} label="picture" />
      {form.image && <label>Describe the picture<input {...bind('alt')} maxLength={240} /><small>For people who cannot see it</small></label>}
      <label className="cm-check"><input {...check('published')} /> Show this event to everyone</label>
      {error && <p className="cm-error" role="alert">{error.message}</p>}
      <div className="cm-form__end">
        <button type="submit" className="btn btn--accent" disabled={busy}>{busy ? 'Saving' : event ? 'Save changes' : 'Add event'}</button>
        {saved && <span role="status">Saved.</span>}
      </div>
    </form>
  )
}

const STATUSES = [['pending', 'Waiting'], ['confirmed', 'Confirmed'], ['rejected', 'Rejected'], ['cancelled', 'Cancelled']]

function People({ event }) {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const q = search.trim()

  const load = useCallback(async () => {
    try {
      setData(await api(`/host/events/${event.id}/registrations?q=${encodeURIComponent(q)}&page=${page}`))
    } catch (err) {
      setError(err.message)
    }
  }, [event.id, q, page])
  useEffect(() => {
    const timer = setTimeout(load, 250)
    return () => clearTimeout(timer)
  }, [load])

  const change = async (reg, body) => {
    setError('')
    try {
      const { registration } = await api(`/host/registrations/${reg.id}`, { method: 'PATCH', body })
      setData((d) => ({ ...d, registrations: d.registrations.map((r) => (r.id === reg.id ? registration : r)) }))
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="cm-dash cm-form">
      <div className="cm-form__end">
        <input type="search" className="cm-grow" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} placeholder="Name, email or entry code" aria-label="Search registrations" />
        <a href={`/api/host/events/${event.id}/registrations.csv`} className="btn btn--light btn--sm" download><Download size={17} aria-hidden="true" /> Download CSV</a>
      </div>
      <p>Use these details only to run this event.</p>
      {error && <p className="cm-error" role="alert">{error}</p>}
      {data?.registrations.length === 0 && <p className="cm-empty">{q ? 'Nobody matches.' : 'Nobody has registered yet.'}</p>}
      <ul className="cm-people">
        {data?.registrations.map((r) => (
          <li key={r.id}>
            <div>
              <b>{r.name}</b> <span className="cm-meta">{r.code}</span>
              <p><a href={`mailto:${r.email}`}>{r.email}</a>{r.phone && ` · ${r.phone}`}{r.organisation && ` · ${r.organisation}`}</p>
              {r.link && <p><a href={r.link} target="_blank" rel="noopener noreferrer nofollow ugc">{r.link.replace(/^https?:\/\/(www\.)?/, '')}</a></p>}
              {r.note && <p>{r.note}</p>}
              {r.project && <ProjectView project={r.project} />}
            </div>
            <Select compact value={r.status} aria-label={`Status of ${r.name}`} options={STATUSES.map(([id, label]) => ({ value: id, label }))} onChange={(e) => change(r, { status: e.target.value })} />
            {r.onlineRound && r.status === 'confirmed' && <button type="button" className="btn btn--light btn--sm" aria-pressed={r.selected} onClick={() => change(r, { selected: !r.selected })}>{r.selected ? 'Selected' : 'Select'}</button>}
            {(r.checkedInAt || r.status === 'confirmed') && <button type="button" className={`btn btn--sm ${r.checkedInAt ? 'btn--accent' : 'btn--light'}`} aria-pressed={Boolean(r.checkedInAt)} onClick={() => change(r, { checkedIn: !r.checkedInAt })}><Check size={16} aria-hidden="true" /> {r.checkedInAt ? 'Checked in' : 'Check in'}</button>}
          </li>
        ))}
      </ul>
      {data?.pages > 1 && (
        <div className="cm-form__end">
          <button type="button" className="btn btn--light btn--sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {data.page} of {data.pages}</span>
          <button type="button" className="btn btn--light btn--sm" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
    </div>
  )
}

/* ── /host/<event> ── */

export default function Host({ id }) {
  const navigate = useContext(Navigate)
  const [event, setEvent] = useState(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('people')
  useEffect(() => { api(`/host/events/${id}`).then((res) => setEvent(res.event), (err) => setError(err.message)) }, [id])

  const back = event ? `/c/${event.community.slug}` : '/me/communities'
  const remove = async () => {
    const ok = await confirmDialog({
      title: `Delete “${event.title}”?`,
      message: 'This permanently deletes the event and cannot be undone.',
      confirmLabel: 'Delete event',
      danger: true,
    })
    if (!ok) return
    try {
      await api(`/host/events/${id}`, { method: 'DELETE' })
      toast.success('Event deleted')
      navigate(back)
    } catch (err) {
      setError(err.message)
    }
  }
  return (
    <>
      <Head title={event?.title || 'Event'} back={back}>{event?.published && !event.suspended && <Link to={`/events/${event.slug}`} className="cm-act cm-head__end" aria-label="Open event page"><ExternalLink size={19} aria-hidden="true" /></Link>}</Head>
      {error && <p className="cm-error" role="alert">{error}</p>}
      {event && (
        <>
          <div className="cm-tabs" role="group" aria-label="Event">
            {[['people', 'Registrations'], ['edit', 'Event details']].map(([key, label]) => <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}>{label}</button>)}
          </div>
          {tab === 'people' && <People event={event} />}
          {tab === 'edit' && <><HostEventForm event={event} onSaved={setEvent} /><div className="cm-dash"><button type="button" className="cm-textbtn cm-remove" onClick={remove}>Delete event</button></div></>}
        </>
      )}
    </>
  )
}
