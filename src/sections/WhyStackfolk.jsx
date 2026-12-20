/* eslint-disable react/prop-types */
import { Code2, CalendarDays, MessageSquare } from 'lucide-react'
import { WavyUnderline } from 'trazo-stickers'
import Eyebrow from '../components/Eyebrow'
import Arrow from '../components/Arrow'
import './WhyStackfolk.css'

const APPSTORM_LUMA_URL = 'https://luma.com/im2abt83'
const DISCORD_URL = 'https://discord.gg/99RFbZrUXk'

const highlights = [
  {
    num: '01',
    title: 'Build in Flutter & Dart',
    desc: 'Pick an idea, build the app, and deploy a full Dart backend on Serverpod Cloud. Beginners are welcome.',
    Icon: Code2,
  },
  {
    num: '02',
    title: '20 Dec to 10 Jan',
    desc: 'Kickoff begins 20 Dec, submissions close 7 Jan, judging runs 8 Jan, and winners are announced 10 Jan.',
    Icon: CalendarDays,
  },
  {
    num: '03',
    title: 'Join the Discord',
    desc: 'Kickoff, mentor sessions, team matching, and submissions all happen inside our Discord server.',
    Icon: MessageSquare,
    href: DISCORD_URL,
  },
]

const stats = [
  ['₹1L', 'Total prize pool'],
  ['₹15k', 'Cash reward'],
  ['3w', 'Online sprint'],
]

export default function WhyStackfolk({ onNavigate }) {
  const goRoadmap = (e) => {
    if (!onNavigate) return
    e.preventDefault()
    onNavigate('/roadmap')
  }

  return (
    <section className="why section section--ruled" id="community">
      <span className="cross cross--l" aria-hidden="true" />
      <span className="cross cross--r" aria-hidden="true" />
      <div className="container why__grid">
        <div className="why__left">
          <Eyebrow num="01" data-reveal>Current event · with Serverpod</Eyebrow>

          <h2 className="h-section why__headline" data-reveal="rise" style={{ '--d': '60ms' }}>
            AppStorm is live.
            <br />
            Ship it to the{' '}
            <span className="why__underlined">
              cloud.
              <WavyUnderline className="why__wave" color="#62e23b" preserveAspectRatio="none" aria-hidden="true" />
            </span>
          </h2>

          <p className="lede why__desc" data-reveal style={{ '--d': '120ms' }}>
            A three-week Flutter &amp; Dart hackathon in collaboration with Serverpod. Fully online
            and free to join. Build a real app with a live backend, not a slide deck.
          </p>

          <div className="why__actions" data-reveal style={{ '--d': '150ms' }}>
            <a
              href={APPSTORM_LUMA_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn--dark"
            >
              Register on Luma
              <Arrow diagonal />
            </a>
            <a
              href="/roadmap"
              onClick={goRoadmap}
              className="btn btn--light"
            >
              Upcoming events
              <Arrow />
            </a>
          </div>

          <div className="why__stats" data-reveal style={{ '--d': '180ms' }}>
            {stats.map(([num, label]) => (
              <div key={label} className="why__stat">
                <div className="why__stat-num">{num}</div>
                <div className="why__stat-label">{label}</div>
              </div>
            ))}

            <a
              href={APPSTORM_LUMA_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="why__badge"
              aria-label="Register for AppStorm"
              data-loop
            >
              <svg viewBox="0 0 120 120" className="why__badge-ring" aria-hidden="true">
                <defs>
                  <path id="why-ring" d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" />
                </defs>
                <text>
                  <textPath href="#why-ring" startOffset="0">REGISTER • REGISTER • REGISTER • </textPath>
                </text>
              </svg>
              <span className="why__badge-core">
                <svg width="18" height="18" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                  <path d="M3 11 11 3M5 3h6v6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </a>
          </div>
        </div>

        <ol className="why__pillars">
          {highlights.map(({ num, title, desc, Icon, href }, i) => {
            const inner = (
              <>
                <div className="why__pillar-icon"><Icon size={22} strokeWidth={1.75} /></div>
                <div>
                  <div className="why__pillar-top">
                    <h3 className="why__pillar-title">{title}</h3>
                    <span className="why__pillar-num">{num}</span>
                  </div>
                  <p className="why__pillar-desc">{desc}</p>
                </div>
              </>
            )
            return (
              <li key={num} className="why__pillar" data-reveal style={{ '--d': `${100 + i * 90}ms` }}>
                {href ? (
                  <a href={href} target="_blank" rel="noopener noreferrer" className="why__pillar-link">
                    {inner}
                  </a>
                ) : inner}
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
