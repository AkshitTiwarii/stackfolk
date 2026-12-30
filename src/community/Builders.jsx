/* eslint-disable react/prop-types */
import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { MapPin, MessageCircle } from 'lucide-react'
import { setSession, useSession } from '../hooks/useSession'
import { api } from '../lib/api'
import { countryName } from '../lib/places'
import EmptyState from './EmptyState'
import Avatar from './Avatar'
import { Medal } from './Career'
import Link, { Navigate } from './Link'
import { Head } from './Pages'
import { lists } from './store'
import WherePicker, { usePlace } from './WherePicker'

/** Follows or unfollows. `onChange` gets what is new about the person. */
export function FollowButton({ person, onChange, onError }) {
  const navigate = useContext(Navigate)
  const { user } = useSession()
  const [busy, setBusy] = useState(false)
  const click = async () => {
    if (!user) return navigate('/login')
    setBusy(true)
    try {
      onChange(await api(`/members/${person.handle}/follow`, { method: person.followed ? 'DELETE' : 'POST' }))
      lists.delete('following=1')
    } catch (err) {
      onError(err.message)
    } finally {
      setBusy(false)
    }
  }
  const label = person.followed ? (person.followsYou ? 'Friends' : 'Following') : person.followsYou ? 'Follow back' : 'Follow'
  return <button type="button" className={`btn btn--sm ${person.followed ? 'btn--light' : 'btn--dark'}`} onClick={click} disabled={busy} aria-pressed={person.followed} aria-label={`${label}: ${person.name}`} title={person.followed ? 'Click to unfollow' : undefined}>{label}</button>
}

function Person({ person: p, onChange, onError }) {
  return (
    <li className="cm-builder">
      <Link to={`/u/${p.handle}`} aria-label={p.name} tabIndex={-1}><Avatar user={p} size={48} /></Link>
      <div className="cm-builder__info">
        <h3><Link to={`/u/${p.handle}`}>{p.name}</Link>{p.badge && <Medal badge={p.badge} small />}</h3>
        <p className="cm-meta">@{p.handle} · {p.level}</p>
        {(p.headline || p.bio) && <p>{p.headline || p.bio}</p>}
        {p.stack?.length > 0 && <ul className="cm-stack" aria-label="Stack">{p.stack.slice(0, 5).map((s) => <li key={s}>{s}</li>)}</ul>}
      </div>
      {p.mine ? <span className="cm-status">You</span> : (
        <div className="cm-builder__acts">
          <FollowButton person={p} onChange={onChange} onError={onError} />
          <Link to={`/messages/${p.handle}`} className="btn btn--light btn--sm" aria-label={`Message ${p.name}`}><MessageCircle size={16} aria-hidden="true" /> Message</Link>
        </div>
      )}
    </li>
  )
}

