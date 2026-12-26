/* eslint-disable react/prop-types */
import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, Sparkles, Users } from 'lucide-react'
import { PartyPopper, SparkleFour } from 'trazo-stickers'
import Eyebrow from '../components/Eyebrow'
import Arrow from '../components/Arrow'
import BrandIcon from '../components/BrandIcon'
import MemberCard from '../components/MemberCard'
import { mailto } from '../data/contact'
import { DISCORD_URL } from '../data/events'
import { communityPartners, ecosystemPartners, techPartners } from '../data/partners'
import './PartnersPage.css'

function Crosses() {
  return (
    <>
      <span className="cross cross--l" aria-hidden="true" />
      <span className="cross cross--r" aria-hidden="true" />
    </>
  )
}

const monoColors = [
  ['#7c3aed', '#4f46e5'],
  ['#0ea5e9', '#2563eb'],
  ['#f97316', '#e11d48'],
  ['#16a34a', '#0d9488'],
  ['#141415', '#3f3f46'],
]

// Each logo-less partner gets its own colour, in list order.
const monoNames = communityPartners.filter((p) => !p.logo).map((p) => p.name)

function monoStyle(name) {
  const i = Math.max(0, monoNames.indexOf(name))
  const [from, to] = monoColors[i % monoColors.length]
  return { background: `linear-gradient(135deg, ${from}, ${to})` }
}

function Logo({ partner, className = '' }) {
  if (!partner.logo) {
    const initials = partner.mono || partner.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2)
    return <span className={`pt-mono ${className}`} style={monoStyle(partner.name)} aria-hidden="true">{initials}</span>
  }
  return <img src={partner.logo} alt="" className={`${className}${partner.tall ? ' is-tall' : ''}`.trim() || undefined} loading="lazy" decoding="async" />
}

// A few community logos floating around the hero.
const floaters = communityPartners.filter((p) => p.logo).slice(0, 7)

