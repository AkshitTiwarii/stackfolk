/* eslint-disable react/prop-types */
import { useCallback, useEffect, useState } from 'react'
import { Award, Check, Flame } from 'lucide-react'
import { api } from '../lib/api'
import Link from './Link'

const BADGES = [3, 7, 30, 100, 365]
const DAY = 86_400_000
const key = (time) => new Date(time).toISOString().slice(0, 10)
const nice = (day, options) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options }).format(new Date(day))
const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`
const level = (n) => (n > 4 ? 4 : n > 2 ? 3 : n)

/** Streak numbers and active days. Call `reload` after a new post. */
export function useActivity(handle) {
  const [data, setData] = useState(null)
  const reload = useCallback(() => {
    if (handle) api(`/members/${handle}/activity`).then(setData, () => {}) // the page works without it
  }, [handle])
  useEffect(() => reload(), [reload])
  return [data, reload]
}

/** This week in the feed: which days count, and what to do today. */
export function StreakCard({ data }) {
  if (!data) return null
  const active = new Set(data.days.map((d) => d.day))
  const done = active.has(data.today)
  const today = Date.parse(data.today)
  const monday = today - ((new Date(today).getUTCDay() + 6) % 7) * DAY
  return (
    <section className="cm-week" aria-label="Your streak">
      <div className={`cm-week__now ${done ? 'is-lit' : ''}`}>
        <Flame size={34} aria-hidden="true" />
        <p><strong>{data.current}-day streak</strong>{done ? 'Today counts. See you tomorrow.' : data.current ? 'Post or reply today to keep it.' : 'Post or reply today to start one.'}</p>
      </div>
      <ol>
        {Array.from({ length: 7 }, (_, i) => key(monday + i * DAY)).map((day) => {
          const on = active.has(day)
          return (
            <li key={day} className={`${on ? 'is-on' : ''} ${day === data.today ? 'is-today' : ''}`}>
              <span aria-hidden="true">{on ? <Check size={15} strokeWidth={3} /> : ''}</span>
              <small aria-hidden="true">{nice(day, { weekday: 'short' })}</small>
              <span className="sr-only">{nice(day, { weekday: 'long' })}: {on ? 'active' : 'not active'}</span>
            </li>
          )
        })}
      </ol>
      <Link to="/me/streak" className="cm-week__more">Calendar and badges</Link>
    </section>
  )
}

function Calendar({ data }) {
  const [picked, setPicked] = useState(null)
  const counts = new Map(data.days.map((d) => [d.day, d.posts]))
  const end = Date.parse(data.today)
  const start = end - (52 * 7 + new Date(end).getUTCDay()) * DAY // a Sunday, so every column is a week
  const cells = Array.from({ length: Math.round((end - start) / DAY) + 1 }, (_, i) => key(start + i * DAY))
  // Name a month at the first week that starts in it, unless the last name is too close
  const months = []
  cells.filter((_, i) => i % 7 === 0).forEach((day, week, weeks) => {
    if (day.slice(0, 7) !== weeks[week - 1]?.slice(0, 7) && week < 51 && (week === 0 ? weeks[3].slice(0, 7) === day.slice(0, 7) : true)) months.push([week, nice(day, { month: 'short' })])
  })
  const active = cells.filter((d) => counts.has(d)).length
  const pick = (e) => setPicked(e.target.dataset.day || null)
  const posts = counts.get(picked) || 0
  // Start at today when the year does not fit on the screen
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
        <span>{picked ? `${nice(picked, { dateStyle: 'medium' })}: ${posts || 'no'} ${posts === 1 ? 'post' : 'posts'}` : `${days(active)} active in the last year`}</span>
        <span className="cm-cal__key" aria-hidden="true">Less{[0, 1, 2, 3, 4].map((n) => <i key={n} data-level={n} />)}More</span>
      </div>
    </div>
  )
}

export default function Streak({ data, badges = false }) {
  if (!data) return null
  const next = BADGES.find((n) => n > data.longest)
  return (
    <>
      <dl className="cm-numbers">
        <div><dt>Current streak</dt><dd><Flame size={22} aria-hidden="true" className={data.current ? 'is-lit' : ''} />{days(data.current)}</dd></div>
        <div><dt>Longest streak</dt><dd>{days(data.longest)}</dd></div>
        <div><dt>Active days</dt><dd>{data.total}</dd></div>
      </dl>
      <Calendar data={data} />
      {(badges || data.longest >= BADGES[0]) && (
        <ul className="cm-badges" aria-label="Badges">
          {BADGES.filter((n) => badges || n <= data.longest).map((n) => (
            <li key={n} className={n <= data.longest ? 'is-won' : ''}><Award size={17} aria-hidden="true" />{n} days{n > data.longest && <span className="sr-only"> (not earned yet)</span>}</li>
          ))}
        </ul>
      )}
      {badges && <p className="cm-muted">Every day with a post or a reply counts, from midnight to midnight in India.{next && ` Your next badge is at ${next} days in a row.`}</p>}
    </>
  )
}
