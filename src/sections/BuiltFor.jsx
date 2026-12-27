/* eslint-disable react/prop-types */
import {
  CrtMonitor,
  TornMaskingTape,
  SpeechBubble,
  RewardChest,
  Microphone,
} from 'trazo-stickers'
import Eyebrow from '../components/Eyebrow'
import Arrow from '../components/Arrow'
import BrandIcon from '../components/BrandIcon'
import { useSettings } from '../hooks/useContent'
import './BuiltFor.css'

const Pills = ({ items }) => (
  <div className="bento-card__pills">
    {items.map((item) => <span key={item} className="bento-pill">{item}</span>)}
  </div>
)

export default function BuiltFor({ onNavigate }) {
  const { discord } = useSettings()
  const go = (path, hash = '') => (e) => {
    if (!onNavigate) return
    e.preventDefault()
    onNavigate(path, hash)
  }
  return (
    <section className="bento section section--ruled" id="ecosystem" aria-labelledby="bento-heading">
      <span className="cross cross--l" aria-hidden="true" />
      <span className="cross cross--r" aria-hidden="true" />
      <div className="container">
        <div className="sec-head">
          <div>
            <Eyebrow data-reveal>What you get</Eyebrow>
            <h2 id="bento-heading" className="h-section" data-reveal="rise" style={{ '--d': '60ms' }}>
              Everything a builder
              <br />
              needs, <span className="mark">in one place.</span>
            </h2>
          </div>
          <p className="lede" data-reveal style={{ '--d': '120ms' }}>
            Come for one hackathon or stay for years. There is always something to join, someone to build with and somewhere to apply.
          </p>
        </div>

        <div className="bento__grid">
          {/* Row 1, Left: Hackathons */}
          <a
            href="/events"
            onClick={go('/events')}
            className="bento-card bento-card--narrow"
            data-reveal
            style={{ '--d': '80ms' }}
          >
            <div className="bento-card__top">
              <h3 className="bento-card__title">Hackathons to enter</h3>
              <span className="bento-card__arrow" aria-hidden="true"><Arrow diagonal /></span>
            </div>
            <p className="bento-card__desc">
              From one-day builds to week-long online sprints. See what is open and register.
            </p>
            <Pills items={['Online', 'In person', 'Solo or team']} />
            <CrtMonitor className="sticker bento-card__sticker bento-card__sticker--monitor" size={82} rotate={8} aria-hidden="true" />
          </a>

          {/* Row 1, Right (Wide): Real room photo taped down */}
          <a
            href="/events#past-events"
            onClick={go('/events', '#past-events')}
            className="bento-card bento-card--wide bento-card--photo"
            data-reveal
            style={{ '--d': '130ms' }}
          >
            <div className="bento-card__copy">
              <div className="bento-card__top">
                <h3 className="bento-card__title">Rooms full of builders</h3>
                <span className="bento-card__arrow" aria-hidden="true"><Arrow diagonal /></span>
              </div>
              <p className="bento-card__desc">
                Workshops, meetups and founder events where you meet the people you will build with next.
              </p>
              <span className="chip bento-card__chip">See past events</span>
            </div>
            <div className="bento-photo">
              <TornMaskingTape className="sticker bento-photo__tape" size={86} rotate={-14} aria-hidden="true" />
              <div className="bento-photo__frame">
                <img
                  src="/events/event-group.jpg"
                  alt="Stackfolk community members at a past event"
                  loading="lazy"
                  decoding="async"
                />
              </div>
            </div>
          </a>

          {/* Row 2, Left: Discord */}
          <a
            href={discord}
            target="_blank"
            rel="noopener noreferrer"
            className="bento-card bento-card--third"
            data-reveal
            style={{ '--d': '160ms' }}
          >
            <div className="bento-card__top">
              <h3 className="bento-card__title">Find your team</h3>
              <span className="bento-card__arrow" aria-hidden="true"><Arrow diagonal /></span>
            </div>
            <p className="bento-card__desc">
              Coming alone is fine. Meet teammates, share your work and get honest feedback on Discord.
            </p>
            <div className="bento-card__discord-row">
              <span className="bento-card__discord-icon" aria-hidden="true">
                <BrandIcon name="discord" size={18} color="#fff" />
              </span>
              <span className="bento-card__mono">discord.gg/99RFbZrUXk</span>
            </div>
            <SpeechBubble className="sticker bento-card__sticker bento-card__sticker--bubble" size={68} rotate={-10} aria-hidden="true" />
          </a>

          {/* Row 2, Middle: Jobs */}
          <a
            href="/jobs"
            onClick={go('/jobs')}
            className="bento-card bento-card--third"
            data-reveal
            style={{ '--d': '200ms' }}
          >
            <div className="bento-card__top">
              <h3 className="bento-card__title">Jobs and internships</h3>
              <span className="bento-card__arrow" aria-hidden="true"><Arrow diagonal /></span>
            </div>
            <p className="bento-card__desc">
              Tech roles at companies worth working for. You apply straight on their careers page.
            </p>
            <Pills items={['Internships', 'Entry level', 'Remote']} />
            <RewardChest className="sticker bento-card__sticker bento-card__sticker--chest" size={68} rotate={10} aria-hidden="true" />
          </a>

          {/* Row 2, Right: Host */}
          <a
            href="/services"
            onClick={go('/services')}
            className="bento-card bento-card--third"
            data-reveal
            style={{ '--d': '240ms' }}
          >
            <div className="bento-card__top">
              <h3 className="bento-card__title">Host your own event</h3>
              <span className="bento-card__arrow" aria-hidden="true"><Arrow diagonal /></span>
            </div>
            <p className="bento-card__desc">
              Run a hackathon, workshop or launch with us, for your company, college or community.
            </p>
            <Pills items={['Companies', 'Colleges']} />
            <Microphone className="sticker bento-card__sticker bento-card__sticker--mic" size={68} rotate={12} aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  )
}
