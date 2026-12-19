import { UsersRound, Crosshair, Rocket } from 'lucide-react'
import { WavyUnderline } from 'trazo-stickers'
import Eyebrow from '../components/Eyebrow'
import CountUp from '../components/CountUp'
import './WhyStackfolk.css'

const pillars = [
  {
    num: '01',
    title: 'Find your people',
    desc: 'Teams form around curiosity, not CVs. Nobody asks where you studied. They ask what you have built, or what you want to build next.',
    Icon: UsersRound,
  },
  {
    num: '02',
    title: 'Work on real problems',
    desc: 'No toy apps for the sake of it. Every track is about something people actually struggle with, from AI agents to security to whatever you think is broken.',
    Icon: Crosshair,
  },
  {
    num: '03',
    title: 'Ship something that lasts',
    desc: 'The goal is not a slide deck. It is a working demo you build in eight hours and can keep improving long after the lights go off.',
    Icon: Rocket,
  },
]

const stats = [['200+', 'Builders in the room'], ['5', 'Tracks to pick from'], ['8h', 'On the clock']]

export default function WhyStackfolk() {
  return (
    <section className="why section section--ruled" id="community">
      <span className="cross cross--l" aria-hidden="true" />
      <span className="cross cross--r" aria-hidden="true" />
      <div className="container why__grid">
        <div className="why__left">
          <Eyebrow num="01" data-reveal>Why Stackfolk</Eyebrow>

          <h2 className="h-section why__headline" data-reveal="rise" style={{ '--d': '60ms' }}>
            The stack is better when the{' '}
            <span className="why__underlined">
              builders
              <WavyUnderline className="why__wave" color="#62e23b" preserveAspectRatio="none" aria-hidden="true" />
            </span>{' '}
            are.
          </h2>

          <p className="lede why__desc" data-reveal style={{ '--d': '120ms' }}>
            We are not a course and we are not a networking mixer. Stackfolk is where people who make
            things find other people who make things, and then actually make something together.
          </p>

          <div className="why__stats" data-reveal style={{ '--d': '180ms' }}>
            {stats.map(([num, label]) => (
              <div key={label} className="why__stat">
                <div className="why__stat-num"><CountUp value={num} /></div>
                <div className="why__stat-label">{label}</div>
              </div>
            ))}

            <a href="/zerohack" className="why__badge" aria-label="Explore Zero-Hack" data-loop>
              <svg viewBox="0 0 120 120" className="why__badge-ring" aria-hidden="true">
                <defs>
                  <path id="why-ring" d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" />
                </defs>
                <text>
                  <textPath href="#why-ring" startOffset="0">JOIN NOW • JOIN NOW • JOIN NOW • </textPath>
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
          {pillars.map(({ num, title, desc, Icon }, i) => (
            <li key={num} className="why__pillar" data-reveal style={{ '--d': `${100 + i * 90}ms` }}>
              <div className="why__pillar-icon"><Icon size={22} strokeWidth={1.75} /></div>
              <div>
                <div className="why__pillar-top">
                  <h3 className="why__pillar-title">{title}</h3>
                  <span className="why__pillar-num">{num}</span>
                </div>
                <p className="why__pillar-desc">{desc}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
