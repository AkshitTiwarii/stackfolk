/* eslint-disable react/prop-types */
import { useState } from 'react'
import { api } from './api'

const EMPTY = { name: '', email: '', phone: '', organisation: '' }

/** Register someone by hand, for example at the door. Works for closed and full events too. */
export default function AddPerson({ events, eventId, onAdded, onClose }) {
  const [form, setForm] = useState(EMPTY)
  const [event, setEvent] = useState(eventId || events[0]?.id || '')
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  const bind = (name) => ({
    value: form[name],
    'aria-invalid': error?.field === name || undefined,
    onChange: (e) => setForm({ ...form, [name]: e.target.value }),
  })

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setNotice('')
    try {
      const { registration } = await api('/registrations', { method: 'POST', body: { ...form, event } })
      setForm(EMPTY)
      setNotice(`${registration.name} is registered. Code: ${registration.code}`)
      await onAdded()
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="adm-panel adm-add" onSubmit={submit}>
      <h2>Add a person</h2>
      <label className="adm-field">Event
        <select value={event} onChange={(e) => setEvent(e.target.value)}>{events.map((ev) => <option key={ev.id} value={ev.id}>{ev.title}</option>)}</select>
      </label>
      <div className="adm-row">
        <label className="adm-field">Full name<input {...bind('name')} required maxLength={80} autoFocus /></label>
        <label className="adm-field">Email<input {...bind('email')} type="email" required /></label>
        <label className="adm-field">Phone (optional)<input {...bind('phone')} type="tel" /></label>
        <label className="adm-field">College or company (optional)<input {...bind('organisation')} maxLength={120} /></label>
      </div>
      <p className="adm-muted">They are confirmed straight away, even if the event is closed or full. No email is sent.</p>
      {error && <p className="adm-error" role="alert">{error.message}</p>}
      <p role="status">{notice}</p>
      <div className="adm-upload">
        <button type="submit" className="btn btn--dark btn--sm" disabled={busy || !event}>{busy ? 'Adding' : 'Add person'}</button>
        <button type="button" className="adm-quiet" onClick={onClose}>Close</button>
      </div>
    </form>
  )
}
