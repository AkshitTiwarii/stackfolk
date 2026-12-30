/* eslint-disable react/prop-types */
import { useContext, useEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, Compass, Globe2, Menu, X } from 'lucide-react'
import Link, { Navigate } from '../community/Link'
import Footer from '../components/Footer'
import { useContent } from '../hooks/useContent'
import { useSession } from '../hooks/useSession'
import { findCity, savePlace, zoneOf } from '../lib/places'
import NetworkPreview from '../sections/NetworkPreview'
import QuickSearch from '../components/QuickSearch'
import Flight from '../sections/Flight'
import PastEvents from '../sections/PastEvents'
import Locations from '../sections/Locations'
import { hackersCultPhotos } from '../data/events'
import './HomePage.css'

const navigation = [
  ['Feed', '/feed'], ['Builders', '/builders'], ['Communities', '/communities'],
  ['Events', '/events'], ['Jobs', '/jobs'], ['Services', '/services'],
]

export function HomeNav() {
  const { user } = useSession()
  const [open, setOpen] = useState(false)
  const header = useRef(null)
  const toggle = useRef(null)
  useEffect(() => {
    if (!open) return
    const closeOutside = (e) => {
      if (!header.current.contains(e.target)) setOpen(false)
    }
    const escape = (e) => {
      if (e.key === 'Escape') {
        setOpen(false)
        toggle.current.focus()
      }
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('focusin', closeOutside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('focusin', closeOutside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  return (
    <header className="home-nav" ref={header}>
      <Link to="/" onClick={() => setOpen(false)}><img className="home-logo" src="/logo-dark.png" alt="Stackfolk" width="1225" height="250" /></Link>
      <div className="home-nav__actions">
        <QuickSearch />
        <Link to={user ? '/me' : '/login'}>{user ? 'Dashboard' : 'Log in'}</Link>
        <Link className="home-button" to={user ? '/feed' : '/join'}>
          {user ? 'Open feed' : 'Join Stackfolk'} <ArrowUpRight size={17} />
        </Link>
        <button ref={toggle} className="home-menu" type="button" onClick={() => setOpen(!open)}
          aria-expanded={open} aria-controls="home-links" aria-label={open ? 'Close menu' : 'Open menu'}>
          {open ? <X /> : <Menu />}
        </button>
      </div>
      <nav id="home-links" className={open ? 'is-open' : ''} aria-label="Main">
        {navigation.map(([label, path]) => <Link key={path} to={path} onClick={() => setOpen(false)}>{label}</Link>)}
      </nav>
    </header>
  )
}

function HomeHero({ user }) {
  return (
    <section className="home-hero" id="hero">
      <h1>The social network <br />for <em>builders<svg viewBox="0 0 300 22" aria-hidden="true" preserveAspectRatio="none">
        <path d="M3 17C64 2 210 -4 290 9Q302 12 293 14C201 7 79 13 6 21Q-1 21 3 17Z" />
        <path d="M65 19Q164 6 264 16Q276 19 265 19Q168 14 67 22Z" />
      </svg></em>.</h1>
      <p>Meet developers, designers, and founders worldwide.<br /> Share your work, find teammates, and join hackathons.</p>
      <div className="home-hero__actions">
        <Link className="home-button" to={user ? '/feed' : '/join'}>
          {user ? 'Open your feed' : 'Join for free'} <ArrowRight size={19} />
        </Link>
        <Link className="home-button home-button--outline" to={user ? '/explore' : '/feed'}>
          <Compass size={19} strokeWidth={1.8} /> {user ? 'Explore' : 'Explore feed'}
        </Link>
      </div>
      <div className="home-world">
        <div className="home-note home-note--left" aria-hidden="true">
          Looking for a<br /> teammate!
          <svg viewBox="0 0 86 84">
            <path d="M64 3C5 10 5 56 32 43C62 28 14 13 13 44Q12 65 49 76M39 59Q43 69 53 76L33 80" />
          </svg>
        </div>
        <div className="home-note home-note--right" aria-hidden="true">
          Just shipped v1!
          <svg viewBox="0 0 86 84">
            <path d="M14 4C66 18 76 66 22 74M36 56Q28 67 18 74L40 80" />
          </svg>
        </div>
        <svg aria-hidden="true" className="home-arrows" viewBox="0 0 1000 120">
          <path d="M108 -29C60 -9 80 45 111 28C143 9 103 -12 100 26C98 49 123 65 138 90M136 72Q135 82 139 92L122 88" />
          <path d="M848 -38C789 -25 753 55 859 90M849 74Q855 86 863 91L843 96" />
        </svg>
        <img src="/home/builders.webp" width="2172" height="724"
          alt="Builders working and skating around the globe, from the Golden Gate Bridge to the Taj Mahal, Tokyo Tower and Marina Bay Sands." />
        <Flight />
      </div>
    </section>
  )
}

const regions = {
  Global: ['San Francisco', 'London', 'Singapore', 'Bengaluru'],
  Asia: ['Dubai', 'New Delhi', 'Singapore', 'Tokyo'],
  India: ['Bengaluru', 'New Delhi', 'Mumbai', 'Hyderabad'],
}

function EventPhotos() {
  const [index, setIndex] = useState(2)
  const next = (index + 1) % hackersCultPhotos.length
  return (
    <button type="button" className="home-photos" aria-label="Next event photo" onClick={() => setIndex(next)}>
      {[next, index].map(i => {
        const photo = hackersCultPhotos[i]
        return <img key={photo.name} src={photo.src} loading="lazy" alt={i === index ? photo.alt : ''} />
      })}
      <span><ArrowRight size={25} /></span>
    </button>
  )
}

function CityDirectory() {
  const [region, setRegion] = useState('Global')
  const [now, setNow] = useState(null)
  const navigate = useContext(Navigate)
  useEffect(() => {
    const tick = () => setNow(new Date())
    tick()
    const interval = setInterval(tick, 15000)
    return () => clearInterval(interval)
  }, [])
  const select = (city, country) => {
    savePlace({ city, country })
    navigate('/builders')
  }
  return (
    <section className="home-cities home-wrap" id="locations">
      <EventPhotos />
      <div>
        <h2>Find builders<br />in <em>your city.</em></h2>
        <div className="home-regions" role="group" aria-label="Choose a region">
          {Object.keys(regions).map((area) => (
            <button key={area} type="button" aria-pressed={area === region} onClick={() => setRegion(area)}>
              {area === 'Global' && <Globe2 size={16} />} {area}
            </button>
          ))}
        </div>
        {regions[region].map((city) => {
          const { country } = findCity(city)
          return (
            <button key={region + city} type="button" className="home-city" onClick={() => select(city, country)}
              aria-label={`Find builders in ${city}`}>
              {city}
              <span>{now?.toLocaleTimeString('en-US', { timeZone: zoneOf(city, country), hour: 'numeric', minute: '2-digit' })}</span>
              <ArrowUpRight size={21} />
            </button>
          )
        })}
        <Link to="/builders" className="home-more">Browse all cities <ArrowRight size={18} /></Link>
      </div>
    </section>
  )
}

function TechSponsors() {
  const sponsors = useContent('tech')
  if (!sponsors.length) return null
  return (
    <section id="tech-sponsors" className="home-tech home-wrap">
      <h2>Our <em>tech sponsors.</em></h2>
      <p>They have supported builders at our hackathons and workshops.</p>
      <ul>
        {sponsors.map(({ logo, name }) => (
          <li key={name}>{logo && <img src={logo} alt="" loading="lazy" decoding="async" />}<span>{name}</span></li>
        ))}
      </ul>
    </section>
  )
}

function Sponsors() {
  const sponsors = useContent('sponsors')
  if (!sponsors.length) return null
  return (
    <section id="past-sponsors" className="home-sponsors home-wrap">
      <h2>Past event partners</h2>
      <div>
        {sponsors.slice(0, 6).map(({ logo, name }) => (
          <img key={name} src={logo} alt={name} loading="lazy" />
        ))}
      </div>
    </section>
  )
}

function CommunityInvite() {
  return (
    <section className="home-invite">
      <h2>Bring <em>your people.</em></h2>
      <p>Give your community a place to chat, share updates, and host events.</p>
      <div>
        <Link className="home-button" to="/communities/new">Start a community <ArrowRight size={18} /></Link>
        <Link className="home-button home-button--outline" to="/communities">Browse communities</Link>
      </div>
    </section>
  )
}

export function HomeFooter(props) {
  return <Footer {...props} navigation={navigation} />
}

export default function HomePage({ onNavigate }) {
  const { user } = useSession()
  return (
    <Navigate.Provider value={onNavigate}>
      <div className="home">
        <HomeNav />
        <main>
          <HomeHero user={user} />
          <NetworkPreview />
          <PastEvents />
          <CityDirectory />
          <TechSponsors />
          <Sponsors />
          <CommunityInvite />
          <Locations id="where-we-work" />
        </main>
        <HomeFooter />
      </div>
    </Navigate.Provider>
  )
}
