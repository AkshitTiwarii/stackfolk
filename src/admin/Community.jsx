/* eslint-disable react/prop-types */
import { Fragment, useCallback, useEffect, useState } from 'react'
import { Ban, Check, KeyRound, Search, Trash2 } from 'lucide-react'
import { eventPlace } from '../data/events'
import { api, when } from './api'

/** Which events a member registered for, and which they came to. */
function MemberEvents({ id }) {
  const [list, setList] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => { api(`/members/${id}/events`).then((res) => setList(res.registrations), (err) => setError(err.message)) }, [id])
  if (error) return <p className="adm-error" role="alert">{error}</p>
  return <ul className="adm-history">{list?.map((r) => <li key={r.id}><span className="adm-strong">{r.event}</span> {[r.date, eventPlace(r, true)].filter(Boolean).join(', ')} <span className="adm-pill">{r.checkedIn ? 'Attended' : r.status}</span></li>)}</ul>
}

export default function Community({ onChanged }) {
  const [data, setData] = useState(null)
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [open, setOpen] = useState('')

  const load = useCallback(async () => {
    try {
      setData(await api(`/community?q=${encodeURIComponent(search)}`))
    } catch (err) {
      setError(err.message)
    }
  }, [search])
  useEffect(() => {
    const timer = setTimeout(load, 250)
    return () => clearTimeout(timer)
  }, [load])

  const run = async (question, path, options, done) => {
    if (question && !window.confirm(question)) return
    setError('')
    setNotice('')
    try {
      const res = await api(path, options)
      setNotice(done?.(res) || '')
      await Promise.all([load(), onChanged()])
    } catch (err) {
      setError(err.message)
    }
  }
  const block = (id, name, blocked) => run(
    blocked ? `Block ${name}? They are signed out and their posts are hidden.` : `Unblock ${name}? Their posts show again.`,
    `/members/${id}`, { method: 'PATCH', body: { blocked } },
  )

  return (
    <>
      <div className="adm-head"><h1>Members</h1></div>
      {error && <p className="adm-error" role="alert">{error}</p>}
      {notice && <p className="adm-panel adm-add" role="status">{notice}</p>}

      <section className="adm-panel adm-add">
        <h2>Reported posts</h2>
        {data?.reported.length === 0 && <p className="adm-muted">Nothing is reported.</p>}
        <ul>
          {data?.reported.map((p) => (
            <li key={p.id}>
              <div>
                <span className="adm-strong">{p.author.name}</span> <span className="adm-muted">@{p.author.handle} · {when(p.createdAt)} · {p.reports} {p.reports === 1 ? 'report' : 'reports'}</span>
                <div className="adm-note">{p.text}</div>
                {p.image && <a href={p.image} target="_blank" rel="noopener noreferrer"><img src={p.image} alt="Photo in this post" className="adm-thumb adm-thumb--lg" /></a>}
                {p.reasons?.map((r, i) => <p key={i}>Reason: {r}</p>)}
              </div>
              <button type="button" className="adm-checkin" onClick={() => run('', `/posts/${p.id}/reports`, { method: 'DELETE' })}><Check size={16} aria-hidden="true" /> Keep</button>
              <button type="button" className="adm-checkin" onClick={() => run('Delete this post? This cannot be undone.', `/posts/${p.id}`, { method: 'DELETE' })}><Trash2 size={16} aria-hidden="true" /> Delete post</button>
              {!p.blocked && <button type="button" className="adm-checkin" onClick={() => block(p.authorId, p.author.name, true)}><Ban size={16} aria-hidden="true" /> Block person</button>}
            </li>
          ))}
        </ul>
      </section>

      {data?.chats?.length > 0 && (
        <section className="adm-panel adm-add">
          <h2>Reported messages</h2>
          <p className="adm-muted">You only see what a member sent in. Other messages stay private.</p>
          <ul>
            {data.chats.map((c) => (
              <li key={c.id}>
                <div>
                  <span className="adm-strong">{c.about.name}</span> <span className="adm-muted">@{c.about.handle}, reported by @{c.by.handle}{c.place && ` in ${c.place}`}, {when(c.createdAt)}</span>
                  {c.reason && <p>Reason: {c.reason}</p>}
                  <div className="adm-note">{c.lines.map((l, i) => <div key={i}>{l.theirs ? c.about.name : c.by.name}: {l.text}{l.photo && <> <a href={`/api/admin/reported-photos/${l.photo}`} target="_blank" rel="noreferrer">See photo</a></>}</div>)}</div>
                </div>
                <button type="button" className="adm-checkin" onClick={() => run('', `/message-reports/${c.id}`, { method: 'DELETE' })}><Check size={16} aria-hidden="true" /> Done</button>
                {!c.blocked && <button type="button" className="adm-checkin" onClick={() => block(c.aboutId, c.about.name, true)}><Ban size={16} aria-hidden="true" /> Block person</button>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="adm-filters">
        <label className="adm-search">
          <Search size={18} aria-hidden="true" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, username or email" aria-label="Search members" />
        </label>
      </div>
      {data?.members.length > 0 && (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead><tr><th>Member</th><th>Email</th><th>Joined</th><th>Events attended</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {data.members.map((m) => (
                <Fragment key={m.id}>
                <tr>
                  <td><a href={`/u/${m.handle}`} target="_blank" rel="noopener noreferrer" className="adm-strong">{m.name}</a>{m.blocked && <> <span className="adm-pill">Blocked</span></>}<p>@{m.handle}</p></td>
                  <td>{m.email}</td>
                  <td>{when(m.createdAt)}</td>
                  <td>{m.registered ? <button type="button" className="adm-checkin" aria-expanded={open === m.id} onClick={() => setOpen(open === m.id ? '' : m.id)}>{m.attended} of {m.registered}</button> : <span className="adm-muted">None</span>}</td>
                  <td className="adm-table__end">
                    <button type="button" className="adm-checkin" onClick={() => run(
                      `Make a new password for ${m.name}? The old one stops working. First make sure the request came from ${m.email}.`,
                      `/members/${m.id}/password`, { method: 'POST' },
                      ({ password }) => `New password for ${m.name}: ${password} (send it to ${m.email}; it is shown only once)`,
                    )}><KeyRound size={16} aria-hidden="true" /> New password</button>{' '}
                    <button type="button" className="adm-checkin" onClick={() => block(m.id, m.name, !m.blocked)}><Ban size={16} aria-hidden="true" /> {m.blocked ? 'Unblock' : 'Block'}</button>
                  </td>
                </tr>
                {open === m.id && <tr><td colSpan={5}><MemberEvents id={m.id} /></td></tr>}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data?.members.length === 0 && <p className="adm-empty">{search ? 'Nobody matches.' : 'Nobody has made an account yet.'}</p>}
      {data?.total > data?.members.length && <p className="adm-muted">Showing the newest {data.members.length} of {data.total}. Search to find the others.</p>}
    </>
  )
}
