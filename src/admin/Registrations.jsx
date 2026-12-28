/* eslint-disable react/prop-types */
import { useCallback, useEffect, useState } from 'react'
import { Check, Download, Search, Trash2, UserPlus } from 'lucide-react'
import AddPerson from './AddPerson'
import { api, when } from './api'

const STATUSES = [['pending', 'Waiting'], ['confirmed', 'Confirmed'], ['rejected', 'Rejected'], ['cancelled', 'Cancelled']]

export default function Registrations({ events, eventId, initialStatus, onChanged }) {
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [status, setStatus] = useState(initialStatus)
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [chosen, setChosen] = useState([])
  const [adding, setAdding] = useState(false)

  // Search once typing pauses
  useEffect(() => {
    const id = setTimeout(() => {
      setQ(search.trim())
      setPage(1)
    }, 250)
    return () => clearTimeout(id)
  }, [search])

  const params = new URLSearchParams(Object.entries({ event: eventId, status, q }).filter(([, v]) => v)).toString()

  const load = useCallback(() => api(`/registrations?${params}&page=${page}`), [params, page])

  useEffect(() => {
    let stale = false
    load().then(
      (res) => { if (!stale) { setData(res); setChosen([]); setError('') } },
      (err) => { if (!stale) setError(err.message) },
    )
    return () => { stale = true }
  }, [load])

  const send = async (id, path, options) => {
    setBusy(id)
    setError('')
    try {
      if (path !== null) await api(`/registrations${path}`, options)
      const next = await load()
      // Removing the last row of the last page: step back one
      if (page > next.pages) setPage(next.pages)
      setData(next)
      setChosen([])
      onChanged()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  const change = (reg, options) => send(reg.id, `/${reg.id}`, options)

  const changeChosen = (next, label) => {
    const people = chosen.length === 1 ? '1 person' : `${chosen.length} people`
    if (next && window.confirm(`Set ${people} to “${label}”?`)) send('all', '', { method: 'PATCH', body: { ids: chosen, status: next } })
  }
  const all = data?.registrations.map((r) => r.id) || []

  const remove = (reg) => {
    if (window.confirm(`Delete ${reg.name}’s registration and details? This cannot be undone.`)) change(reg, { method: 'DELETE' })
  }

  return (
    <>
      <div className="adm-head">
        <h1>Registrations</h1>
        <div className="adm-upload">
          <a href={`/api/admin/registrations.csv?${params}`} className="btn btn--light btn--sm" download><Download size={17} aria-hidden="true" /> Download CSV</a>
          <button type="button" className="btn btn--dark btn--sm" onClick={() => setAdding(true)}><UserPlus size={17} aria-hidden="true" /> Add person</button>
        </div>
      </div>

      {adding && <AddPerson events={events} eventId={eventId} onAdded={() => send('all', null)} onClose={() => setAdding(false)} />}

      <div className="adm-filters">
        <label className="adm-search">
          <Search size={18} aria-hidden="true" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, email, phone or code" aria-label="Search registrations" />
        </label>
        <select value={eventId} onChange={(e) => { window.location.hash = e.target.value ? `#registrations/${e.target.value}` : '#registrations' }} aria-label="Event">
          <option value="">All events</option>
          {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.title} ({ev.total})</option>)}
        </select>
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }} aria-label="Status">
          <option value="">Any status</option>
          {STATUSES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </div>

      {error && <p className="adm-error" role="alert">{error}</p>}

      {chosen.length > 0 && (
        <div className="adm-bulk" role="group" aria-label="Change the chosen registrations">
          <strong>{chosen.length} chosen</strong>
          {STATUSES.filter(([id]) => id !== 'pending').map(([id, label]) => (
            <button key={id} type="button" className="btn btn--light btn--sm" disabled={Boolean(busy)} onClick={() => changeChosen(id, label)}>{{ confirmed: 'Approve', rejected: 'Reject', cancelled: 'Cancel' }[id]}</button>
          ))}
          {data.registrations.some((r) => r.onlineRound && chosen.includes(r.id)) && <button type="button" className="btn btn--light btn--sm" disabled={Boolean(busy)} onClick={() => send('all', '', { method: 'PATCH', body: { ids: chosen, selected: true } })}>Select for the venue</button>}
          <button type="button" className="adm-quiet" onClick={() => setChosen([])}>Clear</button>
        </div>
      )}

      {data && data.registrations.length > 0 && (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead><tr><th className="adm-pick"><input type="checkbox" aria-label="Choose everyone on this page" checked={chosen.length === all.length} onChange={(e) => setChosen(e.target.checked ? all : [])} /></th><th>Person</th><th>Details</th><th>Event</th><th>Status</th><th>Check-in</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {data.registrations.map((reg) => (
                <tr key={reg.id} aria-busy={busy === reg.id || (busy === 'all' && chosen.includes(reg.id))}>
                  <td className="adm-pick"><input type="checkbox" aria-label={`Choose ${reg.name}`} checked={chosen.includes(reg.id)} onChange={(e) => setChosen(e.target.checked ? [...chosen, reg.id] : chosen.filter((id) => id !== reg.id))} /></td>
                  <td>
                    <span className="adm-strong">{reg.name}</span>
                    <p><a href={`mailto:${reg.email}`}>{reg.email}</a></p>
                    {reg.phone && <p><a href={`tel:${reg.phone.replace(/[^\d+]/g, '')}`}>{reg.phone}</a></p>}
                  </td>
                  <td className="adm-details">
                    {reg.organisation && <p>{reg.organisation}</p>}
                    {Object.entries(reg.answers || {}).map(([k, v]) => <p key={k}>{k}: {v}</p>)}
                    {reg.link && <p><a href={reg.link} target="_blank" rel="noopener noreferrer nofollow">{reg.link.replace(/^https?:\/\/(www\.)?/, '')}</a></p>}
                    {reg.project && <p>Built: {reg.project.title} {[reg.project.repo, reg.project.demo].filter(Boolean).map((l) => <a key={l} href={l} target="_blank" rel="noopener noreferrer nofollow">{l.replace(/^https:\/\/(www\.)?/, '')} </a>)}</p>}
                    {reg.note && <p className="adm-note">{reg.note}</p>}
                  </td>
                  <td>{reg.event}<p>{reg.code}</p><p>{when(reg.createdAt)}</p></td>
                  <td>
                    <select
                      className={`adm-status adm-status--${reg.status}`}
                      value={reg.status}
                      disabled={busy === reg.id}
                      aria-label={`Status of ${reg.name}`}
                      onChange={(e) => change(reg, { method: 'PATCH', body: { status: e.target.value } })}
                    >
                      {STATUSES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                    </select>
                    {reg.onlineRound && reg.status === 'confirmed' && <p><button type="button" className={`adm-checkin ${reg.selected ? 'is-on' : ''}`} aria-pressed={reg.selected} disabled={busy === reg.id} onClick={() => change(reg, { method: 'PATCH', body: { selected: !reg.selected } })}>{reg.selected ? 'Selected' : 'Select for the venue'}</button></p>}
                  </td>
                  <td>
                    {reg.checkedInAt || reg.status === 'confirmed' ? (
                      <button
                        type="button"
                        className={`adm-checkin ${reg.checkedInAt ? 'is-on' : ''}`}
                        aria-pressed={Boolean(reg.checkedInAt)}
                        disabled={busy === reg.id}
                        onClick={() => change(reg, { method: 'PATCH', body: { checkedIn: !reg.checkedInAt } })}
                      >
                        <Check size={16} strokeWidth={2.4} aria-hidden="true" /> {reg.checkedInAt ? 'Checked in' : 'Check in'}
                      </button>
                    ) : null}
                  </td>
                  <td className="adm-table__end">
                    <button type="button" className="adm-icon" onClick={() => remove(reg)} disabled={busy === reg.id} aria-label={`Delete ${reg.name}`}><Trash2 size={17} aria-hidden="true" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && !data.registrations.length && (
        <p className="adm-empty">{q || status ? 'Nobody matches these filters.' : 'No registrations yet. They show up here as soon as someone signs up.'}</p>
      )}

      {data && data.total > 0 && (
        <div className="adm-pages">
          <span>{data.total} {data.total === 1 ? 'registration' : 'registrations'}</span>
          {data.pages > 1 && (
            <div>
              <button type="button" className="btn btn--light btn--sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
              <span>Page {data.page} of {data.pages}</span>
              <button type="button" className="btn btn--light btn--sm" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          )}
        </div>
      )}
    </>
  )
}
