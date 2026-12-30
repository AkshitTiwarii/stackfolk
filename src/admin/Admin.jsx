/* eslint-disable react/prop-types */
import { useCallback, useEffect, useState } from 'react'
import { Building2, CalendarDays, ExternalLink, Gift, House, LogOut, Mail, MessagesSquare, PanelsTopLeft, Users } from 'lucide-react'
import { api } from './api'
import Communities from './Communities'
import Community from './Community'
import EventEditor from './EventEditor'
import EventList from './EventList'
import Home from './Home'
import Registrations from './Registrations'
import Rewards from './Rewards'
import Site from './Site'
import Subscribers from './Subscribers'
import './Admin.css'

const TABS = [
  { id: 'home', label: 'Home', Icon: House },
  { id: 'events', label: 'Events', Icon: CalendarDays },
  { id: 'registrations', label: 'Registrations', Icon: Users },
  { id: 'rewards', label: 'Rewards', Icon: Gift },
  { id: 'community', label: 'Members', Icon: MessagesSquare },
  { id: 'communities', label: 'Communities', Icon: Building2 },
  { id: 'subscribers', label: 'Newsletter', Icon: Mail },
  { id: 'site', label: 'Site', Icon: PanelsTopLeft },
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
        <h1>Admin <em className="mark">dashboard</em></h1>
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
  const [tab, sub, extra] = useHash()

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

  const current = TABS.some((t) => t.id === tab) ? tab : 'home'
  const editing = current === 'events' && sub ? data.events.find((ev) => ev.id === sub) : null
  const { totals } = data

  return (
    <div className="adm">
      <header className="adm-top">
        <div className="adm-top__in">
          <a href="#home" aria-label="Dashboard home">
            <img src="/logo-dark.png" alt="" className="adm-logo adm-logo--light" />
            <img src="/logo-light.png" alt="" className="adm-logo adm-logo--dark" />
          </a>
          <nav className="adm-tabs" aria-label="Dashboard">
            {TABS.map(({ id, label, Icon }) => (
              <a key={id} href={`#${id}`} aria-current={current === id ? 'page' : undefined}>
                <Icon size={17} aria-hidden="true" />{label}
                {id === 'registrations' && totals.pending > 0 && <span className="adm-badge" title="Waiting for approval">{totals.pending}</span>}
                {id === 'community' && totals.reports + (totals.chatReports || 0) > 0 && <span className="adm-badge" title="Reports">{totals.reports + (totals.chatReports || 0)}</span>}
                {id === 'rewards' && totals.orders > 0 && <span className="adm-badge" title="Orders to send">{totals.orders}</span>}
                {id === 'communities' && totals.communities > 0 && <span className="adm-badge" title="Waiting for approval">{totals.communities}</span>}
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
        {current === 'home' && <Home events={data.events} totals={totals} onChanged={refresh} />}
        {current === 'events' && !sub && <EventList events={data.events} />}
        {current === 'events' && sub && (editing || sub === 'new') && (
          <EventEditor key={sub} event={editing} onSaved={refresh} />
        )}
        {current === 'events' && sub && !editing && sub !== 'new' && (
          <p className="adm-empty">That event no longer exists. <a href="#events">Back to events</a></p>
        )}
        {current === 'registrations' && <Registrations key={`${sub}/${extra}`} events={data.events} eventId={sub || ''} initialStatus={extra || ''} onChanged={refresh} />}
        {current === 'rewards' && <Rewards sub={sub} events={data.events} orders={totals.orders} onChanged={refresh} />}
        {current === 'community' && <Community onChanged={refresh} />}
        {current === 'communities' && <Communities onChanged={refresh} />}
        {current === 'subscribers' && <Subscribers onChanged={refresh} />}
        {current === 'site' && <Site sectionId={sub} />}
      </main>
    </div>
  )
}
