/* eslint-disable react/prop-types */
import { useCallback, useContext, useEffect, useState } from 'react'
import { CalendarPlus, ImagePlus, Link2, MapPin, Pencil, Plus, Users } from 'lucide-react'
import BrandIcon from '../components/BrandIcon'
import PlaceFields from '../components/PlaceFields'
import { eventStatus } from '../data/events'
import { pageUrl } from '../data/seo'
import { useSession } from '../hooks/useSession'
import { api, fitImage } from '../lib/api'
import { countryName } from '../lib/places'
import { setHead } from '../lib/seo'
import Avatar from './Avatar'
import Link, { Navigate } from './Link'
import { EventRow } from './Nearby'
import { Head } from './Pages'
import HubShell from './Rooms'
import ShareButton from './ShareButton'
import { useForm } from './SignIn'

const people = (n) => `${n} ${n === 1 ? 'member' : 'members'}`
const placeOf = (c) => [c.city, countryName(c.country)].filter((v, i, all) => v && all.indexOf(v) === i).join(', ')
const STATUS = { pending: 'Waiting for approval', rejected: 'Not approved', suspended: 'Paused' }

const Logo = ({ of: c, size = 48 }) => (c.logo
  ? <img className="cm-logo-pic" src={c.logo} alt="" width={size} height={size} />
  : <span className="cm-logo-pic" style={{ width: size, height: size, fontSize: size * 0.42 }} aria-hidden="true">{c.name[0]}</span>)

