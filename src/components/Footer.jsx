/* eslint-disable react/prop-types */
import { CalendarDays } from 'lucide-react'
import BrandIcon from './BrandIcon'
import './Footer.css'

const footerLinks = {
  'Zero-Hack': [
    ['10 January', '#event'],
    ['The five tracks', '#hackathons'],
    ['How the day runs', '#program'],
    ['Apply now', '#apply'],
  ],
  Community: [
    ['Discord', '#'],
    ['X / Twitter', '#'],
    ['GitHub', '#'],
    ['Luma', '#'],
  ],
  Ecosystem: [
    ['Partners', '#sponsors'],
    ['Past Events', '#past-events'],
    ['FAQ', '#faq'],
    ['Why we exist', '#hero'],
  ],
}

const socials = [
  { label: 'LinkedIn', href: 'https://www.linkedin.com/company/stackfolks/', icon: <BrandIcon name="linkedin" size={16} /> },
  { label: 'Instagram', href: 'https://www.instagram.com/stackfolk/', icon: <BrandIcon name="instagram" size={16} /> },
  { label: 'Discord', icon: <BrandIcon name="discord" size={16} /> },
  { label: 'X / Twitter', icon: <BrandIcon name="x" size={15} /> },
  { label: 'GitHub', icon: <BrandIcon name="github" size={16} /> },
  { label: 'Luma', icon: <CalendarDays size={16} strokeWidth={1.75} /> },
]

export default function Footer({ onOpenApply }) {
  return (
    <footer className="footer">
      <div className="footer__panel">
        <div className="container">
          <div className="footer__top">
            <div className="footer__brand">
              <p className="footer__tagline">Ideas, code, impact. Eight hours to build something real, together.</p>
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
                  {links.map(([label, href]) => (
                    <li key={label}>
                      {href === '#apply' ? (
                        <button type="button" className="footer__link" onClick={onOpenApply}>{label}</button>
                      ) : (
                        <a href={href} className="footer__link">{label}</a>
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

          <div className="footer__bottom">
            <span>Organised by Stackfolk · Zero-Hack #1, 10 January · All rights reserved.</span>
            <span className="footer__lets-build">
              <span className="live-dot" />
              LET&apos;S BUILD
            </span>
          </div>
        </div>
      </div>
    </footer>
  )
}