export default function PartnersPage({ onNavigate }) {
  const total = communityPartners.length + techPartners.length + ecosystemPartners.length
  const [openCard, setOpenCard] = useState(null)

  // Shared links (/partners?card=alien-society) open the card straight away.
  useEffect(() => {
    const slug = new URLSearchParams(window.location.search).get('card')
    const match = communityPartners.find((p) => p.card && p.slug === slug)
    if (match) setOpenCard(match)
  }, [])

  const showCard = (p) => {
    setOpenCard(p)
    window.history.replaceState(window.history.state, '', `/partners?card=${p.slug}`)
  }
  const hideCard = useCallback(() => {
    setOpenCard(null)
    window.history.replaceState(window.history.state, '', '/partners')
  }, [])

  const goHome = (e) => {
    e.preventDefault()
    onNavigate?.('/')
  }

  return (
    <div className="pt-page">
      <div className="container pt-page__top">
        <a href="/" onClick={goHome} className="pt-page__back">
          <ArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
          <span>Back to Stackfolk</span>
        </a>
        <span className="chip pt-page__pill">
          <span className="live-dot" />
          {total}+ partners and counting
        </span>
      </div>

      {/* Hero */}
      <section className="section section--ruled pt-hero">
        <Crosses />
        <div className="container pt-hero__grid">
          <div className="pt-hero__copy">
            <Eyebrow>Our partners</Eyebrow>
            <h1 className="h-section pt-hero__title">
              Built with <span className="mark">the best</span>
              <br />
              <span className="dim">crews around.</span>
            </h1>
            <p className="lede pt-hero__lede">
              Communities, companies and the people behind them. Every hackathon, workshop and meetup we run is
              made possible by the folks on this page.
            </p>
            <dl className="pt-stats">
              <div><dt>Communities</dt><dd>{communityPartners.length}</dd></div>
              <div><dt>Tech partners</dt><dd>{techPartners.length}</dd></div>
              <div><dt>Ecosystem</dt><dd>{ecosystemPartners.length}</dd></div>
            </dl>
          </div>

          <div className="pt-cloud" aria-hidden="true">
            <span className="pt-cloud__ring pt-cloud__ring--1" />
            <span className="pt-cloud__ring pt-cloud__ring--2" />
            <span className="pt-cloud__core">
              <img src="/favicon-32.png" alt="" width="32" height="32" />
            </span>
            {floaters.map((p, i) => (
              <span key={p.name} className="pt-float" style={{ '--i': i, '--n': floaters.length }}>
                <img src={p.logo} alt="" loading="lazy" decoding="async" />
              </span>
            ))}
            <SparkleFour className="sticker pt-cloud__sparkle" size={44} rotate={14} />
          </div>
        </div>
      </section>

      {/* Community partners */}
      <section className="section section--ruled" id="community">
        <Crosses />
        <div className="container">
          <div className="sec-head">
            <div>
              <Eyebrow num="01">Community partners</Eyebrow>
              <h2 className="h-section">
                Communities we <span className="mark">build with.</span>
              </h2>
            </div>
            <p className="lede">
              Developer clubs, founder circles and creator hubs that co-host, share and show up. Together we put
              thousands of builders in the same room.
            </p>
          </div>

          <ul className="pt-comm">
            {communityPartners.map((p, i) => (
              <li key={p.name} className={`pt-card${p.card ? ' pt-card--feature' : ''}`} style={{ '--r': `${(i % 3) - 1}deg` }}>
                {p.card ? (
                  <button type="button" className="pt-card__open" onClick={() => showCard(p)}>
                    <span className="sr-only">Open the {p.name} card</span>
                  </button>
                ) : null}
                {p.card ? (
                  <span className="pt-card__badge"><Sparkles size={11} strokeWidth={2.4} aria-hidden="true" />Part of Stackfolk</span>
                ) : (
                  <span className="pt-card__badge"><Users size={11} strokeWidth={2.4} aria-hidden="true" />Community</span>
                )}
                <div className="pt-card__logo">
                  <Logo partner={p} />
                </div>
                <div className="pt-card__body">
                  <h3 className="pt-card__name">{p.name}</h3>
                  <span className="pt-card__cat">{p.category}</span>
                  {p.card ? <span className="pt-card__hint" aria-hidden="true">Open card <Arrow diagonal /></span> : null}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Tech partners */}
      <section className="section section--ruled" id="tech">
        <Crosses />
        <div className="container">
          <div className="sec-head">
            <div>
              <Eyebrow num="02">Tech partners</Eyebrow>
              <h2 className="h-section">
                The tools behind <span className="dim">the builds.</span>
              </h2>
            </div>
            <p className="lede">
              AI labs, developer platforms and hardware brands that back our hackathons with credits, prizes and
              mentors.
            </p>
          </div>
          <ul className="pt-wall">
            {techPartners.map((p) => (
              <li key={p.name} className="pt-tile">
                <span className="pt-tile__logo"><Logo partner={p} /></span>
                <span className="pt-tile__name">{p.name}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Ecosystem */}
      <section className="section section--ruled" id="ecosystem">
        <Crosses />
        <div className="container">
          <div className="sec-head">
            <div>
              <Eyebrow num="03">Ecosystem partners</Eyebrow>
              <h2 className="h-section">
                Good company <span className="dim">to keep.</span>
              </h2>
            </div>
            <p className="lede">
              Banks, investors, media, venues and the snack people who kept everyone going.
            </p>
          </div>
          <ul className="pt-wall">
            {ecosystemPartners.map((p) => (
              <li key={p.name} className="pt-tile">
                <span className="pt-tile__logo"><Logo partner={p} /></span>
                <span className="pt-tile__name">{p.name}</span>
                <span className="pt-tile__cat">{p.category}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* CTA */}
      <section className="section section--ruled">
        <Crosses />
        <div className="container">
          <div className="pt-cta">
            <PartyPopper className="sticker pt-cta__sticker" size={80} rotate={-12} aria-hidden="true" />
            <div className="pt-cta__copy">
              <span className="pt-cta__eyebrow">Run a community?</span>
              <h2 className="pt-cta__title">
                Let&apos;s build something <span>together.</span>
              </h2>
              <p className="pt-cta__text">
                Co-host a hackathon, swap speakers or bring your members to our next event. Drop us a line.
              </p>
            </div>
            <div className="pt-cta__actions">
              <a href={mailto('Community partnership with Stackfolk')} className="btn btn--accent">
                Become a partner <Arrow />
              </a>
              <a href={DISCORD_URL} target="_blank" rel="noopener noreferrer" className="btn btn--light">
                <BrandIcon name="discord" size={17} />
                Say hi on Discord
              </a>
            </div>
          </div>
        </div>
      </section>

      {openCard ? <MemberCard partner={openCard} onClose={hideCard} /> : null}
    </div>
  )
}
