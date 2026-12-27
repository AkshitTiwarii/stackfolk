/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react'
import Arrow from './Arrow'
import Avatar from '../community/Avatar'
import { useSettings } from '../hooks/useContent'
import { useSession } from '../hooks/useSession'
import { onScroll } from '../lib/scroll'
import './Navbar.css'

const homeLinks = [
  { label: 'What you get', href: '#ecosystem' },
  { label: 'Community', href: '/feed', isRoute: true },
  { label: 'Partners', href: '/partners', isRoute: true },
  { label: 'Events', href: '/events', isRoute: true },
  { label: 'Services', href: '/services', isRoute: true },
  { label: 'Jobs', href: '/jobs', isRoute: true },
]

const servicesLinks = [
  { label: 'What we do', href: '#services' },
  { label: 'How it works', href: '#process' },
  { label: 'Contact', href: '#contact' },
  { label: 'Events', href: '/events', isRoute: true },
  { label: '← Stackfolk', href: '/', isRoute: true },
]

const jobsLinks = [
  { label: 'Roles', href: '#roles' },
  { label: 'Events', href: '/events', isRoute: true },
  { label: 'Locations', href: '/locations', isRoute: true },
  { label: '← Stackfolk', href: '/', isRoute: true },
]

const eventsLinks = [
  { label: 'Featured', href: '#featured' },
  { label: 'All events', href: '#all-events' },
  { label: 'Photos', href: '#past-events' },
  { label: 'Jobs', href: '/jobs', isRoute: true },
  { label: 'Locations', href: '/locations', isRoute: true },
  { label: '← Stackfolk', href: '/', isRoute: true },
]

const appStormLinks = [
  { label: 'Overview', href: '#overview' },
  { label: 'Timeline', href: '#timeline' },
  { label: 'Perks', href: '#perks' },
  { label: 'How to join', href: '#join' },
  { label: 'Events', href: '/events', isRoute: true },
  { label: '← Stackfolk', href: '/', isRoute: true },
]

const zeroHackLinks = [
  { label: 'The ticket', href: '#event' },
  { label: 'The day', href: '#program' },
  { label: 'Tracks', href: '#hackathons' },
  { label: 'Partners', href: '#sponsors' },
  { label: 'Locations', href: '/locations', isRoute: true },
  { label: '← Stackfolk', href: '/', isRoute: true },
]

const partnersLinks = [
  { label: 'Communities', href: '#community' },
  { label: 'Tech', href: '#tech' },
  { label: 'Ecosystem', href: '#ecosystem' },
  { label: 'Events', href: '/events', isRoute: true },
  { label: '← Stackfolk', href: '/', isRoute: true },
]

const locationsLinks = [
  { label: 'Events', href: '/events', isRoute: true },
  { label: 'Past events', href: '/events#past-events', isRoute: true, path: '/events', hash: '#past-events' },
  { label: 'Partners', href: '/partners', isRoute: true },
  { label: 'AppStorm', href: '/appstorm', isRoute: true },
  { label: '← Stackfolk', href: '/', isRoute: true },
]

