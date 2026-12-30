/* eslint-disable react/prop-types */
import { useCallback, useEffect, useState } from 'react'
import { ArrowUpRight, CalendarDays, CheckCircle2, Clock, Send, ShieldCheck, Trophy, Users } from 'lucide-react'
import { events as staticEvents, eventStatus } from '../data/events'
import { useSession } from '../hooks/useSession'
import { api } from '../lib/api'
import Composer from './Composer'
import Link from './Link'
import { Head } from './Pages'
import PostCard from './PostCard'
import { keep, useStore } from './store'

export function countdownLabel(startsAt, endsAt) {
  const now = Date.now()
  const start = startsAt ? new Date(startsAt).getTime() : 0
  const end = endsAt ? new Date(endsAt).getTime() : 0
  if (end && now > end) return 'Ended'
  if (start && now >= start && (!end || now <= end)) return 'Live now'
  if (!start) return 'Upcoming'
  const diff = start - now
  const days = Math.floor(diff / 86_400_000)
  const hours = Math.floor((diff % 86_400_000) / 3_600_000)
  if (days >= 2) return `Starts in ${days}d`
  if (days === 1) return `Starts in 1d ${hours}h`
  if (hours >= 1) return `Starts in ${hours}h`
  const mins = Math.max(1, Math.floor(diff / 60_000))
  return `Starts in ${mins}m`
}

const TABS = [
  ['feed', 'Feed'],
  ['teams', 'Find Team'],
  ['rules', 'Rules & Prizes'],
  ['submit', 'Submission'],
]

