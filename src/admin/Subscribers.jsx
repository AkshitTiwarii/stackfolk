/* eslint-disable react/prop-types */
import { useEffect, useState } from 'react'
import { Download, Search, Trash2 } from 'lucide-react'
import { api } from './api'

const day = (iso) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', dateStyle: 'medium' }).format(new Date(iso))

export default function Subscribers({ onChanged }) {
  const [list, setList] = useState(null)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const shown = list?.filter((s) => s.email.includes(search.trim().toLowerCase()))

  useEffect(() => {
    api('/subscribers').then((res) => setList(res.subscribers), (err) => setError(err.message))
  }, [])

  const remove = async (email) => {
    if (!window.confirm(`Take ${email} off the newsletter list?`)) return
    setError('')
    try {
      await api(`/subscribers?email=${encodeURIComponent(email)}`, { method: 'DELETE' })
      setList((l) => l.filter((s) => s.email !== email))
      onChanged()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <>
      <div className="adm-head">
        <h1>Newsletter</h1>
        <a href="/api/admin/subscribers.csv" className="btn btn--light btn--sm" download><Download size={17} aria-hidden="true" /> Download CSV</a>
      </div>
      {error && <p className="adm-error" role="alert">{error}</p>}
      {list?.length > 0 && (
        <div className="adm-filters">
          <label className="adm-search">
            <Search size={18} aria-hidden="true" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Email address" aria-label="Search the newsletter list" />
          </label>
        </div>
      )}
      {shown?.length > 0 && (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead><tr><th>Email</th><th>Joined</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {shown.map((s) => (
                <tr key={s.email}>
                  <td>{s.email}</td><td>{day(s.createdAt)}</td>
                  <td className="adm-table__end"><button type="button" className="adm-icon" onClick={() => remove(s.email)} aria-label={`Remove ${s.email}`}><Trash2 size={17} aria-hidden="true" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {list?.length > 0 && !shown.length && <p className="adm-empty">No address matches.</p>}
      {list?.length === 0 && <p className="adm-empty">Nobody has signed up yet. The form is at the bottom of the home page.</p>}
    </>
  )
}
