/* eslint-disable react/prop-types */
import { CalendarDays, MapPin } from 'lucide-react'
import Arrow from './Arrow'
import { eventStatus } from '../data/events'
import './EventCard.css'

const STATUS = { live: 'Live now', upcoming: 'Upcoming', past: 'Past' }

export default function EventCard({ event: ev, onNavigate }) {
  const status = eventStatus(ev)
  const open = ev.registerUrl && status !== 'past'

  return (
    <article className="evk">
      <div className={`evk__cover ${ev.image ? '' : `evk__cover--${ev.cover}`}`}>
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
          {ev.page ? (
            <a
              href={ev.page}
              onClick={(e) => {
                e.preventDefault()
                onNavigate?.(ev.page)
              }}
            >
              {ev.title}
            </a>
          ) : ev.title}
        </h3>
        {(ev.date || ev.place) && (
          <ul className="evk__facts">
            {ev.date && <li><CalendarDays size={15} strokeWidth={1.8} aria-hidden="true" />{ev.date}</li>}
            {ev.place && <li><MapPin size={15} strokeWidth={1.8} aria-hidden="true" />{ev.place}</li>}
          </ul>
        )}
        <div className="evk__foot">
          <span className="evk__stat">{ev.stat}</span>
          {open && (
            <a href={ev.registerUrl} target="_blank" rel="noopener noreferrer" className="btn btn--accent btn--sm evk__cta" aria-label={`Register for ${ev.title}`}>
              Register <Arrow diagonal />
            </a>
          )}
        </div>
      </div>
    </article>
  )
}