export default function EventHub({ slug }) {
  useStore()
  const { user } = useSession()
  const [hub, setHub] = useState(null)
  const [tab, setTab] = useState('feed')
  const [error, setError] = useState('')

  const fallback = staticEvents.find((e) => e.id === slug || e.slug === slug)

  const load = useCallback(async () => {
    try {
      const res = await api(`/events/${slug}/hub`)
      keep(res.posts || [])
      keep(res.teams || [])
      setHub(res)
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }, [slug])

  useEffect(() => {
    load()
  }, [load])

  const ev = hub?.event || fallback
  const details = hub?.details
  const status = ev ? eventStatus(ev) : 'upcoming'
  const cd = ev ? countdownLabel(ev.startsAt, ev.endsAt) : ''
  const title = ev?.title || slug.replace(/-/g, ' ')

  return (
    <div className="cm-hubpage">
      <Head title={`${title} Hub`} back="/feed" />

      <section className="cm-hubhero">
        {ev?.image && <img src={ev.image} alt={ev.alt || title} className="cm-hubhero__bg" />}
        <div className="cm-hubhero__glass">
          <div className="cm-hubhero__badges">
            <span className={`cm-countdown is-${status}`}>
              <Clock size={12} aria-hidden="true" /> {cd || status}
            </span>
            {details?.prizePool && (
              <span className="cm-prizepill">
                <Trophy size={12} aria-hidden="true" /> {details.prizePool} pool
              </span>
            )}
            {hub?.participants > 0 && (
              <span className="cm-meta">
                <Users size={13} aria-hidden="true" /> {hub.participants} registered
              </span>
            )}
          </div>
          <h2>{title}</h2>
          {ev?.tagline && <p>{ev.tagline}</p>}
          <div className="cm-hubhero__meta">
            {ev?.date && <span><CalendarDays size={14} aria-hidden="true" /> {ev.date}</span>}
            {ev?.registerUrl && (
              <a href={ev.registerUrl} target="_blank" rel="noopener noreferrer" className="btn btn--accent btn--sm">
                Register <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </section>

      <div className="cm-tabs cm-tabs--feed" role="tablist" aria-label="Event hub sections">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} aria-pressed={tab === id} onClick={() => setTab(id)}>
            {label}
            {id === 'teams' && hub?.teams?.length > 0 && <span className="cm-tabcount">{hub.teams.length}</span>}
          </button>
        ))}
      </div>

      {error && <p className="cm-error" role="alert">{error}</p>}

      {tab === 'feed' && (
        <>
          <Composer
            eventSlug={slug}
            onPosted={() => load()}
          />
          {hub?.posts?.length > 0
            ? hub.posts.map((p) => <PostCard key={p.id} post={p} />)
            : hub && <p className="cm-empty">No updates in {title} yet. Share your idea or WIP build above.</p>}
        </>
      )}

      {tab === 'teams' && (
        <>
          <Composer
            eventSlug={slug}
            defaultKind="team"
            onPosted={() => load()}
          />
          {hub?.teams?.length > 0
            ? hub.teams.map((p) => <PostCard key={p.id} post={p} />)
            : hub && <p className="cm-empty">No team posts for {title} yet. Post the roles you need to start a squad.</p>}
        </>
      )}

      {tab === 'rules' && details && (
        <div className="cm-hubinfo">
          {details.prizes?.length > 0 && (
            <section className="cm-panel">
              <h3><Trophy size={17} aria-hidden="true" /> Prizes</h3>
              <ul className="cm-prizelist">
                {details.prizes.map((pr) => (
                  <li key={pr.place}><b>{pr.place}</b><span>{pr.reward}</span></li>
                ))}
              </ul>
            </section>
          )}
          {details.tracks?.length > 0 && (
            <section className="cm-panel">
              <h3>Tracks</h3>
              <ul className="cm-stack">{details.tracks.map((t) => <li key={t}>{t}</li>)}</ul>
            </section>
          )}
          {details.timeline?.length > 0 && (
            <section className="cm-panel">
              <h3><CalendarDays size={17} aria-hidden="true" /> Sprint Schedule</h3>
              <ol className="cm-timeline">
                {details.timeline.map((step) => (
                  <li key={step.label}><span className="cm-meta">{step.date}</span><b>{step.label}</b></li>
                ))}
              </ol>
            </section>
          )}
          <section className="cm-panel">
            <h3><ShieldCheck size={17} aria-hidden="true" /> Rules</h3>
            <ul className="cm-rules">
              {details.rules.map((r) => <li key={r}>{r}</li>)}
            </ul>
          </section>
        </div>
      )}

      {tab === 'submit' && (
        <div className="cm-hubinfo">
          <section className="cm-panel cm-submitcard">
            <h3><Send size={17} aria-hidden="true" /> Submission Tracker</h3>
            {hub?.registration ? (
              <>
                <p className="cm-submitcard__ok">
                  <CheckCircle2 size={18} aria-hidden="true" />
                  <span>Registered · Status: <b>{hub.registration.status}</b> · Entry code <code>{hub.registration.code}</code></span>
                </p>
                {hub.registration.project ? (
                  <p className="cm-muted">Project submitted: <b>{hub.registration.project.title || 'Draft saved'}</b></p>
                ) : (
                  <p className="cm-muted">Ready to submit? Manage your project link and demo video from your Dashboard.</p>
                )}
                <Link to="/me" className="btn btn--accent btn--sm">Manage submission in Dashboard</Link>
              </>
            ) : (
              <>
                <p className="cm-muted">
                  {user
                    ? `You haven't linked a registration for ${title} yet. Register on the event page or claim your entry code in Dashboard.`
                    : `Sign in to track your registration and submit your ${title} project.`}
                </p>
                <div className="cm-submitcard__acts">
                  {ev?.registerUrl && (
                    <a href={ev.registerUrl} target="_blank" rel="noopener noreferrer" className="btn btn--accent btn--sm">
                      Register for {title} <ArrowUpRight size={15} aria-hidden="true" />
                    </a>
                  )}
                  <Link to={user ? '/me' : '/login'} className="btn btn--light btn--sm">
                    {user ? 'Claim entry code' : 'Sign in'}
                  </Link>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
