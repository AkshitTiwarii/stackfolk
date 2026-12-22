/* eslint-disable react/prop-types */
import { CalendarDays, Globe2, Trophy } from 'lucide-react'
import { LightningBolt, TornMaskingTape } from 'trazo-stickers'
import Arrow from './Arrow'
import { useCountdown } from '../hooks/useCountdown'
import './EventSpotlight.css'

const PHASE_COPY = {
  upcoming: { pill: 'Applications open', clock: 'Kickoff in' },
  live: { pill: 'Live now', clock: 'Submissions close in' },
  ended: { pill: 'Wrapped', clock: '' },
}

const pad = (n) => String(n).padStart(2, '0')

export default function EventSpotlight({ event, onNavigate, headingLevel = 'h3' }) {
  const { phase, days, hours, minutes, seconds } = useCountdown(event.startsAt, event.endsAt)
  const copy = PHASE_COPY[phase]
  const Title = headingLevel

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

  return (
    <article className="spot">
      <div className="spot__glow" aria-hidden="true" />

      <a
        href={event.registerUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="spot__poster"
        aria-label={`Register for ${event.title} on Luma`}
      >
        <TornMaskingTape className="sticker spot__tape" size={92} rotate={-10} aria-hidden="true" />
        <img src={event.poster} alt={event.posterAlt} width="1290" height="1219" loading="lazy" decoding="async" />
      </a>

      <div className="spot__body">
        <div className="spot__meta">
          <span className={`spot__pill spot__pill--${phase}`}>
            {phase !== 'ended' && <span className="live-dot" />}
            {copy.pill}
          </span>
          <span className="spot__kind">{event.kind}</span>
        </div>

        <Title className="spot__title">
          {event.title}
          <LightningBolt className="spot__bolt" size={54} rotate={12} aria-hidden="true" />
        </Title>
        <p className="spot__tagline">{event.tagline}</p>

        {phase !== 'ended' && (
          <div className="spot__clock" role="timer" aria-label={`${copy.clock} ${days} days ${hours} hours ${minutes} minutes`}>
            <span className="spot__clock-label">{copy.clock}</span>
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

        <ul className="spot__facts">
          <li><CalendarDays size={16} strokeWidth={1.8} aria-hidden="true" />{event.dates}</li>
          <li><Globe2 size={16} strokeWidth={1.8} aria-hidden="true" />{event.format}</li>
          <li><Trophy size={16} strokeWidth={1.8} aria-hidden="true" />{event.prize} prize pool</li>
        </ul>

        <div className="spot__partners">
          <span className="spot__partners-label">Powered by</span>
          <span className="spot__partner spot__partner--main">{event.poweredBy}</span>
          <span className="spot__partners-label">Prize partners</span>
          {event.partners.map((name) => (
            <span key={name} className="spot__partner">{name}</span>
          ))}
        </div>

        <div className="spot__actions">
          <a href={event.registerUrl} target="_blank" rel="noopener noreferrer" className="btn btn--accent">
            {phase === 'ended' ? 'See it on Luma' : `Apply free on Luma`}
            <Arrow diagonal />
          </a>
          <a href={event.page} onClick={goPage} className="spot__link">
            Event details
            <Arrow />
          </a>
        </div>
      </div>
    </article>
  )
}