/** Who follows a member, or whom they follow. */
export function FollowList({ handle, kind }) {
  const { user } = useSession()
  const [data, setData] = useState(null)
  const [page, setPage] = useState(0)
  const [error, setError] = useState('')
  const load = useCallback(async (n) => {
    try {
      const res = await api(`/members/${handle}/${kind}?page=${n}`)
      setData((old) => ({ ...res, people: n ? [...old.people, ...res.people] : res.people }))
      setPage(n)
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }, [handle, kind])
  useEffect(() => { load(0) }, [load])
  const mine = user?.handle === handle
  const name = data?.person.name || `@${handle}`
  const none = kind === 'followers' ? `Nobody follows ${mine ? 'you' : name} yet.` : `${mine ? 'You do' : `${name} does`} not follow anyone yet.`
  return (
    <>
      <Head title={mine ? 'Your people' : name} back={`/u/${handle}`} />
      <nav className="cm-tabs" aria-label="Followers and following">
        {[['followers', 'Followers'], ['following', 'Following']].map(([id, label]) => <Link key={id} to={`/u/${handle}/${id}`} aria-current={kind === id ? 'page' : undefined}>{label}</Link>)}
      </nav>
      {error && <p className="cm-error" role="alert">{error}</p>}
      {data && (data.people.length || data.more ? <ul className="cm-builders">{data.people.map((p) => <Person key={p.handle} person={p} onError={setError} onChange={(now) => setData((d) => ({ ...d, people: d.people.map((x) => (x.handle === p.handle ? { ...x, ...now } : x)) }))} />)}</ul> : <p className="cm-empty">{none}</p>)}
      {data?.more && <p className="cm-empty"><button type="button" className="btn btn--light btn--sm" onClick={() => load(page + 1)}>Show more</button></p>}
    </>
  )
}

/** Members in a city or country. They are listed only if they added their city themselves. */
export default function Builders({ online }) {
  const { user } = useSession()
  const [place, choose] = usePlace()
  const [data, setData] = useState(null)
  const [page, setPage] = useState(0)
  const [error, setError] = useState('')
  const latest = useRef(0)
  const me = user?.handle
  const { country, city } = place || {}

  const load = useCallback(async (n) => {
    if (!country) return
    const id = ++latest.current
    try {
      const res = await api(`/builders?${new URLSearchParams({ country, city: city || '', page: n })}`)
      if (id !== latest.current) return
      setData((old) => (n && old ? { ...res, people: [...old.people, ...(res.people || []).filter((p) => !old.people.some((x) => x.handle === p.handle))] } : res))
      setPage(n)
      setError('')
    } catch (err) {
      if (id === latest.current) setError(err.message)
    }
  }, [country, city])
  useEffect(() => { load(0) }, [load, me, user?.city, user?.country])

  const showMe = async (body) => {
    try {
      setSession(await api('/me/place', { method: 'PUT', body }))
    } catch (err) {
      setError(err.message)
    }
  }
  const change = (handle) => (now) => setData((d) => ({ ...d, people: d.people.map((p) => (p.handle === handle ? { ...p, followed: now.followed } : p)) }))

  const where = city || (country && countryName(country))
  const others = (data?.cities || []).filter((c) => c.city && c.city !== city).slice(0, 8)
  const listed = user && user.country === country && (user.city || '') === (city || '')
  return (
    <>
      <Head title="Builders near you"><Link to="/nearby" className="cm-textbtn cm-head__end">Events</Link></Head>
      {online > 0 && <p className="cm-online"><i aria-hidden="true" />{online} {online === 1 ? 'builder' : 'builders'} online now</p>}
      <WherePicker place={place} onChoose={choose} />
      {error && <p className="cm-error" role="alert">{error}</p>}
      {data && (
        <>
          {data.total > 0 && <div className="cm-count">
            <p><strong>{data.total}</strong> {data.total === 1 ? 'builder' : 'builders'} in {where}</p>
            {city && <p className="cm-muted">{data.inCountry} in {countryName(country)}</p>}
          </div>}
          {user && city && !listed && (
            <div className="cm-note cm-note--act">
              <span><MapPin size={16} aria-hidden="true" /> {user.city ? `Your profile says ${user.city}.` : 'You are not listed yet. Add your city so builders here can find you.'}</span>
              <button type="button" className="btn btn--light btn--sm" onClick={() => showMe({ country, city })}>Show me in {city}</button>
            </div>
          )}
          {user && city && listed && <p className="cm-note cm-note--act"><span><MapPin size={16} aria-hidden="true" /> Everyone can see {city} on your profile.</span><button type="button" className="cm-textbtn" onClick={() => showMe({ country: '', city: '' })}>Remove</button></p>}
          {others.length > 0 && (
            <ul className="cm-stack cm-cities" aria-label="Other cities">{others.map((c) => <li key={c.city}><button type="button" onClick={() => choose({ country, city: c.city })}>{c.city} <b>{c.builders}</b></button></li>)}</ul>
          )}
          {data.people && <ul className="cm-builders">{data.people.map((p) => <Person key={p.handle} person={p} onChange={change(p.handle)} onError={setError} />)}</ul>}
          {data.more && <p className="cm-empty"><button type="button" className="btn btn--light btn--sm" onClick={() => load(page + 1)}>Show more</button></p>}
          {!data.total && <EmptyState icon={MapPin} title={where} to="/nearby" action="Explore events">Nobody has listed this location yet. Try another city or meet builders at a local event.</EmptyState>}
          {data.total > 0 && user === null && <p className="cm-empty"><Link to="/login" className="cm-textbtn">Sign in</Link> to see who they are, follow them and write to them.</p>}
        </>
      )}
    </>
  )
}
