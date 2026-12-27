/* eslint-disable react/prop-types */
import { CalendarDays, Sun, Moon } from 'lucide-react'
import BrandIcon from './BrandIcon'
import { useSettings } from '../hooks/useContent'
import './Footer.css'

const footerLinks = {
  Stackfolk: [
    ['Events', '/events', false, '/events'],
    ['Jobs', '/jobs', false, '/jobs'],
    ['Services', '/services', false, '/services'],
    ['Locations', '/locations', false, '/locations'],
    ['Partners', '/partners', false, '/partners'],
  ],
  Events: [
    ['AppStorm', '/appstorm', false, '/appstorm'],
    ['Zero-Hack', '/zerohack', false, '/zerohack'],
    ['Past Events', '/events#past-events', false, '/events', '#past-events'],
  ],
}

const socials = [
  { id: 'linkedin', label: 'LinkedIn', icon: <BrandIcon name="linkedin" size={16} /> },
  { id: 'instagram', label: 'Instagram', icon: <BrandIcon name="instagram" size={16} /> },
  { id: 'discord', label: 'Discord', icon: <BrandIcon name="discord" size={16} /> },
  { id: 'x', label: 'X / Twitter', icon: <BrandIcon name="x" size={15} /> },
  { id: 'github', label: 'GitHub', icon: <BrandIcon name="github" size={16} /> },
  { id: 'luma', label: 'Luma', icon: <CalendarDays size={16} strokeWidth={1.75} /> },
]

export default function Footer({ onOpenApply, theme = 'light', onToggleTheme, onNavigate }) {
  const settings = useSettings()
  const columns = {
    ...footerLinks,
    Community: [['Feed', '/feed', false, '/feed'], ...[['Discord', 'discord'], ['Instagram', 'instagram'], ['LinkedIn', 'linkedin'], ['X / Twitter', 'x']]
      .filter(([, id]) => settings[id])
      .map(([label, id]) => [label, settings[id], true])],
  }

  return (
    <footer className="footer">
      <div className="footer__panel">
        <div className="container">
          <div className="footer__top">
            <div className="footer__brand">
              <p className="footer__tagline">Hackathons, people and jobs for builders, all in one place.</p>
              <a href={settings.mailto()} className="footer__link footer__email">{settings.email}</a>
              <div className="footer__social">
                {socials.map((s) => (
                  <a
                    key={s.label}
                    href={settings[s.id] || '#'}
                    className="footer__social-link"
                    aria-label={s.label}
                    target={settings[s.id] ? '_blank' : undefined}
                    rel={settings[s.id] ? 'noopener noreferrer' : undefined}
                  >
                    {s.icon}
                  </a>
                ))}
              </div>
            </div>

            {Object.entries(columns).map(([section, links]) => (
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
            <span>© {new Date().getFullYear()} Stackfolk. All rights reserved.</span>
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
