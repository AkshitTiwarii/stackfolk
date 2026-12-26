/* eslint-disable react/prop-types */
import { PartyPopper } from 'trazo-stickers'
import Eyebrow from '../components/Eyebrow'
import Arrow from '../components/Arrow'
import { mailto } from '../data/contact'
import { sponsorTracks } from '../data/partners'
import './PastSponsors.css'

function Rail({ items, reverse, duration }) {
  return (
    <div className={`rail ${reverse ? 'rail--reverse' : ''}`} data-loop style={{ '--dur': `${duration}s` }}>
      <div className="rail__track">
        {[0, 1].map((copy) => (
          <ul key={copy} className="rail__list" aria-hidden={copy === 1 || undefined}>
            {items.map((s) => (
              <li key={s.name} className="logo-tile">
                <img src={s.logo} alt={copy === 0 ? s.name : ''} title={s.name} loading="lazy" decoding="async" />
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  )
}

export default function PastSponsors() {
  return (
    <section className="past-sponsors section section--ruled" id="past-sponsors">
      <span className="cross cross--l" aria-hidden="true" />
      <span className="cross cross--r" aria-hidden="true" />
      <div className="container past-sponsors__head">
        <Eyebrow num="02" data-reveal>Who has backed us</Eyebrow>
        <h2 className="h-section" data-reveal="rise" style={{ '--d': '60ms' }}>
          Good company
          <br />
          <span className="dim">to keep.</span>
        </h2>
        <p className="lede" data-reveal style={{ '--d': '120ms' }}>
          Banks, startups, investors, media and the snack people who kept everyone going.
          These are the folks who have supported our events so far.
        </p>
      </div>

      <div className="past-sponsors__rails" data-reveal style={{ '--d': '160ms' }}>
        <Rail items={sponsorTracks[0]} duration={70} />
        <Rail items={sponsorTracks[1]} duration={80} reverse />
        <Rail items={sponsorTracks[2]} duration={75} />
      </div>

      <div className="container">
        <div className="partner-cta" data-reveal>
          <PartyPopper className="partner-cta__sticker" size={56} rotate={-10} aria-hidden="true" />
          <div className="partner-cta__text">
            <span className="partner-cta__badge">Partner with Stackfolk</span>
            <p className="partner-cta__title">Want your logo up here next time? Let us talk.</p>
          </div>
          <a href={mailto('Stackfolk Partnership Inquiry')} className="btn btn--dark">
            Partner with us
            <Arrow />
          </a>
        </div>
      </div>
    </section>
  )
}
