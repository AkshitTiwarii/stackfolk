/* eslint-disable react/prop-types */
import { Pizza } from 'trazo-stickers'
import Eyebrow from '../components/Eyebrow'
import Arrow from '../components/Arrow'
import './EventTicket.css'

export default function EventTicket({ eventStats }) {
  return (
    <section className="event section section--ruled" id="event">
      <span className="cross cross--l" aria-hidden="true" />
      <span className="cross cross--r" aria-hidden="true" />
      <div className="container event__grid">
        <div className="event__copy">
          <Eyebrow data-reveal>The event</Eyebrow>
          <h2 className="h-section" data-reveal="rise" style={{ '--d': '60ms' }}>
            One day.
            <br />
            One room.
            <br />
            <span className="mark">One deadline.</span>
          </h2>
          <p className="lede event__lede" data-reveal style={{ '--d': '140ms' }}>
            Turn up with an idea, or with nothing at all. Find a team, build until the clock runs out,
            and show the room something that works. That&apos;s the whole format.
          </p>
          <Pizza className="sticker event__sticker" size={96} rotate={-14} aria-hidden="true" />
        </div>

        <div className="event__ticket-wrap" data-speed="0.06">
          <article className="ticket" data-reveal style={{ '--d': '120ms' }}>
            <div className="ticket__main">
              <div className="ticket__header">
                <span className="ticket__tag">Hosted by Stackfolk · Date TBD</span>
                <span className="ticket__live">
                  <span className="live-dot" />
                  {eventStats
                    ? `${eventStats.seatsRemaining} of ${eventStats.maxSeats} seats left`
                    : 'Applications open'}
                </span>
              </div>

              <h3 className="ticket__title">ZEROHACK</h3>
              <div className="ticket__subtitle">200+ builders · 5 tracks · 8 hours</div>

              <dl className="ticket__details">
                <div>
                  <dt>When</dt>
                  <dd>Date TBD, 09:00 to 17:00</dd>
                </div>
                <div>
                  <dt>Format</dt>
                  <dd>One 8-hour build sprint</dd>
                </div>
                <div>
                  <dt>Tracks</dt>
                  <dd>AI Agents · Web3 · IoT · Cybersecurity · Open Innovation</dd>
                </div>
                <div>
                  <dt>Who</dt>
                  <dd>200+ developers, designers and problem-solvers</dd>
                </div>
              </dl>

              <a
                href="https://unstop.com/o/vKNcQu9?lb=use3Oh80&utm_medium=Share&utm_source=stackfol63518&utm_campaign=Online_coding_challenge"
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn--dark ticket__cta"
              >
                Claim your seat
                <Arrow />
              </a>
            </div>

            <div className="ticket__stub" aria-hidden="true">
              <span className="ticket__stub-admit">ADMIT ONE</span>
              <span className="ticket__stub-date ticket__stub-date--tbd">TBD</span>
              <span className="ticket__stub-month">DATE</span>
              <span className="ticket__stub-barcode" />
              <span className="ticket__stub-code">ZERO-HACK · #001</span>
            </div>
          </article>
        </div>
      </div>
    </section>
  )
}
