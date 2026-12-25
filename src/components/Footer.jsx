/* eslint-disable react/prop-types */
import { CalendarDays, Sun, Moon } from 'lucide-react'
import BrandIcon from './BrandIcon'
import { CONTACT_EMAIL, mailto } from '../data/contact'
import './Footer.css'

const footerLinks = {
  'Zero-Hack': [
    ['Overview', '/zerohack', false, '/zerohack'],
    ['The five tracks', '/zerohack#hackathons', false, '/zerohack', '#hackathons'],
    ['How the day runs', '/zerohack#program', false, '/zerohack', '#program'],
    ['FAQ', '/zerohack#faq', false, '/zerohack', '#faq'],
  ],
  Community: [
    ['Discord', 'https://discord.gg/99RFbZrUXk', true],
    ['Instagram', 'https://www.instagram.com/stackfolk', true],
    ['LinkedIn', 'https://www.linkedin.com/company/stackfolks/', true],
    ['X / Twitter', 'https://x.com/stackfolk_', true],
  ],
  Stackfolk: [
    ['Events', '/events', false, '/events'],
    ['Services', '/services', false, '/services'],
    ['Jobs', '/jobs', false, '/jobs'],
    ['AppStorm', '/appstorm', false, '/appstorm'],
    ['Roadmap', '/roadmap', false, '/roadmap'],
    ['Past Events', '/events#past-events', false, '/events', '#past-events'],
    ['Partners', '/#past-sponsors', false, '/', '#past-sponsors'],
  ],
}

const socials = [
  { label: 'LinkedIn', href: 'https://www.linkedin.com/company/stackfolks/', icon: <BrandIcon name="linkedin" size={16} /> },
  { label: 'Instagram', href: 'https://www.instagram.com/stackfolk', icon: <BrandIcon name="instagram" size={16} /> },
  { label: 'Discord', href: 'https://discord.gg/99RFbZrUXk', icon: <BrandIcon name="discord" size={16} /> },
  { label: 'X / Twitter', href: 'https://x.com/stackfolk_', icon: <BrandIcon name="x" size={15} /> },
  { label: 'GitHub', icon: <BrandIcon name="github" size={16} /> },
  { label: 'Luma', icon: <CalendarDays size={16} strokeWidth={1.75} /> },
]

export default function Footer({ onOpenApply, theme = 'light', onToggleTheme, onNavigate }) {
  return (
    <footer className="footer">
      <div className="footer__panel">
        <div className="container">
          <div className="footer__top">
            <div className="footer__brand">
              <p className="footer__tagline">Ideas, code, impact. Eight hours to build something real, together.</p>
              <a href={mailto()} className="footer__link footer__email">{CONTACT_EMAIL}</a>
              <div className="footer__social">
                {socials.map((s) => (
                  <a
                    key={s.label}
                    href={s.href || '#'}
                    className="footer__social-link"
                    aria-label={s.label}
                    target={s.href ? '_blank' : undefined}
                    rel={s.href ? 'noopener noreferrer' : undefined}
                  >
                    {s.icon}
                  </a>
                ))}
              </div>
            </div>

            {Object.entries(footerLinks).map(([section, links]) => (
              <div key={section} className="footer__col">
                <div className="footer__col-title">{section}</div>
                <ul>
                  {links.map(([label, href, external, routeTarget, hashTarget]) => (
                    <li key={label}>
                      {href === '#apply' ? (
                        <button type="button" className="footer__link" onClick={onOpenApply}>{label}</button>
                      ) : (
                        <a
                          href={href}
                          className="footer__link"
                          target={external ? '_blank' : undefined}
                          rel={external ? 'noopener noreferrer' : undefined}
                          onClick={!external && routeTarget && onNavigate ? (e) => {
                            e.preventDefault()
                            onNavigate(routeTarget, hashTarget || '')
                          } : undefined}
                        >
                          {label}
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="footer__wordmark" aria-hidden="true" data-progress>
            <img src="/logo-light.png" alt="" loading="lazy" />
          </div>

          <a href="https://www.hackers-cult.xyz/" target="_blank" rel="noopener noreferrer" className="footer__backer">
            <span>Stackfolk is backed by</span>
            <img src="/partners/hackers-cult.png" alt="Hackers Cult" width="418" height="117" loading="lazy" />
          </a>

          <div className="footer__bottom">
            <span>Organised by Stackfolk · Zero-Hack #1, 20 Jan 2027 · All rights reserved.</span>
            <div className="footer__bottom-right">
              <button
                type="button"
                className="theme-toggle"
                onClick={onToggleTheme}
                aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                aria-pressed={theme === 'dark'}
              >
                <span className={`theme-toggle__opt ${theme === 'light' ? 'is-active' : ''}`}>
                  <Sun size={13} strokeWidth={2} aria-hidden="true" />
                  Light
                </span>
                <span className={`theme-toggle__opt ${theme === 'dark' ? 'is-active' : ''}`}>
                  <Moon size={13} strokeWidth={2} aria-hidden="true" />
                  Dark
                </span>
              </button>
              <span className="footer__lets-build">
                <span className="live-dot" />
                LET&apos;S BUILD
              </span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}
