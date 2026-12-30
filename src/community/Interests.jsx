/* eslint-disable react/prop-types */
import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import { useSession } from '../hooks/useSession'
import { api } from '../lib/api'
import { INTERESTS, MAX_INTERESTS } from '../lib/interests'
import Avatar from './Avatar'
import BuilderHover from './BuilderHoverCard'
import { FollowButton } from './Builders'
import Link from './Link'
import Tick from './Tick'

export function InterestPicker({ value, onChange }) {
  return (
    <fieldset className="cm-interests">
      <legend>What are you into? <small>Optional, up to {MAX_INTERESTS}</small></legend>
      <div>
        {Object.entries(INTERESTS).map(([id, label]) => {
          const on = value.includes(id)
          return (
            <label key={id} className={on ? 'is-on' : undefined}>
              <input type="checkbox" className="sr-only" checked={on} disabled={!on && value.length >= MAX_INTERESTS} onChange={() => onChange(on ? value.filter((x) => x !== id) : [...value, id])} />
              {on && <Check size={15} aria-hidden="true" />}{label}
            </label>
          )
        })}
      </div>
      <small>Not on your profile. We use it to suggest people to you, and you to them.</small>
    </fieldset>
  )
}

const why = (p) => {
  const names = p.shared.slice(0, 2).map((id) => INTERESTS[id]).join(', ')
  if (!names) return 'Also in your city'
  return `${p.sameCity ? 'In your city, into' : 'Also into'} ${names}`
}

/** People to follow, chosen by interests and city, with inline quick Follow. `fallback` shows when there are none. */
export function ForYou({ fallback = null }) {
  const { user } = useSession()
  const [people, setPeople] = useState([])
  const [err, setErr] = useState('')
  const taste = user ? `${user.handle} ${user.interests} ${user.city}` : ''
  useEffect(() => {
    if (!taste) return setPeople([])
    let on = true
    api('/me/suggested').then((res) => on && setPeople(res.people), () => {}) // the page works without it
    return () => { on = false }
  }, [taste])

  if (!people.length) return fallback
  return (
    <section className="cm-panel">
      <h2>People for you</h2>
      <ul>{people.map((p) => (
        <li key={p.handle} className="cm-personrow">
          <BuilderHover handle={p.handle} user={p}>
            <Link to={`/u/${p.handle}`} className="cm-person">
              <Avatar user={p} size={34} />
              <span><b>{p.name}<Tick user={p} size={15} /></b><span className="cm-why">{why(p)}</span></span>
            </Link>
          </BuilderHover>
          <FollowButton
            person={p}
            onChange={(now) => setPeople((list) => list.map((x) => (x.handle === p.handle ? { ...x, ...now } : x)))}
            onError={setErr}
          />
        </li>
      ))}</ul>
      {err && <p className="cm-error" role="alert">{err}</p>}
    </section>
  )
}
