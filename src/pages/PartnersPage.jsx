/* eslint-disable react/prop-types */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Search, X } from 'lucide-react'
import Arrow from '../components/Arrow'
import BrandIcon from '../components/BrandIcon'
import MemberCard from '../components/MemberCard'
import { useContent, useSettings } from '../hooks/useContent'
import './PartnersPage.css'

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

// A partner with a card title gets a shareable card, opened from /partners?card=<slug>.
const withCard = (p) => (p.cardTitle ? {
  ...p,
  slug: p.slug || p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''),
  card: { mark: p.cardMark || p.logo, title: p.cardTitle, country: p.cardCountry },
} : p)

export default function PartnersPage() {
  const { discord, mailto } = useSettings()
  const community = useContent('community')
  const communityPartners = useMemo(() => community.map(withCard), [community])
  const techPartners = useContent('tech')
  const ecosystemPartners = useContent('ecosystem')
  const [group, setGroup] = useState('All')
  const [query, setQuery] = useState('')
  const groups = { Communities: communityPartners, 'Tech sponsors': techPartners, Ecosystem: ecosystemPartners }
  const all = Object.values(groups).flat()
  const results = (groups[group] || all).filter(p =>
    [p.name, p.category].some(value => value?.toLowerCase().includes(query.trim().toLowerCase()))
  )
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

  return (
    <div className="pt-page container">
      <section className="pt-hero">
        <div>
          <h1>Meet our <em className="mark">partners.</em></h1>
          <p>These communities and sponsors help us bring builders together at hackathons, workshops and meetups.</p>
          <a href={mailto('Partnership with Stackfolk')} className="btn btn--dark">Become a partner <Arrow /></a>
        </div>
        <img src="/home/partners.webp" width="1440" height="576" alt="Two builders fitting puzzle pieces together" />
      </section>

      <section aria-label="Partner directory">
        <div className="pt-tools">
          <div role="group" aria-label="Filter by partnership">
            {Object.entries({ All: all, ...groups }).map(([label, list]) => (
              <button type="button" key={label} aria-pressed={group === label} onClick={() => setGroup(label)}>
                {label} <span>{list.length}</span>
              </button>
            ))}
          </div>
          <label>
            <Search size={18} />
            <input aria-label="Search partners" placeholder="Search partners" value={query} onChange={e => setQuery(e.target.value)} />
            {query && <button type="button" aria-label="Clear search" onClick={() => setQuery('')}><X size={16} /></button>}
          </label>
        </div>
        <p className="sr-only" role="status">{results.length} partners</p>
        <ul className="pt-cards" key={group}>
          {results.map((p, i) => (
            <li key={p.name + i} className="pt-card" style={{ '--order': Math.min(i, 7) }}>
              {p.card && (
                <button type="button" className="pt-card__open" onClick={() => showCard(p)} aria-label={'Open the ' + p.name + ' card'}>
                  <Arrow diagonal />
                </button>
              )}
              <span className="pt-card__logo"><Logo partner={p} /></span>
              <h3>{p.name}</h3>
              <span>{p.category}</span>
            </li>
          ))}
        </ul>
        {!results.length && <p className="pt-empty">No matching partners. <button type="button" onClick={() => { setGroup('All'); setQuery('') }}>Show everyone</button></p>}
      </section>
      <section className="pt-cta">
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
      </section>

      {openCard ? <MemberCard partner={openCard} onClose={hideCard} /> : null}
    </div>
  )
}
