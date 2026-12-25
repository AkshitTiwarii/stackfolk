/* eslint-disable react/prop-types */
import { ArrowUpRight } from 'lucide-react'
import Eyebrow from '../components/Eyebrow'
import CountUp from '../components/CountUp'
import Arrow from '../components/Arrow'
import { mailto } from '../data/contact'
import './ImpactGrid.css'

export default function ImpactGrid({ onNavigate }) {
  const goZeroHack = (e) => {
    if (!onNavigate) return
    e.preventDefault()
    onNavigate('/zerohack')
  }

  return (
    <section className="impact section section--ruled" id="impact" aria-labelledby="impact-heading">
      <span className="cross cross--l" aria-hidden="true" />
      <span className="cross cross--r" aria-hidden="true" />
      <div className="container">
        <div className="sec-head">
          <div>
            <Eyebrow num="01" data-reveal>By the numbers</Eyebrow>
            <h2 id="impact-heading" className="h-section" data-reveal="rise" style={{ '--d': '60ms' }}>
              Built for people
              <br />
              who <span className="mark">ship.</span>
            </h2>
          </div>
          <p className="lede" data-reveal style={{ '--d': '120ms' }}>
            From weekend prototypes to flagship build sprints, Stackfolk brings serious engineers, designers, and partners into the same room.
          </p>
        </div>

        <div className="impact__grid">
          {/* Left column: Status pill + Tall stat card */}
          <div className="impact__col">
            <a
              href={mailto('Stackfolk Partnership Inquiry')}
              className="impact-status"
              data-reveal
              style={{ '--d': '60ms' }}
            >
              <span className="live-dot" />
              <span>Open for global partnerships</span>
              <Arrow diagonal />
            </a>

            <div className="impact-card impact-card--tall" data-reveal style={{ '--d': '110ms' }}>
              <div className="impact-card__num">
                <CountUp value="5000" />
                <span className="impact-card__unit">+</span>
              </div>
              <div className="impact-card__bottom">
                <div className="impact-card__label">Global builders &amp; members</div>
                <p className="impact-card__sub">Engineers, designers, hackers, and founders shipping across borders.</p>
              </div>
            </div>
          </div>

          {/* Middle column: Two stacked stat cards */}
          <div className="impact__col">
            <div className="impact-card" data-reveal style={{ '--d': '140ms' }}>
              <div className="impact-card__num">
                <CountUp value="35" />
                <span className="impact-card__unit">+</span>
              </div>
              <div className="impact-card__bottom">
                <div className="impact-card__label">Ecosystem partners</div>
                <p className="impact-card__sub">Banks, startups, venture hubs, and developer communities backing our rooms.</p>
              </div>
            </div>

            <div className="impact-card" data-reveal style={{ '--d': '190ms' }}>
              <div className="impact-card__num">
                <CountUp value="5" />
                <span className="impact-card__unit"> tracks</span>
              </div>
              <div className="impact-card__bottom">
                <div className="impact-card__label">Core build domains</div>
                <p className="impact-card__sub">AI Agents, Web3, IoT, Cybersecurity, and Open Innovation.</p>
              </div>
            </div>
          </div>

          {/* Right column: Tall anchor card with subtle diagonal arrow watermark */}
          <div className="impact__col">
            <a
              href="/zerohack"
              onClick={goZeroHack}
              className="impact-card impact-card--tall impact-card--accent"
              data-reveal
              style={{ '--d': '170ms' }}
            >
              <ArrowUpRight className="impact-card__watermark" strokeWidth={1.1} aria-hidden="true" />
              <div className="impact-card__num">
                <span>$0</span>
              </div>
              <div className="impact-card__bottom">
                <div className="impact-card__label">Always free for builders</div>
                <p className="impact-card__sub">No paywalls to compete or learn. Bring your laptop, leave with a working demo.</p>
                <span className="impact-card__link">
                  Explore Zero-Hack #1
                  <Arrow diagonal />
                </span>
              </div>
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
