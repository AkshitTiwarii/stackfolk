/* eslint-disable react/prop-types */
import {
  CrtMonitor,
  TornMaskingTape,
  SpeechBubble,
  RewardChest,
  Microphone,
} from 'trazo-stickers'
import { Clock, Mic, Trophy } from 'lucide-react'
import Eyebrow from '../components/Eyebrow'
import Arrow from '../components/Arrow'
import BrandIcon from '../components/BrandIcon'
import { tracks } from '../data/tracks'
import './BuiltFor.css'

const DISCORD_URL = 'https://discord.gg/99RFbZrUXk'

export default function BuiltFor({ onNavigate }) {
  const goZeroHack = (hash = '') => (e) => {
    if (!onNavigate) return
    e.preventDefault()
    onNavigate('/zerohack', hash)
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
              Everything you need
              <br />
              to <span className="mark">ship it.</span>
            </h2>
          </div>
          <p className="lede" data-reveal style={{ '--d': '120ms' }}>
            One room, real tools, honest mentors, and a deadline that actually gets things built.
          </p>
        </div>

        <div className="bento__grid">
          {/* Row 1, Left: Five tracks */}
          <a
            href="/zerohack#hackathons"
            onClick={goZeroHack('#hackathons')}
            className="bento-card bento-card--narrow"
            data-reveal
            style={{ '--d': '80ms' }}
          >
            <div className="bento-card__top">
              <h3 className="bento-card__title">Five tracks to pick from</h3>
              <span className="bento-card__arrow" aria-hidden="true"><Arrow diagonal /></span>
            </div>
            <p className="bento-card__desc">
              AI Agents, Web3, IoT, Cybersecurity, and Open Innovation. Switch anytime on the day.
            </p>
            <div className="bento-card__tracks" aria-hidden="true">
              {tracks.map(({ label, short, Icon }) => (
                <span key={label} className="bento-pill">
                  <Icon size={14} strokeWidth={1.9} />
                  <span>{short}</span>
                </span>
              ))}
            </div>
            <CrtMonitor className="sticker bento-card__sticker bento-card__sticker--monitor" size={82} rotate={8} aria-hidden="true" />
          </a>

          {/* Row 1, Right (Wide): Real room photo taped down */}
          <a
            href="/events#past-events"
            onClick={(e) => {
              if (!onNavigate) return
              e.preventDefault()
              onNavigate('/events', '#past-events')
            }}
            className="bento-card bento-card--wide bento-card--photo"
            data-reveal
            style={{ '--d': '130ms' }}
          >
            <div className="bento-card__copy">
              <div className="bento-card__top">
                <h3 className="bento-card__title">A room that actually builds</h3>
                <span className="bento-card__arrow" aria-hidden="true"><Arrow diagonal /></span>
              </div>
              <p className="bento-card__desc">
                Over 200 developers, designers, and founders side by side for eight hours. No filler slides, just working demos.
              </p>
              <span className="chip bento-card__chip">
                <span className="live-dot" />
                20 Jan · 09:00 to 17:00
              </span>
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
            href={DISCORD_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="bento-card bento-card--third"
            data-reveal
            style={{ '--d': '160ms' }}
          >
            <div className="bento-card__top">
              <h3 className="bento-card__title">Team up on Discord</h3>
              <span className="bento-card__arrow" aria-hidden="true"><Arrow diagonal /></span>
            </div>
            <p className="bento-card__desc">
              Coming solo is fine. Meet teammates early on Discord or match up in the first hour.
            </p>
            <div className="bento-card__discord-row">
              <span className="bento-card__discord-icon" aria-hidden="true">
                <BrandIcon name="discord" size={18} color="#fff" />
              </span>
              <span className="bento-card__mono">discord.gg/99RFbZrUXk</span>
            </div>
            <SpeechBubble className="sticker bento-card__sticker bento-card__sticker--bubble" size={68} rotate={-10} aria-hidden="true" />
          </a>

          {/* Row 2, Middle: Perks & Partners */}
          <a
            href="/zerohack#sponsors"
            onClick={goZeroHack('#sponsors')}
            className="bento-card bento-card--third"
            data-reveal
            style={{ '--d': '200ms' }}
          >
            <div className="bento-card__top">
              <h3 className="bento-card__title">Perks, food &amp; mentors</h3>
              <span className="bento-card__arrow" aria-hidden="true"><Arrow diagonal /></span>
            </div>
            <p className="bento-card__desc">
              API credits, meals, and mentors who actually sit down at your table to unblock you.
            </p>
            <div className="bento-card__partners" aria-hidden="true">
              <span className="bento-partner bento-partner--img">
                <img src="/partners/zerocarbon.png" alt="" loading="lazy" decoding="async" />
              </span>
              <span className="bento-partner">Countersign</span>
              <span className="bento-partner">Keel</span>
            </div>
            <RewardChest className="sticker bento-card__sticker bento-card__sticker--chest" size={68} rotate={10} aria-hidden="true" />
          </a>

          {/* Row 2, Right: Live Demos */}
          <a
            href="/zerohack#program"
            onClick={goZeroHack('#program')}
            className="bento-card bento-card--third"
            data-reveal
            style={{ '--d': '240ms' }}
          >
            <div className="bento-card__top">
              <h3 className="bento-card__title">Live stage demos</h3>
              <span className="bento-card__arrow" aria-hidden="true"><Arrow diagonal /></span>
            </div>
            <p className="bento-card__desc">
              Code freezes at 15:00. Every team demos live from their laptop. No pre-recorded videos.
            </p>
            <div className="bento-card__times" aria-hidden="true">
              <span className="bento-time">
                <Clock size={13} strokeWidth={2} />
                <strong>09:00</strong> Kickoff
              </span>
              <span className="bento-time">
                <Mic size={13} strokeWidth={2} />
                <strong>15:00</strong> Demos
              </span>
              <span className="bento-time">
                <Trophy size={13} strokeWidth={2} />
                <strong>17:00</strong> Awards
              </span>
            </div>
            <Microphone className="sticker bento-card__sticker bento-card__sticker--mic" size={68} rotate={12} aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  )
}
