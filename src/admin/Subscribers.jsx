import { useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import { api } from './api'

const day = (iso) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', dateStyle: 'medium' }).format(new Date(iso))

export default function Subscribers() {
  const [list, setList] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api('/subscribers').then((res) => setList(res.subscribers), (err) => setError(err.message))
  }, [])

  return (
    <>
      <div className="adm-head">
        <h1>Newsletter</h1>
        <a href="/api/admin/subscribers.csv" className="btn btn--light btn--sm" download><Download size={17} aria-hidden="true" /> Download CSV</a>
      </div>
      {error && <p className="adm-error" role="alert">{error}</p>}
      {list?.length > 0 && (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead><tr><th>Email</th><th>Joined</th></tr></thead>
            <tbody>{list.map((s) => <tr key={s.email}><td>{s.email}</td><td>{day(s.createdAt)}</td></tr>)}</tbody>
          </table>
        </div>
      )}
      {list?.length === 0 && <p className="adm-empty">Nobody has signed up yet. The form is at the bottom of the home page.</p>}
    </>
  )
}
