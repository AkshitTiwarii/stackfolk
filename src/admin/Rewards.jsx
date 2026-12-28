/* eslint-disable react/prop-types */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import qrcode from 'qrcode-generator'
import { ArrowLeft, Maximize, Plus, QrCode, Trash2 } from 'lucide-react'
import { eventStatus } from '../data/events'
import { api, when } from './api'
import Shop from './Shop'

/** A form for one thing at a time, with the message for the field that is wrong. */
export function useFields(initial) {
  const [form, setForm] = useState(initial)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const set = (patch) => { setForm((f) => ({ ...f, ...patch })); setError(null) }
  return {
    form, set, error, busy,
    bind: (name) => ({ value: form[name], 'aria-invalid': error?.field === name || undefined, onChange: (e) => set({ [name]: e.target.value }) }),
    check: (name) => ({ type: 'checkbox', checked: form[name], onChange: (e) => set({ [name]: e.target.checked }) }),
    run: async (work) => {
      setBusy(true)
      setError(null)
      try {
        await work()
      } catch (err) {
        setError(err)
      } finally {
        setBusy(false)
      }
    },
  }
}

const NEW = { sponsor: '', title: '', details: '', link: '', code: '', unique: false, expires: '', active: true, codes: '' }

function VoucherForm({ reward, eventId, onSaved, onClose }) {
  const { form, set, error, busy, bind, check, run } = useFields({ ...NEW, ...reward, codes: '' })
  const save = (e) => {
    e.preventDefault()
    run(async () => onSaved(await api(reward ? `/rewards/${reward.id}` : `/events/${eventId}/rewards`, { method: reward ? 'PUT' : 'POST', body: form })))
  }
  return (
    <form className="adm-panel adm-add" onSubmit={save}>
      <h2>{reward ? 'Edit voucher' : 'New voucher'}</h2>
      <div className="adm-row">
        <label className="adm-field">Sponsor<input {...bind('sponsor')} required maxLength={80} /></label>
        <label className="adm-field">What they give<input {...bind('title')} required maxLength={100} placeholder="$50 in credits" /></label>
      </div>
      <label className="adm-field">How to use it<textarea {...bind('details')} rows={2} maxLength={600} /></label>
      <div className="adm-choices" role="radiogroup" aria-label="Kind of code">
        {[[false, 'One code for everyone', 'Or no code, only a link.'], [true, 'A different code for each person', 'Paste a list. Each person gets the next free one.']].map(([value, label, help]) => (
          <label key={label} className={form.unique === value ? 'is-on' : ''}><input type="radio" name="unique" checked={form.unique === value} onChange={() => set({ unique: value })} /><span><strong>{label}</strong>{help}</span></label>
        ))}
      </div>
      {form.unique
        ? <label className="adm-field">{reward ? 'Add more codes, one on each line' : 'Codes, one on each line'}<textarea {...bind('codes')} rows={5} spellCheck={false} /></label>
        : <label className="adm-field">Code<input {...bind('code')} maxLength={200} spellCheck={false} /></label>}
      <div className="adm-row">
        <label className="adm-field">Link<input {...bind('link')} type="url" maxLength={300} placeholder="https://" /></label>
        <label className="adm-field">Use by<input {...bind('expires')} type="date" /></label>
      </div>
      <label className="adm-check"><input {...check('active')} /> Give this voucher to people who scan</label>
      {error && <p className="adm-error" role="alert">{error.message}</p>}
      <div className="adm-upload"><button type="submit" className="btn btn--dark btn--sm" disabled={busy}>{busy ? 'Saving' : 'Save voucher'}</button><button type="button" className="adm-quiet" onClick={onClose}>Cancel</button></div>
    </form>
  )
}

