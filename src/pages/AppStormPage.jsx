/* eslint-disable react/prop-types */
import { ArrowLeft, Code2, Server, Trophy, UsersRound, MessageSquare, CheckCircle2 } from 'lucide-react'
import { LightningBolt, Rocket, WavyUnderline } from 'trazo-stickers'
import Eyebrow from '../components/Eyebrow'
import Arrow from '../components/Arrow'
import BrandIcon from '../components/BrandIcon'
import { useSettings } from '../hooks/useContent'
import './AppStormPage.css'

const APPSTORM_LUMA_URL = 'https://luma.com/im2abt83'

const timeline = [
  { date: '1 Jan', title: 'Kickoff', desc: 'The sprint opens and building begins.' },
  { date: '1 – 7 Jan', title: 'Build phase', desc: 'One week of building with mentor support on Discord.' },
  { date: '7 Jan', title: 'Submissions close', desc: 'Ship your working Flutter app deployed on Serverpod Cloud.' },
  { date: 'After 7 Jan', title: 'Judging & winners', desc: 'Judges review every live submission. Results drop inside the Stackfolk Discord.' },
]

const PRIZE_PARTNERS = ['ElevenLabs', 'n8n', 'Fish Audio', 'adaption']

const perks = [
  { Icon: Server, title: 'Serverpod Cloud hands-on', desc: 'Build and deploy a full Dart backend without leaving your stack.' },
  { Icon: Trophy, title: '$2,500 prize pool', desc: 'Prizes backed by ElevenLabs, n8n, Fish Audio and adaption.' },
  { Icon: UsersRound, title: 'Mentor support', desc: 'Get unstuck fast during the build phase right in Discord.' },
  { Icon: Code2, title: 'Portfolio-ready app', desc: 'Finish with a deployed, working app instead of a slide deck.' },
]

