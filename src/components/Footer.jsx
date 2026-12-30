/* eslint-disable react/prop-types */
import { useState } from 'react'
import { ArrowRight, ArrowUp, Moon, Sun } from 'lucide-react'
import { useSettings } from '../hooks/useContent'
import Link from '../community/Link'
import BrandIcon from './BrandIcon'
import './Footer.css'

const about = [
  ['Partners', '/partners'], ['Services', '/services'], ['Locations', '/locations'], ['ZeroHack', '/zerohack'],
]

function Wordmark() {
  return (
    <Link to="/" aria-label="Stackfolk home" className="folk-mark">
      <span aria-hidden="true">stackf</span>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <g className="folk-sun" fill="currentColor">
          {Array.from({ length: 16 }, (_, i) =>
            <path key={i} transform={'rotate(' + i * 22.5 + ' 60 60)'} d="M50 22 60 1 70 22Z" />)}
          <circle cx="60" cy="60" r="43" />
        </g>
        <g transform="rotate(-14 60 60)" fill="black">
          <ellipse cx="47" cy="50" rx="4" ry="9" />
          <ellipse cx="73" cy="50" rx="4" ry="9" />
          <path d="M35 67Q60 100 85 67M31 69l7-5m44 0 7 5" stroke="black" strokeWidth="4" strokeLinecap="round" fill="none" />
        </g>
      </svg>
      <span aria-hidden="true">lk</span>
    </Link>
  )
}

function Newsletter() {
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    const form = e.currentTarget
    const email = form.elements.email.value.trim()
    setBusy(true)
    setStatus('')
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }),
      })
      if (res.ok) {
        form.reset()
        setStatus('You’re on the list.')
      } else {
        const data = await res.json()
        setStatus(data.error || 'Please try again.')
      }
    } catch {
      setStatus('Couldn’t subscribe. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={submit}>
      <label htmlFor="home-email">Get new events in your inbox</label>
      <div>
        <input id="home-email" name="email" type="email" autoComplete="email" placeholder="Your email address" required disabled={busy} />
        <button type="submit" disabled={busy} aria-label="Subscribe">{busy ? '…' : <ArrowRight size={19} />}</button>
      </div>
      <span role="status">{status}</span>
    </form>
  )
}

export default function Footer({ theme, onToggleTheme, navigation }) {
  const settings = useSettings()
  const back = () => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    document.querySelector('.home-nav a')?.focus({ preventScroll: true })
    window.scrollTo({ top: 0, behavior: reduced ? 'instant' : 'smooth' })
  }
  return (
    <footer className="folk-footer">
      <div className="home-wrap">
        <div className="folk-directory">
          <div className="folk-letter">
            <p>Stay in <em>the loop.</em></p>
            <Newsletter />
          </div>
          {[['Network', navigation], ['Stackfolk', about]].map(([title, links]) => (
            <nav key={title} aria-label={title}>
              <b>{title}</b>
              {links.map(([label, path]) => <Link key={path} to={path}>{label}</Link>)}
            </nav>
          ))}
          <div className="folk-contact">
            <b>Say hello</b>
            <a href={settings.mailto()}>{settings.email}</a>
            <div className="folk-social">
              {['linkedin', 'instagram', 'discord', 'x', 'github'].map(name => settings[name] && (
                <a key={name} href={settings[name]} target="_blank" rel="noopener noreferrer" aria-label={name}><BrandIcon name={name} size={17} /></a>
              ))}
            </div>
          </div>
        </div>
        <Wordmark />
        <div className="folk-base">
          <small>© {new Date().getFullYear()} Stackfolk</small>
          {onToggleTheme && <button onClick={onToggleTheme}>
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />} {theme === 'dark' ? 'Light' : 'Dark'} mode
          </button>}
          <button onClick={back}>Back to top <ArrowUp size={17} /></button>
        </div>
      </div>
    </footer>
  )
}
