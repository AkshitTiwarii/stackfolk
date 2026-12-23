/* eslint-disable react/prop-types */
import { CalendarDays, Gift, Globe2, MapPin, Trophy } from 'lucide-react'
import { LightningBolt, SparkleFour, TornMaskingTape } from 'trazo-stickers'
import Arrow from './Arrow'
import { useCountdown } from '../hooks/useCountdown'
import './EventSpotlight.css'

const FACT_ICONS = { calendar: CalendarDays, globe: Globe2, trophy: Trophy, pin: MapPin, gift: Gift }

const pad = (n) => String(n).padStart(2, '0')

export default function EventSpotlight({ event, onNavigate, headingLevel = 'h3', flip = false, index = 0 }) {
  const { phase, days, hours, minutes, seconds } = useCountdown(event.startsAt, event.endsAt)
  const Title = headingLevel
  const Sticker = index % 2 ? SparkleFour : LightningBolt

  const pill = phase === 'live' ? 'Live now' : phase === 'ended' ? 'Wrapped' : event.openLabel || 'Upcoming'
  const clockLabel = phase === 'upcoming' ? 'Kicks off in' : 'Closes in'
  const showClock = event.showClock && phase !== 'ended'

  const goPage = (e) => {
    if (!onNavigate) return
    e.preventDefault()
    onNavigate(event.page)
  }

  const units = [
    [days, 'Days'],
    [pad(hours), 'Hrs'],
    [pad(minutes), 'Min'],
    [pad(seconds), 'Sec'],
  ]

  const [posterW, posterH] = event.posterSize || [1200, 1200]

  return (
    <article className={`spot ${flip ? 'spot--flip' : ''}`}>
      <a
        href={event.registerUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="spot__poster"
        aria-label={`${event.registerLabel || 'Register'}: ${event.title}`}
      >
        <TornMaskingTape className="sticker spot__tape" size={92} rotate={flip ? 10 : -10} aria-hidden="true" />
        <img src={event.poster} alt={event.posterAlt} width={posterW} height={posterH} loading="lazy" decoding="async" />
      </a>

      <div className="spot__body">
        <div className="spot__meta">
          <span className={`spot__pill spot__pill--${phase}`}>
            {phase !== 'ended' && <span className="live-dot" />}
            {pill}
          </span>
          <span className="spot__kind">{event.kind}</span>
        </div>

        <Title className="spot__title">
          {event.title}
          <Sticker className="spot__bolt" size={54} rotate={12} aria-hidden="true" />
        </Title>
        <p className="spot__tagline">{event.tagline}</p>

        {showClock && (
          <div className="spot__clock" role="timer" aria-label={`${clockLabel} ${days} days ${hours} hours ${minutes} minutes`}>
            <span className="spot__clock-label">{clockLabel}</span>
            <div className="spot__units" aria-hidden="true">
              {units.map(([value, label]) => (
                <div key={label} className="spot__unit">
                  <span className="spot__unit-num">{value}</span>
                  <span className="spot__unit-label">{label}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {event.topics && (
          <div className="spot__topics">
            {event.topics.map((t) => (
              <span key={t} className="spot__topic">{t}</span>
            ))}
          </div>
        )}

        <ul className="spot__facts">
          {event.facts.map(({ icon, text }) => {
            const Icon = FACT_ICONS[icon] || CalendarDays
            return (
              <li key={text}>
                <Icon size={16} strokeWidth={1.8} aria-hidden="true" />
                {text}
              </li>
            )
          })}
        </ul>

        <div className="spot__partners">
          {event.partnerGroups.map((group) => (
            <span key={group.label} className="spot__group">
              <span className="spot__partners-label">{group.label}</span>
              {group.names.map((name) => (
                <span key={name} className={`spot__partner ${group.highlight ? 'spot__partner--main' : ''}`}>{name}</span>
              ))}
            </span>
          ))}
        </div>

        <div className="spot__actions">
          <a href={event.registerUrl} target="_blank" rel="noopener noreferrer" className="btn btn--accent">
            {phase === 'ended' ? 'See it on Luma' : event.registerLabel || 'Register'}
            <Arrow diagonal />
          </a>
          {event.page && (
            <a href={event.page} onClick={goPage} className="spot__link">
              Event details
              <Arrow />
            </a>
          )}
        </div>
      </div>
    </article>
  )
}
