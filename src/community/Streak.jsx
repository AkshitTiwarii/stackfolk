/* eslint-disable react/prop-types */
import { useCallback, useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { toast } from 'sonner'
import { Award, Check, ChevronDown, ChevronUp, Flame, GitBranch, RefreshCw, Sparkles, Unlink } from 'lucide-react'
import { setSession } from '../hooks/useSession'
import { api } from '../lib/api'
import Link from './Link'
import RollingNumber from './RollingNumber'

const MORPH_SPRING = { type: 'spring', visualDuration: 0.2, bounce: 0.15 }

const BADGES = [3, 7, 30, 100, 365]
const DAY = 86_400_000
const key = (time) => new Date(time).toISOString().slice(0, 10)
const nice = (day, options) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options }).format(new Date(day))
const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`
const level = (n) => (n > 4 ? 4 : n > 2 ? 3 : n)

/** Streak numbers and active days (posts, replies, AND GitHub pushes/PRs). */
export function useActivity(handle) {
  const [data, setData] = useState(null)
  const reload = useCallback(() => {
    if (handle) api(`/members/${handle}/activity`).then(setData, () => {}) // the page works without it
  }, [handle])
  useEffect(() => reload(), [reload])
  return [data, reload]
}

/** Compact streak widget for the right sidebar. Auto-collapses into a slim bar once today counts. */
export function StreakCard({ data, onDraftCommit }) {
  const [expanded, setExpanded] = useState(false)
  if (!data) return null
  const active = new Set(data.days.map((d) => d.day))
  const done = active.has(data.today)
  const today = Date.parse(data.today)
  const monday = today - ((new Date(today).getUTCDay() + 6) % 7) * DAY

  if (done && !expanded) {
    return (
      <motion.section layout transition={MORPH_SPRING} className="cm-panel cm-streakbar" aria-label="Your streak">
        <button type="button" className="cm-streakbar__btn" onClick={() => setExpanded(true)} aria-expanded={false} aria-label="Expand streak">
          <Flame size={15} aria-hidden="true" className="is-lit" />
          <strong><RollingNumber value={data.current} />d{data.github ? ` · @${data.github.username}` : ' streak'}</strong>
          <ChevronDown size={14} aria-hidden="true" className="cm-streakbar__chev" />
        </button>
        {data.github?.latestCommit && onDraftCommit && (
          <motion.button
            whileTap={{ scale: 0.97 }}
            type="button"
            className="cm-commitdraft"
            onClick={() => onDraftCommit(data.github.latestCommit)}
            title="Turn your latest commit into a Shipped post"
          >
            <GitBranch size={12} aria-hidden="true" /> Draft from commit
          </motion.button>
        )}
      </motion.section>
    )
  }

  return (
    <motion.section layout transition={MORPH_SPRING} className="cm-panel cm-week cm-week--side" aria-label="Your streak">
      <div className={`cm-week__now ${done ? 'is-lit' : ''}`}>
        <Flame size={22} aria-hidden="true" />
        <p>
          <strong><RollingNumber value={data.current} />-day streak</strong>
          {done ? 'Today counts. Keep shipping.' : data.current ? 'Post, reply, or push code today.' : 'Start one with a post or commit.'}
        </p>
        {done && (
          <button type="button" className="cm-act cm-collapsebtn" onClick={() => setExpanded(false)} aria-label="Collapse streak" title="Collapse">
            <ChevronUp size={15} aria-hidden="true" />
          </button>
        )}
      </div>
      <ol>
        {Array.from({ length: 7 }, (_, i) => key(monday + i * DAY)).map((day) => {
          const on = active.has(day)
          return (
            <li key={day} className={`${on ? 'is-on' : ''} ${day === data.today ? 'is-today' : ''}`}>
              <span aria-hidden="true">{on ? <Check size={12} strokeWidth={3} /> : ''}</span>
              <small aria-hidden="true">{nice(day, { weekday: 'narrow' })}</small>
              <span className="sr-only">{nice(day, { weekday: 'long' })}: {on ? 'active' : 'not active'}</span>
            </li>
          )
        })}
      </ol>
      <div className="cm-week__foot">
        <Link to="/me/streak" className="cm-week__more">
          {data.github ? `@${data.github.username} synced` : 'Sync GitHub'}
        </Link>
        {data.github?.latestCommit && onDraftCommit && (
          <motion.button whileTap={{ scale: 0.97 }} type="button" className="cm-commitdraft" onClick={() => onDraftCommit(data.github.latestCommit)}>
            <Sparkles size={12} aria-hidden="true" /> Draft update
          </motion.button>
        )}
      </div>
    </motion.section>
  )
}

function GitHubSyncBox({ github, onSynced }) {
  const [username, setUsername] = useState(github?.username || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')

  const connect = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    setNote('')
    try {
      const res = await api('/me/github', { method: 'PUT', body: { username } })
      setSession({ user: res.user })
      const msg = res.github
        ? `Synced ${res.github.totalContributions ? `${res.github.totalContributions.toLocaleString()} contributions` : `${res.github.commitDays} active day(s)`} from @${res.github.username}`
        : 'GitHub disconnected'
      setNote(msg)
      toast.success(msg)
      onSynced?.()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const refresh = async () => {
    setBusy(true)
    setError('')
    setNote('')
    try {
      const res = await api('/me/github/sync', { method: 'POST' })
      const msg = `Synced ${res.github.totalContributions ? `${res.github.totalContributions.toLocaleString()} contributions` : `${res.github.commitDays} active day(s)`} from GitHub`
      setNote(msg)
      toast.success(msg)
      onSynced?.()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const disconnect = async () => {
    setBusy(true)
    setError('')
    try {
      const res = await api('/me/github', { method: 'PUT', body: { username: '' } })
      setSession({ user: res.user })
      setUsername('')
      setNote('GitHub disconnected.')
      onSynced?.()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="cm-panel cm-ghsync">
      <div className="cm-ghsync__head">
        <h3><GitBranch size={17} aria-hidden="true" /> GitHub-synced streaks</h3>
        {github && (
          <div className="cm-ghsync__acts">
            <button type="button" className="btn btn--light btn--sm" onClick={refresh} disabled={busy}>
              <RefreshCw size={14} aria-hidden="true" /> Sync
            </button>
            <button type="button" className="cm-act" onClick={disconnect} disabled={busy} aria-label="Disconnect GitHub" title="Disconnect GitHub">
              <Unlink size={16} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
      <p className="cm-muted">Pushing commits or opening/merging PRs automatically counts toward your streak—no filler posts needed.</p>
      {!github ? (
        <form onSubmit={connect} className="cm-ghsync__form">
          <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="GitHub username (e.g. torvalds)" required />
          <button type="submit" className="btn btn--accent btn--sm" disabled={busy}>{busy ? 'Syncing…' : 'Connect'}</button>
        </form>
      ) : (
        <div className="cm-ghsync__status">
          <span>
            Connected as <b>@{github.username}</b>
            {github.totalContributions > 0 ? ` · ${github.totalContributions.toLocaleString()} contributions` : ''}
            {' · '}{github.commitDays} active day(s) this year
          </span>
          {github.latestCommit && (
            <p className="cm-meta">Latest: <a href={github.latestCommit.url} target="_blank" rel="noopener noreferrer">{github.latestCommit.repo}</a> — {github.latestCommit.message}</p>
          )}
        </div>
      )}
      {note && <p className="cm-plus" role="status">{note}</p>}
      {error && <p className="cm-error" role="alert">{error}</p>}
    </section>
  )
}

function Calendar({ data }) {
  const [picked, setPicked] = useState(null)
  const counts = new Map(data.days.map((d) => [d.day, d.posts]))
  const end = Date.parse(data.today)
  const start = end - (52 * 7 + new Date(end).getUTCDay()) * DAY // a Sunday, so every column is a week
  const cells = Array.from({ length: Math.round((end - start) / DAY) + 1 }, (_, i) => key(start + i * DAY))
  const months = []
  cells.filter((_, i) => i % 7 === 0).forEach((day, week, weeks) => {
    if (day.slice(0, 7) !== weeks[week - 1]?.slice(0, 7) && week < 51 && (week === 0 ? weeks[3].slice(0, 7) === day.slice(0, 7) : true)) months.push([week, nice(day, { month: 'short' })])
  })
  const active = cells.filter((d) => counts.has(d)).length
  const pick = (e) => setPicked(e.target.dataset.day || null)
  const posts = counts.get(picked) || 0
  const toEnd = useCallback((el) => { if (el) el.scrollLeft = el.scrollWidth }, [])

  return (
    <div className="cm-cal">
      <div className="cm-cal__scroll" ref={toEnd}>
        <div className="cm-cal__months" aria-hidden="true">{months.map(([week, name]) => <span key={week} style={{ gridColumnStart: week + 1 }}>{name}</span>)}</div>
        <div className="cm-cal__grid" role="img" aria-label={`Active on ${days(active)} in the last year`} onPointerOver={pick} onPointerLeave={() => setPicked(null)} onClick={pick}>
          {cells.map((day) => <i key={day} data-day={day} data-level={level(counts.get(day) || 0)} className={day === picked ? 'is-picked' : undefined} />)}
        </div>
      </div>
      <div className="cm-cal__foot">
        <span>{picked ? `${nice(picked, { dateStyle: 'medium' })}: ${posts || 'no'} ${posts === 1 ? 'contribution' : 'contributions'}` : `${days(active)} active in the last year`}</span>
        <span className="cm-cal__key" aria-hidden="true">Less{[0, 1, 2, 3, 4].map((n) => <i key={n} data-level={n} />)}More</span>
      </div>
    </div>
  )
}

export default function Streak({ data, badges = false, onReload }) {
  const [live, setLive] = useState(data)
  useEffect(() => { setLive(data) }, [data])
  if (!live) return null
  const next = BADGES.find((n) => n > live.longest)
  return (
    <>
      <dl className="cm-numbers">
        <div><dt>Current streak</dt><dd><Flame size={22} aria-hidden="true" className={live.current ? 'is-lit' : ''} />{days(live.current)}</dd></div>
        <div><dt>Longest streak</dt><dd>{days(live.longest)}</dd></div>
        <div><dt>Active days</dt><dd>{live.total}</dd></div>
      </dl>
      <Calendar data={live} />
      {badges && (
        <GitHubSyncBox
          github={live.github}
          onSynced={onReload}
        />
      )}
      {(badges || live.longest >= BADGES[0]) && (
        <ul className="cm-badges" aria-label="Badges">
          {BADGES.filter((n) => badges || n <= live.longest).map((n) => (
            <li key={n} className={n <= live.longest ? 'is-won' : ''}><Award size={17} aria-hidden="true" />{n} days{n > live.longest && <span className="sr-only"> (not earned yet)</span>}</li>
          ))}
        </ul>
      )}
      {badges && <p className="cm-muted">Every day with a post, reply, or synced GitHub push/PR counts (IST).{next && ` Your next badge is at ${next} days in a row.`}</p>}
    </>
  )
}
