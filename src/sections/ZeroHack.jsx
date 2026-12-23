/* eslint-disable react/prop-types */
import { Rocket } from 'trazo-stickers'
import Arrow from '../components/Arrow'
import { tracks } from '../data/tracks'
import './ZeroHack.css'

export default function ZeroHack({ onOpenApply, eventStats }) {
  const trackCounts = Object.fromEntries((eventStats?.tracks || []).map((t) => [t.name, t.count]))

  return (
    <section className="zh" id="hackathons">
      <div className="zh__panel">
        <div className="zh__glow" aria-hidden="true" data-speed="-0.12" />
        <div className="container">
          <div className="zh__grid">
            <div className="zh__left">
              <p className="zh__big" data-reveal="rise" aria-label="Ideas, code, impact">
                <span>IDEAS</span>
                <span>CODE</span>
                <span className="zh__accent">IMPACT</span>
              </p>
              <Rocket className="sticker zh__rocket" size={120} rotate={18} aria-hidden="true" />
            </div>

            <div className="zh__right">
              <div className="eyebrow zh__eyebrow" data-reveal>Zero-Hack #1 · 20 Jan 2027</div>
              <h2 className="zh__headline" data-reveal="rise" style={{ '--d': '60ms' }}>
                Pick a track. Build the thing that has been bugging you.
              </h2>
              <p className="zh__desc" data-reveal style={{ '--d': '120ms' }}>
                Zero-Hack is our first hackathon: 200+ developers, designers and problem-solvers, eight hours,
                and five tracks to choose from. Judges care about three things, the same three on the left.
                Pick the track that fits your idea and apply straight from the list.
              </p>
            </div>
          </div>

          <ol className="zh__list">
            {tracks.map((t, i) => (
              <li key={t.label} data-reveal style={{ '--d': `${80 + i * 60}ms` }}>
                <button
                  type="button"
                  className="zh__row"
                  style={{ '--mesh': t.mesh }}
                  onClick={() => onOpenApply?.(t.label)}
                >
                  <span className="zh__row-fill mesh" aria-hidden="true" />
                  <span className="zh__row-num">0{i + 1}</span>
                  <span className="zh__row-swatch mesh" aria-hidden="true"><t.Icon size={20} strokeWidth={1.8} /></span>
                  <span className="zh__row-name">{t.label}</span>
                  <span className="zh__row-blurb">{t.blurb}</span>
                  <span className="zh__row-count">{trackCounts[t.label] > 0 ? `${trackCounts[t.label]} applied` : 'Open'}</span>
                  <span className="zh__row-arrow"><Arrow diagonal /></span>
                </button>
              </li>
            ))}
          </ol>

          <div className="zh__foot" data-reveal>
            <span>Not sure which track? Apply anyway. You can switch on the day.</span>
            <button type="button" onClick={() => onOpenApply?.('Open Innovation')} className="btn btn--accent">
              Apply for Zero-Hack
              <Arrow />
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
