/* eslint-disable react/prop-types */
import { useCallback, useEffect, useState } from 'react'
import { CalendarDays, ExternalLink, LogOut, Mail, Users } from 'lucide-react'
import { api } from './api'
import EventEditor from './EventEditor'
import EventList from './EventList'
import Registrations from './Registrations'
import Subscribers from './Subscribers'
import './Admin.css'

const TABS = [
  { id: 'events', label: 'Events', Icon: CalendarDays },
  { id: 'registrations', label: 'Registrations', Icon: Users },
  { id: 'subscribers', label: 'Newsletter', Icon: Mail },
]

/** The address after #, split up: "#events/123" becomes ["events", "123"]. */
function useHash() {
  const read = () => window.location.hash.slice(1).split('/')
  const [parts, setParts] = useState(read)
  useEffect(() => {
    const onChange = () => {
      setParts(read())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return parts
}

function SignIn({ onDone }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api('/login', { method: 'POST', body: { password } })
      onDone()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <main className="adm-signin">
      <form onSubmit={submit} className="adm-signin__card">
        <img src="/logo-dark.png" alt="Stackfolk" className="adm-logo adm-logo--light" />
        <img src="/logo-light.png" alt="" className="adm-logo adm-logo--dark" />
        <h1>Dashboard</h1>
        <label className="adm-field">
          Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus autoComplete="current-password" />
        </label>
        {error && <p className="adm-error" role="alert">{error}</p>}
        <button type="submit" className="btn btn--dark" disabled={busy}>{busy ? 'Signing in' : 'Sign in'}</button>
      </form>
    </main>
  )
}

export default function Admin() {
  const [state, setState] = useState('loading') // loading | out | in | error
  const [data, setData] = useState({ events: [], totals: {} })
  const [error, setError] = useState('')
  const [tab, sub] = useHash()

  const refresh = useCallback(async () => {
    try {
      setData(await api('/overview'))
      setState('in')
    } catch (err) {
      if (err.status === 401) setState('out')
      else {
        setError(err.message)
        setState((s) => (s === 'in' ? s : 'error'))
      }
    }
  }, [])

  useEffect(() => {
    document.title = 'Dashboard | Stackfolk'
    document.querySelector('meta[name="robots"]')?.setAttribute('content', 'noindex')
    refresh()
    const out = () => setState('out')
    window.addEventListener('admin:signed-out', out)
    return () => window.removeEventListener('admin:signed-out', out)
  }, [refresh])

  if (state === 'loading') return <main className="adm-signin" aria-busy="true" />
  if (state === 'out') return <SignIn onDone={refresh} />
  if (state === 'error') {
    return (
      <main className="adm-signin">
        <div className="adm-signin__card">
          <h1>The dashboard is not ready</h1>
          <p>{error}</p>
          <button type="button" className="btn btn--dark" onClick={refresh}>Try again</button>
        </div>
      </main>
    )
  }

  const signOut = async () => {
    await api('/logout', { method: 'POST' }).catch(() => {})
    setState('out')
  }

  const current = TABS.some((t) => t.id === tab) ? tab : 'events'
  const editing = current === 'events' && sub ? data.events.find((ev) => ev.id === sub) : null
  const { totals } = data

  return (
    <div className="adm">
      <header className="adm-top">
        <div className="adm-top__in">
          <a href="#events" aria-label="Dashboard home">
            <img src="/logo-dark.png" alt="" className="adm-logo adm-logo--light" />
            <img src="/logo-light.png" alt="" className="adm-logo adm-logo--dark" />
          </a>
          <nav className="adm-tabs" aria-label="Dashboard">
            {TABS.map(({ id, label, Icon }) => (
              <a key={id} href={`#${id}`} aria-current={current === id ? 'page' : undefined}>
                <Icon size={17} aria-hidden="true" />{label}
                {id === 'registrations' && totals.pending > 0 && <span className="adm-badge" title="Waiting for approval">{totals.pending}</span>}
              </a>
            ))}
          </nav>
          <div className="adm-top__end">
            <a href="/events" target="_blank" rel="noopener noreferrer" className="adm-quiet"><ExternalLink size={16} aria-hidden="true" /><span>View site</span></a>
            <button type="button" className="adm-quiet" onClick={signOut}><LogOut size={16} aria-hidden="true" /><span>Sign out</span></button>
          </div>
        </div>
      </header>

      <main className="adm-main">
        {current === 'events' && !sub && <EventList events={data.events} totals={totals} />}
        {current === 'events' && sub && (editing || sub === 'new') && (
          <EventEditor key={sub} event={editing} onSaved={refresh} />
        )}
        {current === 'events' && sub && !editing && sub !== 'new' && (
          <p className="adm-empty">That event no longer exists. <a href="#events">Back to events</a></p>
        )}
        {current === 'registrations' && <Registrations key={sub || 'all'} events={data.events} eventId={sub || ''} onChanged={refresh} />}
        {current === 'subscribers' && <Subscribers />}
      </main>
    </div>
  )
}
