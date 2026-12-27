/* eslint-disable react/prop-types */
import { ArrowUpRight } from 'lucide-react'
import Eyebrow from '../components/Eyebrow'
import CountUp from '../components/CountUp'
import Arrow from '../components/Arrow'
import { useSettings } from '../hooks/useContent'
import './ImpactGrid.css'

export default function ImpactGrid({ onNavigate }) {
  const { mailto } = useSettings()
  const go = (path) => (e) => {
    if (!onNavigate) return
    e.preventDefault()
    onNavigate(path)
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
            Stackfolk is where developers, designers and founders find events to join, people to build with and places to work.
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
              <span>Want to partner with us? Let’s talk</span>
              <Arrow diagonal />
            </a>

            <div className="impact-card impact-card--tall" data-reveal style={{ '--d': '110ms' }}>
              <div className="impact-card__num">
                <CountUp value="5000" />
                <span className="impact-card__unit">+</span>
              </div>
              <div className="impact-card__bottom">
                <div className="impact-card__label">People in the community</div>
                <p className="impact-card__sub">Developers, designers and founders who would rather build it than just talk about it.</p>
              </div>
            </div>
          </div>

          {/* Middle column: Two stacked stat cards */}
          <div className="impact__col">
            <div className="impact-card" data-reveal style={{ '--d': '140ms' }}>
              <div className="impact-card__num">
                <CountUp value="40" />
                <span className="impact-card__unit">+</span>
              </div>
              <div className="impact-card__bottom">
                <div className="impact-card__label">Partners so far</div>
                <p className="impact-card__sub">Banks, startups, colleges and communities that back what we do.</p>
              </div>
            </div>

            <a href="/jobs" onClick={go('/jobs')} className="impact-card" data-reveal style={{ '--d': '190ms' }}>
              <div className="impact-card__num">
                <CountUp value="30" />
                <span className="impact-card__unit">+</span>
              </div>
              <div className="impact-card__bottom">
                <div className="impact-card__label">Companies hiring</div>
                <p className="impact-card__sub">Internships, entry-level and senior tech roles, listed on our jobs page.</p>
              </div>
            </a>
          </div>

          {/* Right column: Tall anchor card with subtle diagonal arrow watermark */}
          <div className="impact__col">
            <a
              href="/events"
              onClick={go('/events')}
              className="impact-card impact-card--tall impact-card--accent"
              data-reveal
              style={{ '--d': '170ms' }}
            >
              <ArrowUpRight className="impact-card__watermark" strokeWidth={1.1} aria-hidden="true" />
              <div className="impact-card__num">
                <span>$0</span>
              </div>
              <div className="impact-card__bottom">
                <div className="impact-card__label">Free for builders</div>
                <p className="impact-card__sub">Join the community, find an event and browse jobs without paying anything.</p>
                <span className="impact-card__link">
                  Browse events
                  <Arrow />
                </span>
              </div>
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
