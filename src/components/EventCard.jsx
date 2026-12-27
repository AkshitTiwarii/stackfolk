/* eslint-disable react/prop-types */
import { CalendarDays, MapPin } from 'lucide-react'
import Arrow from './Arrow'
import { eventPage, eventPlace, eventStatus, registerTarget } from '../data/events'
import './EventCard.css'

const STATUS = { live: 'Live now', upcoming: 'Upcoming', past: 'Past' }

export default function EventCard({ event: ev, onNavigate }) {
  const status = eventStatus(ev)
  const target = registerTarget(ev)
  const page = eventPage(ev)
  const go = (path) => (e) => {
    e.preventDefault()
    const [to, hash] = path.split('#')
    onNavigate?.(to, hash ? `#${hash}` : '')
  }

  return (
    <article className="evk">
      <div className={`evk__cover ${ev.image ? '' : `evk__cover--${ev.cover || 'web3'}`}`}>
        {ev.image
          ? <img src={ev.image} alt={ev.alt} style={{ objectPosition: ev.imagePos }} loading="lazy" decoding="async" />
          : <span className="evk__type" aria-hidden="true">{ev.title}</span>}
      </div>

      <div className="evk__body">
        <div className="evk__meta">
          <span>{ev.kind} by {ev.host}</span>
          <span className={`evk__status evk__status--${status}`}>
            {status !== 'past' && <span className="live-dot" />}
            {STATUS[status]}
          </span>
        </div>
        <h3 className="evk__title">
          {page ? (
            <a href={page} onClick={go(page)}>
              {ev.title}
            </a>
          ) : ev.title}
        </h3>
        {(ev.date || ev.place) && (
          <ul className="evk__facts">
            {ev.date && <li><CalendarDays size={15} strokeWidth={1.8} aria-hidden="true" />{ev.date}</li>}
            {ev.place && <li><MapPin size={15} strokeWidth={1.8} aria-hidden="true" />{eventPlace(ev)}</li>}
          </ul>
        )}
        <div className="evk__foot">
          <span className="evk__stat">{ev.stat}</span>
          {target && (
            <a
              href={target.href}
              {...(target.external ? { target: '_blank', rel: 'noopener noreferrer' } : { onClick: go(target.href) })}
              className="btn btn--accent btn--sm evk__cta" aria-label={`Register for ${ev.title}`}>
              Register <Arrow diagonal={target.external} />
            </a>
          )}
        </div>
      </div>
    </article>
  )
}
