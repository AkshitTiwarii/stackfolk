/* eslint-disable react/prop-types */
import { EyeOff, Plus, Star } from 'lucide-react'
import { eventStatus } from '../data/events'

const STATUS = { live: 'Live now', upcoming: 'Upcoming', past: 'Past' }
const HOW = { link: 'On another site', closed: 'Closed' }

export default function EventList({ events, totals }) {
  return (
    <>
      <div className="adm-head">
        <h1>Events</h1>
        <a href="#events/new" className="btn btn--dark btn--sm"><Plus size={17} aria-hidden="true" /> New event</a>
      </div>

      <dl className="adm-totals">
        <div><dt>Registrations</dt><dd>{totals.registrations}</dd></div>
        <div><dt>Last 7 days</dt><dd>{totals.week}</dd></div>
        <div><dt>Waiting for approval</dt><dd>{totals.pending}</dd></div>
        <div><dt>Newsletter sign-ups</dt><dd>{totals.subscribers}</dd></div>
      </dl>

      <div className="adm-table-wrap">
        <table className="adm-table">
          <thead>
            <tr><th>Event</th><th>Date</th><th>Status</th><th>Registrations</th><th><span className="sr-only">Actions</span></th></tr>
          </thead>
          <tbody>
            {events.map((ev) => {
              const status = eventStatus(ev)
              return (
                <tr key={ev.id}>
                  <td>
                    <div className="adm-event">
                      {ev.image
                        ? <img src={ev.image} alt="" style={{ objectPosition: ev.imagePos }} loading="lazy" />
                        : <span className={`adm-event__blank evk__cover--${ev.cover}`} />}
                      <div>
                        <a href={`#events/${ev.id}`} className="adm-strong">{ev.title}</a>
                        <p>{ev.kind} by {ev.host}</p>
                      </div>
                    </div>
                  </td>
                  <td>{ev.date || 'No date'}<p>{ev.place}</p></td>
                  <td>
                    <span className={`adm-pill adm-pill--${status}`}>{STATUS[status]}</span>
                    {!ev.published && <span className="adm-pill"><EyeOff size={13} aria-hidden="true" /> Hidden</span>}
                    {ev.published && ev.featured && <span className="adm-pill"><Star size={13} aria-hidden="true" /> Featured</span>}
                  </td>
                  <td>
                    {ev.registration === 'form' || ev.total > 0 ? (
                      <a href={`#registrations/${ev.id}`} className="adm-strong">{ev.taken}{ev.capacity ? ` of ${ev.capacity}` : ''}</a>
                    ) : <span className="adm-muted">{HOW[ev.registration]}</span>}
                    {ev.pending > 0 && <p>{ev.pending} waiting</p>}
                    {ev.checkedIn > 0 && <p>{ev.checkedIn} checked in</p>}
                  </td>
                  <td className="adm-table__end"><a href={`#events/${ev.id}`} className="btn btn--light btn--sm" aria-label={`Edit ${ev.title}`}>Edit</a></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {!events.length && <p className="adm-empty">No events yet. <a href="#events/new">Add the first one</a></p>}
    </>
  )
}