export default function Navbar({ theme = 'light', route = '/', onNavigate }) {
  const { discord } = useSettings()
  const { user } = useSession()
  const account = { label: user ? 'Dashboard' : 'Sign in', href: user ? '/me' : '/login', isRoute: true }
  const navLinks =
    route === '/appstorm'
      ? appStormLinks
      : route === '/zerohack'
        ? zeroHackLinks
        : route === '/locations'
          ? locationsLinks
          : route.startsWith('/events')
            ? eventsLinks
            : route === '/jobs'
              ? jobsLinks
              : route === '/services'
                ? servicesLinks
                : route === '/partners'
                  ? partnersLinks
                  : homeLinks
  const [scrolled, setScrolled] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [open, setOpen] = useState(false)
  const [current, setCurrent] = useState('')
  const barRef = useRef(null)

  // Scroll state: shadow once scrolled, tuck away while scrolling down, progress line.
  useEffect(() => {
    let lastY = 0
    return onScroll(({ scroll, vh }) => {
      setScrolled(scroll > 24)
      if (Math.abs(scroll - lastY) > 6) {
        setHidden(scroll > lastY && scroll > vh * 0.9)
        lastY = scroll
      }
      const max = document.documentElement.scrollHeight - vh
      barRef.current?.style.setProperty('--progress', max > 0 ? (scroll / max).toFixed(4) : 0)
    })
  }, [])

  // Which section sits under the middle of the screen right now (none over the hero)
  useEffect(() => {
    let spans = []
    const measure = () => {
      spans = navLinks
        .filter((l) => !l.isRoute && l.href.startsWith('#'))
        .map((l) => document.querySelector(l.href))
        .filter(Boolean)
        .map((el) => {
          const r = el.getBoundingClientRect()
          return { id: `#${el.id}`, top: r.top + window.scrollY, bottom: r.bottom + window.scrollY }
        })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(document.body)
    const off = onScroll(({ scroll, vh }) => {
      const line = scroll + (vh || window.innerHeight) * 0.45
      const hit = spans.find((s) => line >= s.top && line < s.bottom)
      setCurrent(hit ? hit.id : '')
    })
    return () => {
      off()
      ro.disconnect()
    }
  }, [navLinks])

  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <header className={`nav ${scrolled ? 'nav--scrolled' : ''} ${open ? 'nav--open' : ''} ${hidden && !open ? 'nav--hidden' : ''}`}>
      <nav className="nav__bar" aria-label="Main">
        <a
          href="/"
          className="nav__logo"
          aria-label="Stackfolk home"
          onClick={(e) => {
            if (onNavigate) {
              e.preventDefault()
              onNavigate('/')
            }
          }}
        >
          <img src={theme === 'dark' ? '/logo-light.png' : '/logo-dark.png'} alt="Stackfolk" width="1225" height="250" />
        </a>

        <ul className="nav__links">
          {navLinks.map((link) => (
            <li key={link.label}>
              <a
                href={link.href}
                className="nav__link"
                aria-current={
                  link.isRoute
                    ? (route === link.href ? 'page' : undefined)
                    : (current === link.href ? 'true' : undefined)
                }
                onClick={link.isRoute && onNavigate ? (e) => {
                  e.preventDefault()
                  onNavigate(link.path || (link.hash ? '/' : link.href), link.hash || '')
                } : undefined}
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="nav__end">
          <a
            href={account.href}
            className={`nav__link nav__account ${user ? 'nav__account--in' : ''}`}
            aria-label={account.label}
            title={account.label}
            onClick={onNavigate ? (e) => {
              e.preventDefault()
              onNavigate(account.href)
            } : undefined}
          >
            {user ? <Avatar user={user} size={36} /> : account.label}
          </a>
          <a href={discord} target="_blank" rel="noopener noreferrer" className="btn btn--dark btn--sm nav__cta">
            Join us
            <Arrow />
          </a>
          <button
            type="button"
            className="nav__toggle"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="nav-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
          >
            <span /><span />
          </button>
        </div>
        <span className="nav__progress" ref={barRef} aria-hidden="true" />
      </nav>

      <div id="nav-menu" className="nav__menu" hidden={!open}>
        {[...navLinks, ...(route === '/' ? [] : [homeLinks[1]]), account].map((link, i) => (
          <a
            key={link.label}
            href={link.href}
            className="nav__menu-link"
            onClick={(e) => {
              setOpen(false)
              if (link.isRoute && onNavigate) {
                e.preventDefault()
                onNavigate(link.path || (link.hash ? '/' : link.href), link.hash || '')
              }
            }}
          >
            <span className="nav__menu-num">0{i + 1}</span>
            {link.label}
          </a>
        ))}
        <a
          href={discord}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn--dark nav__menu-cta"
          onClick={() => setOpen(false)}
        >
          Join us
          <Arrow />
        </a>
      </div>
    </header>
  )
}
