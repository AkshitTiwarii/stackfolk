/* eslint-disable react/prop-types */
import { useCallback, useEffect, useState } from 'react'
import { Ban, Check, X } from 'lucide-react'
import { countryName } from '../lib/places'
import { api, when } from './api'

const LABEL = { pending: 'Waiting', approved: 'Approved', rejected: 'Rejected', suspended: 'Paused' }

/** Communities that members registered. Each one is approved here before it has a public page. */
export default function Communities({ onChanged }) {
  const [list, setList] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(() => api('/communities').then((res) => setList(res.communities), (err) => setError(err.message)), [])
  useEffect(() => { load() }, [load])

  const decide = async (c, status) => {
    let note = ''
    if (status !== 'approved') {
      note = window.prompt(`Why? ${c.card.name} sees this note.`, c.note)
      if (note === null) return
    }
    setError('')
    try {
      await api(`/communities/${c.id}`, { method: 'PATCH', body: { status, note } })
      await Promise.all([load(), onChanged()])
    } catch (err) {
      setError(err.message)
    }
  }

  const row = (c) => {
    const { card } = c
    const button = (status, label, Icon) => <button type="button" className="adm-checkin" onClick={() => decide(c, status)} aria-label={`${label} ${card.name}`}><Icon size={16} aria-hidden="true" /> {label}</button>
    return (
      <li key={c.id}>
        <div>
          {card.status === 'approved' ? <a href={`/c/${card.slug}`} target="_blank" rel="noopener noreferrer" className="adm-strong">{card.name}</a> : <span className="adm-strong">{card.name}</span>} <span className="adm-pill">{LABEL[card.status]}</span>
          <p>{card.tagline}</p>
          <p>{[card.city, countryName(card.country)].filter(Boolean).join(', ')} · {card.members} {card.members === 1 ? 'member' : 'members'} · {when(c.createdAt)}</p>
          {c.owner && <p>By {c.owner.name} (@{c.owner.handle}), <a href={`mailto:${c.email}`}>{c.email}</a></p>}
          {c.about && <div className="adm-note">{c.about}</div>}
          {c.links.map((l) => <p key={l}><a href={l} target="_blank" rel="noopener noreferrer nofollow">{l}</a></p>)}
          {c.note && <p>Your note: {c.note}</p>}
        </div>
        {card.status !== 'approved' && button('approved', 'Approve', Check)}
        {card.status === 'pending' && button('rejected', 'Reject', X)}
        {card.status === 'approved' && button('suspended', 'Pause', Ban)}
      </li>
    )
  }
  const waiting = list?.filter((c) => c.card.status === 'pending') || []
  const rest = list?.filter((c) => c.card.status !== 'pending') || []

  return (
    <>
      <div className="adm-head"><h1>Communities</h1></div>
      {error && <p className="adm-error" role="alert">{error}</p>}
      <section className="adm-panel adm-add">
        <h2>Waiting for your approval</h2>
        <p className="adm-muted">After you approve one, its owner can publish events without asking you again.</p>
        {list && !waiting.length && <p>Nobody is waiting.</p>}
        <ul>{waiting.map(row)}</ul>
      </section>
      {rest.length > 0 && <section className="adm-panel adm-add"><h2>All communities</h2><ul>{rest.map(row)}</ul></section>}
    </>
  )
}
