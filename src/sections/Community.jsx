/* eslint-disable react/prop-types */
import { useState } from 'react'
import { CalendarDays } from 'lucide-react'
import { PaperPlane } from 'trazo-stickers'
import BrandIcon, { brandHex } from '../components/BrandIcon'
import Eyebrow from '../components/Eyebrow'
import Arrow from '../components/Arrow'
import './Community.css'

const channels = [
  { brand: 'discord', label: 'Discord', sublabel: 'Where the chat happens', link: 'https://discord.gg/99RFbZrUXk' },
  { brand: 'instagram', label: 'Instagram', sublabel: 'Stories and recaps', link: 'https://www.instagram.com/stackfolk' },
  { brand: 'linkedin', label: 'LinkedIn', sublabel: 'Updates and announcements', link: 'https://www.linkedin.com/company/stackfolks/' },
  { brand: 'github', label: 'GitHub', sublabel: 'What we build in public', link: 'https://github.com/stackfolk' },
]

function ChannelIcon({ brand }) {
  if (brand === 'luma') return <CalendarDays size={20} strokeWidth={1.75} aria-hidden="true" />
  return <BrandIcon name={brand} size={20} />
}

export default function Community() {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState({ type: '', message: '' })
  const [loading, setLoading] = useState(false)

  const handleSubscribe = async (e) => {
    e.preventDefault()
    if (!email.trim()) return
    setLoading(true)
    setStatus({ type: '', message: '' })

    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setStatus({ type: 'error', message: data.error || 'That did not work. Try again?' })
        return
      }
      setStatus({ type: 'success', message: 'You are on the list. We will be in touch.' })
      setEmail('')
    } catch {
      setStatus({ type: 'error', message: 'We could not reach the server. Try again in a minute.' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="community section section--ruled" id="about">
      <span className="cross cross--l" aria-hidden="true" />
      <span className="cross cross--r" aria-hidden="true" />
      <div className="container community__grid">
        <div className="community__left">
          <Eyebrow num="06" data-reveal>Join the community</Eyebrow>

          <h2 className="h-section" data-reveal="rise" style={{ '--d': '60ms' }}>
            No spectators.
            <br />
            <span className="dim">Just people who build.</span>
          </h2>

          <p className="lede community__desc" data-reveal style={{ '--d': '120ms' }}>
            Find collaborators, share what you are working on, get honest feedback,
            and hear about the next build before anyone else does.
          </p>

          <div className="community__tags" data-reveal style={{ '--d': '160ms' }}>
            {['Developers', 'Designers', 'Founders', 'The curious'].map((tag) => (
              <span key={tag} className="chip">{tag}</span>
            ))}
          </div>

          <form className="signal" onSubmit={handleSubscribe} data-reveal style={{ '--d': '200ms' }}>
            <label htmlFor="signal-email" className="sr-only">Email address</label>
            <input
              id="signal-email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="signal__input"
            />
            <button type="submit" className="btn btn--dark btn--sm signal__btn" disabled={loading}>
              {loading ? 'Sending...' : 'Keep me posted'}
            </button>
            <PaperPlane className="sticker signal__plane" size={64} rotate={-12} aria-hidden="true" />
          </form>
          {status.message && (
            <p className={`signal__msg signal__msg--${status.type}`} role="status">{status.message}</p>
          )}
        </div>

        <div className="community__channels">
          {channels.map((ch, i) => (
            <a
              key={ch.label}
              href={ch.link}
              target="_blank"
              rel="noopener noreferrer"
              className="channel"
              data-reveal
              style={{ '--d': `${100 + i * 70}ms`, '--brand': brandHex(ch.brand) || '#18181a' }}
            >
              <div className="channel__top">
                <span className="channel__icon"><ChannelIcon brand={ch.brand} /></span>
                <span className="channel__arrow"><Arrow diagonal /></span>
              </div>
              <div className="channel__body">
                <div className="channel__label">{ch.label}</div>
                <div className="channel__sub">{ch.sublabel}</div>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  )
}
