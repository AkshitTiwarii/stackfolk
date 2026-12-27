/* eslint-disable react/prop-types */
import { useCallback, useEffect, useState } from 'react'
import { Check, Plus, X } from 'lucide-react'
import { eventStatus } from '../data/events'
import { api, when } from './api'

export default function Home({ events, totals, onChanged }) {
  const [waiting, setWaiting] = useState(null)
  const [latest, setLatest] = useState(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const [a, b] = await Promise.all([api('/registrations?status=pending'), api('/registrations')])
      setWaiting(a)
      setLatest(b.registrations.slice(0, 6))
    } catch (err) {
      setError(err.message)
    }
  }, [])
  useEffect(() => { load() }, [load])

  const decide = async (reg, status) => {
    setBusy(reg.id)
    setError('')
    try {
      await api(`/registrations/${reg.id}`, { method: 'PATCH', body: { status } })
      await Promise.all([load(), onChanged()])
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  const coming = events.filter((ev) => eventStatus(ev) !== 'past')

  return (
    <>
      <div className="adm-head">
        <h1>Home</h1>
        <a href="#events/new" className="btn btn--dark btn--sm"><Plus size={17} aria-hidden="true" /> New event</a>
      </div>

      <dl className="adm-totals">
        <div><dt>Registrations</dt><dd>{totals.registrations}</dd></div>
        <div><dt>Last 7 days</dt><dd>{totals.week}</dd></div>
        <div><dt>Waiting for approval</dt><dd>{totals.pending}</dd></div>
        <div><dt>Newsletter sign-ups</dt><dd>{totals.subscribers}</dd></div>
      </dl>
      {error && <p className="adm-error" role="alert">{error}</p>}

      <div className="adm-home">
        <section className="adm-panel adm-panel--wide">
          <h2>Waiting for your approval</h2>
          {waiting?.total === 0 && <p className="adm-muted">Nobody is waiting.</p>}
          <ul>
            {waiting?.registrations.slice(0, 8).map((reg) => (
              <li key={reg.id} aria-busy={busy === reg.id}>
                <div><span className="adm-strong">{reg.name}</span><p>{[reg.event, reg.organisation, reg.email].filter(Boolean).join(' · ')}</p></div>
                <button type="button" className="adm-checkin" disabled={Boolean(busy)} onClick={() => decide(reg, 'confirmed')} aria-label={`Approve ${reg.name}`}><Check size={16} aria-hidden="true" /> Approve</button>
                <button type="button" className="adm-checkin" disabled={Boolean(busy)} onClick={() => decide(reg, 'rejected')} aria-label={`Reject ${reg.name}`}><X size={16} aria-hidden="true" /> Reject</button>
              </li>
            ))}
          </ul>
          {waiting?.total > 8 && <a href="#registrations//pending" className="adm-link">See all {waiting.total}</a>}
        </section>

        <section className="adm-panel">
          <h2>Live and coming up</h2>
          {!coming.length && <p className="adm-muted">No events planned. <a href="#events/new" className="adm-link">Add one</a></p>}
          <ul>
            {coming.map((ev) => (
              <li key={ev.id}>
                <div><a href={`#events/${ev.id}`} className="adm-strong">{ev.title}</a><p>{ev.date}{ev.published ? '' : ' · Hidden'}</p></div>
                {(ev.registration === 'form' || ev.total > 0) && <a href={`#registrations/${ev.id}`} className="adm-link">{ev.taken}{ev.capacity ? ` of ${ev.capacity}` : ''} registered</a>}
              </li>
            ))}
          </ul>
        </section>

        <section className="adm-panel">
          <h2>Latest registrations</h2>
          {latest?.length === 0 && <p className="adm-muted">Nobody has signed up yet.</p>}
          <ul>
            {latest?.map((reg) => <li key={reg.id}><div><span className="adm-strong">{reg.name}</span><p>{reg.event}</p></div><span className="adm-muted">{when(reg.createdAt)}</span></li>)}
          </ul>
        </section>
      </div>
    </>
  )
}