function Qr({ url }) {
  const image = useMemo(() => {
    const qr = qrcode(0, 'M')
    qr.addData(url)
    qr.make()
    const n = qr.getModuleCount()
    let d = ''
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`
    return { n, d }
  }, [url])
  return <svg viewBox={`-4 -4 ${image.n + 8} ${image.n + 8}`} role="img" aria-label="QR code for check-in" shapeRendering="crispEdges"><rect x="-4" y="-4" width="100%" height="100%" fill="#fff" /><path d={image.d} fill="#000" /></svg>
}

function EventRewards({ id }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState('') // id, "new" or nothing
  const screen = useRef(null)
  const load = useCallback(() => api(`/events/${id}/rewards`).then((res) => { setData(res); setError('') }, (err) => setError(err.message)), [id])
  useEffect(() => { load() }, [load])

  // The code changes every minute; each one works for 15 minutes
  const open = data?.open
  useEffect(() => {
    if (!open) return
    const timer = setInterval(load, 30_000)
    return () => clearInterval(timer)
  }, [open, load])

  const run = async (path, options) => {
    setError('')
    try {
      const res = await api(path, options)
      if (res.rewards) setData(res)
      else await load()
    } catch (err) {
      setError(err.message)
    }
  }
  if (!data) return error ? <p className="adm-error" role="alert">{error}</p> : null
  const { event: ev, rewards } = data
  const local = /^(localhost|127\.)/.test(window.location.hostname)
  const saved = (res) => { setData(res); setEditing('') }

  return (
    <>
      <div className="adm-head"><div><a href="#rewards" className="adm-back"><ArrowLeft size={16} aria-hidden="true" /> Rewards</a><h1>{ev.title}</h1></div></div>
      {error && <p className="adm-error" role="alert">{error}</p>}

      <section className="adm-panel adm-add">
        <h2>QR code for the venue</h2>
        <p className="adm-muted">Show it on a screen at the event. People scan it with their phone and sign in. That checks them in and gives them {ev.coins} coins and the vouchers below. {ev.onlineRound ? 'Only people you marked as selected get in.' : 'Only people with a confirmed registration get in.'}</p>
        {ev.registration !== 'form' && <p>People who registered on another site are not on your list. Add them under <a href={`#registrations/${ev.id}`} className="adm-link">Registrations</a> first, and give them their entry code.</p>}
        {data.open ? (
          <>
            <div className="adm-qr" ref={screen}>
              <Qr url={window.location.origin + data.path} />
              <strong>Scan to check in</strong>
              <span>{ev.title}</span>
            </div>
            <p>{ev.checkedIn} checked in. Open until {when(data.until)}. The code keeps changing, so show it live and do not print it.</p>
            {local && <p className="adm-error">This is your own computer, so phones cannot open this code. It works on the live site.</p>}
            <div className="adm-upload">
              <button type="button" className="btn btn--dark btn--sm" onClick={() => screen.current?.requestFullscreen?.()}><Maximize size={16} aria-hidden="true" /> Full screen</button>
              <button type="button" className="btn btn--light btn--sm" onClick={() => run(`/events/${id}/scanner`, { method: 'POST', body: { open: false } })}>Close the code</button>
            </div>
          </>
        ) : <div className="adm-upload"><button type="button" className="btn btn--accent" onClick={() => run(`/events/${id}/scanner`, { method: 'POST', body: { open: true } })}><QrCode size={18} aria-hidden="true" /> Release the QR code</button></div>}
      </section>

      {editing === 'new'
        ? <VoucherForm eventId={id} onSaved={saved} onClose={() => setEditing('')} />
        : <div className="adm-head"><h2>Sponsor vouchers</h2><button type="button" className="btn btn--dark btn--sm" onClick={() => setEditing('new')}><Plus size={17} aria-hidden="true" /> Add voucher</button></div>}
      {!rewards.length && editing !== 'new' && <p className="adm-empty">No vouchers yet. People who scan still get their coins.</p>}
      {rewards.map((w) => (editing === w.id ? <VoucherForm key={w.id} reward={w} onSaved={saved} onClose={() => setEditing('')} /> : (
        <section key={w.id} className="adm-panel adm-voucher">
          <div>
            <span className="adm-strong">{w.sponsor}: {w.title}</span>{!w.active && <> <span className="adm-pill">Off</span></>}
            <p className="adm-muted">{w.unique ? `${w.given} given, ${w.left} codes left` : `${w.given} given, code ${w.code || 'not needed'}`}{w.expires && `, use by ${w.expires}`}</p>
          </div>
          <button type="button" className="adm-checkin" onClick={() => setEditing(w.id)} aria-label={`Edit the voucher from ${w.sponsor}`}>Edit</button>
          {w.given === 0 && <button type="button" className="adm-icon" onClick={() => window.confirm(`Delete the voucher from ${w.sponsor}?`) && run(`/rewards/${w.id}`, { method: 'DELETE' })} aria-label={`Delete the voucher from ${w.sponsor}`}><Trash2 size={17} aria-hidden="true" /></button>}
        </section>
      )))}
    </>
  )
}

export default function Rewards({ sub, events, orders, onChanged }) {
  if (sub === 'shop') return <Shop onChanged={onChanged} />
  if (sub) return <EventRewards key={sub} id={sub} />
  const list = [...events].sort((a, b) => (eventStatus(a) === 'past') - (eventStatus(b) === 'past'))
  return (
    <>
      <div className="adm-head"><h1>Rewards</h1><a href="#rewards/shop" className="btn btn--dark btn--sm">Shop and orders{orders > 0 && ` (${orders})`}</a></div>
      <p className="adm-muted adm-add">Choose an event to add its sponsor vouchers and release the QR code.</p>
      <div className="adm-table-wrap"><table className="adm-table">
        <thead><tr><th>Event</th><th>Date</th><th>Coins</th><th>Checked in</th><th><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>{list.map((ev) => (
          <tr key={ev.id}><td><a href={`#rewards/${ev.id}`} className="adm-strong">{ev.title}</a><p>{ev.host}</p></td><td>{ev.date || 'No date'}</td><td>{ev.coins}</td><td>{ev.checkedIn} of {ev.taken}</td>
            <td className="adm-table__end"><a href={`#rewards/${ev.id}`} className="btn btn--light btn--sm" aria-label={`Vouchers and QR code of ${ev.title}`}>Vouchers and QR</a></td></tr>
        ))}</tbody>
      </table></div>
    </>
  )
}
