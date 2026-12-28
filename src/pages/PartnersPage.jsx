/* eslint-disable react/prop-types */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Plus } from 'lucide-react'
import Eyebrow from '../components/Eyebrow'
import Arrow from '../components/Arrow'
import BrandIcon from '../components/BrandIcon'
import LogoOrbit from '../components/LogoOrbit'
import MemberCard from '../components/MemberCard'
import { useContent, useSettings } from '../hooks/useContent'
import './PartnersPage.css'

function Crosses() {
  return (
    <>
      <span className="cross cross--l" aria-hidden="true" />
      <span className="cross cross--r" aria-hidden="true" />
    </>
  )
}

function Logo({ partner }) {
  if (!partner.logo) {
    const initials = partner.mono || partner.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2)
    return <span className="pt-mono" aria-hidden="true">{initials}</span>
  }
  return (
    <img
      src={partner.card?.mark || partner.logo}
      alt=""
      className={partner.tall || partner.card ? 'is-tall' : undefined}
      loading="lazy"
      decoding="async"
    />
  )
}

function SectionHead({ label, title, children }) {
  return (
    <div className="pt-head">
      <div>
        <Eyebrow>{label}</Eyebrow>
        <h2 className="pt-head__title">{title}</h2>
      </div>
      <p className="pt-head__text">{children}</p>
    </div>
  )
}

// The last cell fills what is left of the last row, for each number of columns.
const left = (count, columns) => columns - (count % columns)

function Wall({ partners, invite, href }) {
  const n = partners.length
  return (
    <ul className="pt-grid" style={{ '--left-6': left(n, 6), '--left-4': left(n, 4), '--left-2': left(n, 2) }}>
      {partners.map((p, i) => (
        <li key={`${p.name}-${i}`} className="pt-cell">
          <span className="pt-cell__logo"><Logo partner={p} /></span>
          <span className="pt-cell__name">{p.name}</span>
          {p.category ? <span className="pt-cell__cat">{p.category}</span> : null}
        </li>
      ))}
      <li className="pt-cell pt-cell--invite"><a href={href}>{invite} <Arrow /></a></li>
    </ul>
  )
}

// The border of a card lights up near the pointer
const glow = (e) => {
  const card = e.target.closest('.pt-card')
  if (!card) return
  const box = card.getBoundingClientRect()
  card.style.setProperty('--x', `${e.clientX - box.left}px`)
  card.style.setProperty('--y', `${e.clientY - box.top}px`)
}

// A partner with a card title gets a shareable card, opened from /partners?card=<slug>.
const withCard = (p) => (p.cardTitle ? {
  ...p,
  slug: p.slug || p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''),
  card: { mark: p.cardMark || p.logo, title: p.cardTitle, country: p.cardCountry },
} : p)

export default function PartnersPage({ onNavigate }) {
  const { discord, mailto } = useSettings()
  const community = useContent('community')
  const communityPartners = useMemo(() => community.map(withCard), [community])
  const techPartners = useContent('tech')
  const ecosystemPartners = useContent('ecosystem')
  const groups = [
    { id: 'community', label: 'Communities', count: communityPartners.length },
    { id: 'tech', label: 'Tech sponsors', count: techPartners.length },
    { id: 'ecosystem', label: 'Ecosystem', count: ecosystemPartners.length },
  ]
  const [openCard, setOpenCard] = useState(null)

  // Shared links (/partners?card=alien-society) open the card straight away.
  useEffect(() => {
    const slug = new URLSearchParams(window.location.search).get('card')
    const match = communityPartners.find((p) => p.card && p.slug === slug)
    if (match) setOpenCard(match)
  }, [communityPartners])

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
          <ArrowLeft size={15} strokeWidth={2} aria-hidden="true" />
          <span>Back to Stackfolk</span>
        </a>
      </div>

      {/* Hero */}
      <section className="pt-hero">
        <div className="container pt-hero__grid">
          <div>
            <h1 className="pt-hero__title">The partners behind every Stackfolk event.</h1>
            <p className="pt-hero__lede">
              Communities, technology companies and sponsors who help us run hackathons, workshops and meetups.
            </p>
            <a href={mailto('Partnership with Stackfolk')} className="btn btn--dark">
              Become a partner <Arrow />
            </a>
            <ul className="pt-index">
              {groups.map((g) => (
                <li key={g.id}>
                  <a href={`#${g.id}`}><strong>{g.count}</strong>{g.label}</a>
                </li>
              ))}
            </ul>
          </div>
          <LogoOrbit outer={communityPartners} inner={techPartners} />
        </div>
      </section>

      {/* Community partners */}
      <section className="section section--ruled pt-section" id="community">
        <Crosses />
        <div className="container">
          <SectionHead label="Community partners" title="Communities we build with">
            Developer clubs, founder circles and creator hubs that co-host events and bring their members along.
          </SectionHead>
          <ul className="pt-cards" onPointerMove={glow}>
            {communityPartners.map((p, i) => (
              <li key={`${p.name}-${i}`} className={`pt-card${p.card ? ' pt-card--link' : ''}`}>
                {p.card ? (
                  <button type="button" className="pt-card__open" onClick={() => showCard(p)}>
                    <span className="sr-only">Open the {p.name} card</span>
                  </button>
                ) : null}
                <span className="pt-card__logo"><Logo partner={p} /></span>
                <h3 className="pt-card__name">{p.name}</h3>
                <span className="pt-card__cat">{p.category}</span>
                {p.card ? <span className="pt-card__arrow" aria-hidden="true"><Arrow diagonal /></span> : null}
              </li>
            ))}
            <li className="pt-card pt-card--join">
              <a href={mailto('Community partnership with Stackfolk')}>
                <Plus size={22} strokeWidth={1.6} aria-hidden="true" />
                Add your community
              </a>
            </li>
          </ul>
        </div>
      </section>

      {/* Tech partners */}
      <section className="section section--ruled pt-section" id="tech">
        <Crosses />
        <div className="container">
          <SectionHead label="Tech partners" title="Our sponsor partners">
            The tech companies that sponsor Stackfolk, from AI labs and developer platforms to hardware brands.
          </SectionHead>
          <Wall partners={techPartners} invite="Sponsor an event" href={mailto('Sponsoring Stackfolk')} />
        </div>
      </section>

      {/* Ecosystem */}
      <section className="section section--ruled pt-section" id="ecosystem">
        <Crosses />
        <div className="container">
          <SectionHead label="Ecosystem partners" title="More sponsors and supporters">
            Banks, investors, media, venues and brands that have supported our events.
          </SectionHead>
          <Wall partners={ecosystemPartners} invite="Support an event" href={mailto('Partnership with Stackfolk')} />
        </div>
      </section>

      {/* CTA */}
      <section className="section section--ruled pt-section">
        <Crosses />
        <div className="container">
          <div className="pt-cta">
            <div className="pt-cta__copy">
              <h2 className="pt-cta__title">
                Let&apos;s work together
              </h2>
              <p className="pt-cta__text">
                Co-host a hackathon, sponsor an event or bring your members to the next one.
              </p>
            </div>
            <div className="pt-cta__actions">
              <a href={mailto('Community partnership with Stackfolk')} className="btn btn--accent">
                Become a partner <Arrow />
              </a>
              <a href={discord} target="_blank" rel="noopener noreferrer" className="btn btn--light">
                <BrandIcon name="discord" size={17} />
                Join our Discord
              </a>
            </div>
          </div>
        </div>
      </section>

      {openCard ? <MemberCard partner={openCard} onClose={hideCard} /> : null}
    </div>
  )
}
