/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react'
import Arrow from './Arrow'
import { onScroll } from '../lib/scroll'
import './Navbar.css'

const homeLinks = [
  { label: 'Current event', href: '#current-event' },
  { label: 'What you get', href: '#ecosystem' },
  { label: 'Past events', href: '#past-events' },
  { label: 'Partners', href: '#past-sponsors' },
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
  { label: 'Roadmap', href: '/roadmap', isRoute: true },
  { label: '← Stackfolk', href: '/', isRoute: true },
]

const eventsLinks = [
  { label: 'Live now', href: '#live' },
  { label: 'Up next', href: '#upcoming' },
  { label: 'Been there', href: '#past' },
  { label: 'Jobs', href: '/jobs', isRoute: true },
  { label: 'Roadmap', href: '/roadmap', isRoute: true },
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
  { label: 'Roadmap', href: '/roadmap', isRoute: true },
  { label: '← Stackfolk', href: '/', isRoute: true },
]

const roadmapLinks = [
  { label: 'Events', href: '/events', isRoute: true },
  { label: 'Past events', href: '/#past-events', isRoute: true, hash: '#past-events' },
  { label: 'Partners', href: '/#past-sponsors', isRoute: true, hash: '#past-sponsors' },
  { label: 'AppStorm', href: '/appstorm', isRoute: true },
  { label: '← Stackfolk', href: '/', isRoute: true },
]

export default function Navbar({ onOpenApply, theme = 'light', route = '/', onNavigate }) {
  const navLinks =
    route === '/appstorm'
      ? appStormLinks
      : route === '/zerohack'
        ? zeroHackLinks
        : route === '/roadmap'
          ? roadmapLinks
          : route === '/events'
            ? eventsLinks
            : route === '/jobs'
              ? jobsLinks
              : route === '/services'
                ? servicesLinks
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
                  onNavigate(link.hash ? '/' : link.href, link.hash || '')
                } : undefined}
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="nav__end">
          <button type="button" onClick={onOpenApply} className="btn btn--dark btn--sm nav__cta">
            Apply now
            <Arrow />
          </button>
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
        {navLinks.map((link, i) => (
          <a
            key={link.label}
            href={link.href}
            className="nav__menu-link"
            onClick={(e) => {
              setOpen(false)
              if (link.isRoute && onNavigate) {
                e.preventDefault()
                onNavigate(link.hash ? '/' : link.href, link.hash || '')
              }
            }}
          >
            <span className="nav__menu-num">0{i + 1}</span>
            {link.label}
          </a>
        ))}
        <button
          type="button"
          className="btn btn--dark nav__menu-cta"
          onClick={() => {
            setOpen(false)
            onOpenApply?.()
          }}
        >
          Apply for AppStorm
          <Arrow />
        </button>
      </div>
    </header>
  )
}