export function CommunityList({ list }) {
  return (
    <ul className="cm-hubs">
      {list.map((c) => {
        const chCount = (c.rooms?.length || 5)
        const target = c.joined ? `/c/${c.slug}/general` : `/c/${c.slug}`
        return (
          <li key={c.slug}>
            <Link to={target}>
              <Logo of={c} />
              <span>
                <b>{c.name}</b>
                {STATUS[c.status] && <span className="cm-status">{STATUS[c.status]}</span>}
                {c.joined && !STATUS[c.status] && <span className="cm-status cm-status--live">Channels · {chCount}</span>}
                <span>{c.tagline}</span>
                <span className="cm-meta">{placeOf(c)} · {people(c.members)}{c.joined ? ' · Open server →' : ' · Text & voice rooms'}</span>
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

/* ── /communities ── */

export function Communities() {
  const [list, setList] = useState(null)
  const [error, setError] = useState('')
  const [country, setCountry] = useState('')
  useEffect(() => { api('/communities').then((res) => setList(res.communities), (err) => setError(err.message)) }, [])
  const codes = [...new Set((list || []).map((c) => c.country))]
  const shown = (list || []).filter((c) => !country || c.country === country)
  return (
    <>
      <Head title="Communities"><Link to="/communities/new" className="btn btn--dark btn--sm cm-head__end"><Plus size={17} aria-hidden="true" /> Register yours</Link></Head>
      {error && <p className="cm-error" role="alert">{error}</p>}
      {codes.length > 1 && (
        <div className="cm-tabs" role="group" aria-label="Country">
          {['', ...codes].map((code) => <button key={code} type="button" aria-pressed={country === code} onClick={() => setCountry(code)}>{code ? countryName(code) : 'All'}</button>)}
        </div>
      )}
      {shown.length > 0 && <CommunityList list={shown} />}
      {list?.length === 0 && <p className="cm-empty">No communities yet. Register yours to get its own page and host events here.</p>}
    </>
  )
}

/** Uploads a picture and hands its address to the form. */
function Picture({ value, onChange, label }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pick = async (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    setError('')
    try {
      onChange((await api('/host/images', { method: 'POST', body: { data: await fitImage(file, 340_000) } })).url)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="cm-picture">
      {value && <img className="cm-logo-pic" src={value} alt="" width="72" height="72" />}
      <label className="btn btn--light btn--sm"><ImagePlus size={17} aria-hidden="true" /> {busy ? 'Uploading' : value ? `Change ${label}` : `Add ${label}`}<input type="file" accept="image/*" className="sr-only" onChange={pick} disabled={busy} /></label>
      {value && <button type="button" className="cm-textbtn" onClick={() => onChange('')}>Remove</button>}
      {error && <p className="cm-error" role="alert">{error}</p>}
    </div>
  )
}

const LINKS = [['website', 'Website'], ['discord', 'Discord'], ['instagram', 'Instagram'], ['linkedin', 'LinkedIn']]
const NEW = { name: '', tagline: '', about: '', city: '', country: '', logo: '', website: '', discord: '', instagram: '', linkedin: '' }

/* ── /communities/new and /c/<slug>/edit ── */

export function CommunityForm({ community, onSaved }) {
  const navigate = useContext(Navigate)
  const { form, setForm, error, busy, bind, send } = useForm(() => (community ? Object.fromEntries(Object.keys(NEW).map((k) => [k, community[k]])) : NEW))
  const set = (patch) => setForm((f) => ({ ...f, ...patch }))
  const save = send(async () => {
    const { slug } = await api(community ? `/communities/${community.slug}` : '/communities', { method: community ? 'PUT' : 'POST', body: form })
    await onSaved?.()
    navigate(`/c/${slug}`)
  })
  return (
    <>
      <Head title={community ? 'Edit community' : 'Register your community'} back={community ? `/c/${community.slug}` : '/communities'} />
      <form className="cm-dash cm-form" onSubmit={save}>
        {!community && <p>It gets its own page on Stackfolk. The team looks at every new community first. After that you can host events, see who registered and check people in.</p>}
        <Picture value={form.logo} onChange={(logo) => set({ logo })} label="logo" />
        <label>Name<input {...bind('name')} required minLength={3} maxLength={60} />{community && <small>A new name is looked at again. Your page and events are hidden until then.</small>}</label>
        <label>In one line<input {...bind('tagline')} required maxLength={140} placeholder="Weekly meetups for Go developers in Pune" /></label>
        <label>About<textarea {...bind('about')} rows={6} maxLength={3000} placeholder="Who it is for, what you do and how to take part" /></label>
        <div className="cm-form__row"><PlaceFields country={form.country} city={form.city} onChange={set} invalid={error?.field} idPrefix="cm" required /></div>
        <div className="cm-form__row">{LINKS.map(([id, label]) => <label key={id}>{label}<input {...bind(id)} type="url" maxLength={300} placeholder="https://" /></label>)}</div>
        {error && <p className="cm-error" role="alert">{error.message}</p>}
        <button type="submit" className="btn btn--accent" disabled={busy}>{busy ? 'Saving' : community ? 'Save changes' : 'Register community'}</button>
      </form>
    </>
  )
}

/* ── /c/<slug> ── */

const NOTICE = {
  pending: 'The Stackfolk team is looking at this community. Only you can see this page until it is approved.',
  rejected: 'The team did not approve this community. Change what they ask for and save, and they will look again.',
  suspended: 'The team has paused this community. Its page and events are hidden.',
}

export function CommunityPage({ slug, room, children, ...rest }) {
  const navigate = useContext(Navigate)
  const { user } = useSession()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const me = user?.handle

  const load = useCallback(() => api(`/communities/${slug}`).then(setData, (err) => setError(err.message)), [slug])
  useEffect(() => { load() }, [load, me])

  const c = data?.community
  useEffect(() => {
    if (c) setHead({ title: `${c.name} | Stackfolk`, description: c.tagline, url: pageUrl(`/c/${slug}`), jsonLd: '{}' })
  }, [c, slug])

  if (!c) return <><Head title="Community" back="/communities" />{error && <p className="cm-empty" role="alert">{error}</p>}</>
  // The forms below this page need the community too
  if (children) return c.mine ? children(c, load) : <p className="cm-empty">Only the person who registered this community can do that.</p>

  const join = async () => {
    if (!user) return navigate('/login')
    try {
      const res = await api(`/communities/${slug}/join`, { method: c.joined ? 'DELETE' : 'POST' })
      setError('')
      setData((d) => ({ ...d, community: { ...d.community, ...res } }))
    } catch (err) {
      setError(err.message)
    }
  }
  const coming = data.events.filter((ev) => eventStatus(ev) !== 'past')
  const past = data.events.filter((ev) => eventStatus(ev) === 'past')
  const row = (ev) => (
    <EventRow key={ev.id} event={ev}>
      {c.mine && <p className="cm-event__host"><Link to={`/host/${ev.id}`} className="cm-textbtn">Edit and see registrations</Link>{!ev.published && <span className="cm-status">Hidden</span>}<span>{ev.taken}{ev.capacity ? ` of ${ev.capacity}` : ''} registered, {ev.checkedIn} checked in</span></p>}
    </EventRow>
  )
  return (
    <HubShell community={c} logo={Logo} room={room} onJoin={join} onChange={load} {...rest}>
      <Head title={c.name} back="/communities" />
      {c.mine && NOTICE[c.status] && <p className="cm-note" role="status">{NOTICE[c.status]}{c.note && ` Their note: ${c.note}`}</p>}
      {error && <p className="cm-error" role="alert">{error}</p>}
      <section className="cm-profile">
        <div className="cm-profile__top">
          <Logo of={c} size={84} />
          <span className="cm-actions">
          {(!c.mine || c.status === 'approved') && <ShareButton path={`/c/${slug}`} title={c.name} text={`Join ${c.name} on Stackfolk: ${c.tagline}`} />}
          {c.mine
            ? <><Link to={`/c/${slug}/edit`} className="btn btn--light btn--sm"><Pencil size={16} aria-hidden="true" /> Edit</Link>{c.status === 'approved' && <Link to={`/c/${slug}/event`} className="btn btn--accent btn--sm"><CalendarPlus size={17} aria-hidden="true" /> Host an event</Link>}</>
            : <button type="button" className={`btn btn--sm ${c.joined ? 'btn--light' : 'btn--accent'}`} onClick={join}>{c.joined ? 'Leave' : 'Join'}</button>}
          </span>
        </div>
        <h2>{c.name}</h2>
        <p className="cm-profile__bio">{c.tagline}</p>
        <p className="cm-profile__facts">
          <span><MapPin size={15} aria-hidden="true" />{placeOf(c)}</span>
          <span><Users size={15} aria-hidden="true" />{people(c.members)}</span>
          {c.website && <a href={c.website} target="_blank" rel="noopener noreferrer nofollow ugc"><Link2 size={15} aria-hidden="true" />{c.website.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '')}</a>}
          {LINKS.slice(1).filter(([id]) => c[id]).map(([id, label]) => <a key={id} href={c[id]} target="_blank" rel="noopener noreferrer nofollow ugc"><BrandIcon name={id} size={15} />{label}</a>)}
        </p>
        {c.about && <p className="cm-profile__bio">{c.about}</p>}
        {c.owner && <Link to={`/u/${c.owner.handle}`} className="cm-person cm-runs"><Avatar user={c.owner} size={34} /><span><b>{c.owner.name}</b><span className="cm-meta">runs this community</span></span></Link>}
      </section>
      <section className="cm-place" aria-label="Events">
        <h2>Coming up</h2>
        {coming.length ? <ul className="cm-events">{coming.map(row)}</ul> : <p className="cm-muted">Nothing planned right now.</p>}
      </section>
      {past.length > 0 && <section className="cm-place" aria-label="Past events"><h2>Past events</h2><ul className="cm-events">{past.map(row)}</ul></section>}
    </HubShell>
  )
}

export function MyCommunities() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => { api('/me/communities').then(setData, (err) => setError(err.message)) }, [])
  return (
    <>
      {error && <p className="cm-error" role="alert">{error}</p>}
      {data && (
        <>
          <section className="cm-sub"><h2>You run</h2>{data.own.length ? <CommunityList list={data.own} /> : <p className="cm-muted">Nothing yet. Register a community to get its own page and host events.</p>}
            {data.own.length < 3 && <Link to="/communities/new" className="btn btn--dark btn--sm"><Plus size={17} aria-hidden="true" /> Register a community</Link>}</section>
          <section className="cm-sub"><h2>You joined</h2>{data.joined.length ? <CommunityList list={data.joined} /> : <p className="cm-muted">None yet. <Link to="/communities" className="cm-textbtn">See all communities</Link></p>}</section>
        </>
      )}
    </>
  )
}

export { Picture }