export default function AppStormPage({ onNavigate }) {
  const { discord } = useSettings()
  const goHome = (e) => {
    e.preventDefault()
    onNavigate?.('/')
  }

  const goEvents = (e) => {
    e.preventDefault()
    onNavigate?.('/events')
  }

  return (
    <div className="as-page">
      <div className="container as-page__top">
        <a href="/" onClick={goHome} className="as-page__back">
          <ArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
          <span>Back to Stackfolk</span>
        </a>
        <span className="chip as-page__pill">
          <span className="live-dot" />
          Applications open · 1 – 7 Jan 2027
        </span>
      </div>

      {/* Hero + Event Pass */}
      <section className="section section--ruled as-hero" id="overview">
        <span className="cross cross--l" aria-hidden="true" />
        <span className="cross cross--r" aria-hidden="true" />
        <div className="container as-hero__grid">
          <div className="as-hero__copy">
            <Eyebrow>Stackfolk × Serverpod</Eyebrow>
            <h1 className="h-section as-hero__title">
              AppStorm.
              <br />
              Ship it to the{' '}
              <span className="as-underlined">
                cloud.
                <WavyUnderline className="as-wave" color="#62e23b" preserveAspectRatio="none" aria-hidden="true" />
              </span>
            </h1>
            <p className="lede as-hero__lede">
              A one-week Flutter &amp; Dart hackathon powered by Serverpod. Fully online and
              free to join. Pick an idea, build it in Flutter, and deploy a real backend on Serverpod Cloud.
            </p>
            <div className="as-hero__actions">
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
                href={discord}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn--accent"
              >
                Join Discord
                <Arrow diagonal />
              </a>
            </div>
            <LightningBolt className="sticker as-hero__sticker" size={76} rotate={-12} aria-hidden="true" />
          </div>

          <article className="as-pass">
            <div className="as-pass__main">
              <div className="as-pass__header">
                <span>Hosted by Stackfolk · Serverpod</span>
                <span className="as-pass__live">
                  <span className="live-dot" />
                  Free to join
                </span>
              </div>
              <h2 className="as-pass__title">APPSTORM</h2>
              <div className="as-pass__sub">Flutter &amp; Dart Hackathon · Fully online</div>
              <dl className="as-pass__details">
                <div>
                  <dt>When</dt>
                  <dd>1 – 7 Jan 2027</dd>
                </div>
                <div>
                  <dt>Prize pool</dt>
                  <dd>$2,500 total</dd>
                </div>
                <div>
                  <dt>Powered by</dt>
                  <dd>Serverpod</dd>
                </div>
                <div>
                  <dt>Format</dt>
                  <dd>1-week online sprint</dd>
                </div>
              </dl>
              <a
                href={APPSTORM_LUMA_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn--dark as-pass__cta"
              >
                Claim your spot on Luma
                <Arrow diagonal />
              </a>
            </div>
            <div className="as-pass__stub" aria-hidden="true">
              <span className="as-pass__stub-top">ONLINE</span>
              <span className="as-pass__stub-big">$2.5K</span>
              <span className="as-pass__stub-mid">PRIZES</span>
              <span className="as-pass__stub-code">APPSTORM · 2027</span>
            </div>
          </article>
        </div>
      </section>

      {/* Poster */}
      <section className="section section--ruled as-poster" id="poster">
        <span className="cross cross--l" aria-hidden="true" />
        <span className="cross cross--r" aria-hidden="true" />
        <div className="container as-poster__grid">
          <a
            href={APPSTORM_LUMA_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="as-poster__frame"
            aria-label="Register for AppStorm on Luma"
          >
            <img
              src="/posters/appstorm.jpg"
              alt="AppStorm by Stackfolk: Flutter and Dart hackathon, 1 to 7 January 2027, fully online, $2,500 total prize pool, deploy on Serverpod Cloud. Powered by Serverpod. Prize partners ElevenLabs, n8n, Fish Audio and adaption."
              width="1290"
              height="1219"
              loading="lazy"
            />
          </a>
          <div className="as-poster__copy">
            <Eyebrow>The poster</Eyebrow>
            <h2 className="h-section">
              Build a Flutter app. <span className="mark">One sprint.</span>
            </h2>
            <p className="lede">
              Ship it to Serverpod Cloud between 1 and 7 January 2027 and compete for a $2,500 total prize pool.
              Free to apply, fully online.
            </p>
            <div className="as-poster__partners">
              <span className="as-poster__label">Powered by</span>
              <span className="as-poster__chips">
                <span className="as-poster__chip">Serverpod</span>
              </span>
              <span className="as-poster__label">Prize partners</span>
              <span className="as-poster__chips">
                {PRIZE_PARTNERS.map((name) => (
                  <span key={name} className="as-poster__chip">{name}</span>
                ))}
              </span>
            </div>
            <a
              href={APPSTORM_LUMA_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn--dark"
            >
              Apply free on Luma
              <Arrow diagonal />
            </a>
          </div>
        </div>
      </section>

      {/* Timeline */}
      <section className="section section--ruled" id="timeline">
        <span className="cross cross--l" aria-hidden="true" />
        <span className="cross cross--r" aria-hidden="true" />
        <div className="container">
          <div className="sec-head">
            <div>
              <Eyebrow num="01">Timeline</Eyebrow>
              <h2 className="h-section">
                One week to <span className="mark">ship.</span>
              </h2>
            </div>
            <p className="lede">
              Kickoff on 1 January, submissions close on 7 January. Simple schedule, no fluff.
            </p>
          </div>

          <ol className="as-timeline">
            {timeline.map((item, i) => (
              <li key={item.date} className="as-tcard">
                <div className="as-tcard__top">
                  <span className="as-tcard__num">0{i + 1}</span>
                  <span className="as-tcard__date">{item.date}</span>
                </div>
                <h3 className="as-tcard__title">{item.title}</h3>
                <p className="as-tcard__desc">{item.desc}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* What you get */}
      <section className="section section--ruled" id="perks">
        <span className="cross cross--l" aria-hidden="true" />
        <span className="cross cross--r" aria-hidden="true" />
        <div className="container">
          <div className="sec-head">
            <div>
              <Eyebrow num="02">What you get</Eyebrow>
              <h2 className="h-section">
                Built for <span className="dim">real builders.</span>
              </h2>
            </div>
            <p className="lede">
              Flutter devs, Dart builders, backend engineers, and anyone ready to ship a real side project. Beginners welcome.
            </p>
          </div>

          <div className="as-perks">
            {perks.map(({ Icon, title, desc }) => (
              <div key={title} className="as-perk">
                <span className="as-perk__icon" aria-hidden="true">
                  <Icon size={20} strokeWidth={1.85} />
                </span>
                <h3 className="as-perk__title">{title}</h3>
                <p className="as-perk__desc">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Required steps + Discord */}
      <section className="section section--ruled" id="join">
        <span className="cross cross--l" aria-hidden="true" />
        <span className="cross cross--r" aria-hidden="true" />
        <div className="container">
          <div className="as-join">
            <Rocket className="sticker as-join__sticker" size={88} rotate={12} aria-hidden="true" />
            <div className="as-join__copy">
              <span className="eyebrow as-join__eyebrow">How to join</span>
              <h2 className="as-join__title">Two steps. Both matter.</h2>
              <ul className="as-join__steps">
                <li>
                  <CheckCircle2 size={18} strokeWidth={2} aria-hidden="true" />
                  <span><strong>Register on Luma:</strong> it is free and takes under a minute.</span>
                </li>
                <li>
                  <MessageSquare size={18} strokeWidth={2} aria-hidden="true" />
                  <span><strong>Join the Discord:</strong> kickoff, mentor sessions, team matching, and submissions all happen there.</span>
                </li>
              </ul>
            </div>
            <div className="as-join__actions">
              <a
                href={APPSTORM_LUMA_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn--light"
              >
                Register on Luma
                <Arrow diagonal />
              </a>
              <a
                href={discord}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn--accent"
              >
                <BrandIcon name="discord" size={18} color="#141415" />
                Join Discord
              </a>
              <a href="/events" onClick={goEvents} className="as-join__road">
                See all events →
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
