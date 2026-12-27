import { useRef, useState } from 'react'
import { Check, Code2, Mic, Palette, Rocket } from 'lucide-react'
import { PaperPlane, PartyPopper } from 'trazo-stickers'
import BrandIcon from '../components/BrandIcon'
import Eyebrow from '../components/Eyebrow'
import Arrow from '../components/Arrow'
import { useSettings } from '../hooks/useContent'
import './Community.css'

const perks = [
  'Team matching for every hackathon',
  'Kickoffs and mentor sessions, live',
  'First word on every new event',
  'Honest feedback on what you ship',
]

// Icons circling the Discord logo: the kinds of people inside.
const orbit = [
  { Icon: Code2, label: 'Developers' },
  { Icon: Palette, label: 'Designers' },
  { Icon: Rocket, label: 'Founders' },
  { Icon: Mic, label: 'Speakers' },
]

const ticker = ['Hackathons', 'Team matching', 'Mentor sessions', 'Kickoffs', 'Honest feedback', 'New events first']

export default function Community() {
  const { discord } = useSettings()
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState({ type: '', message: '' })
  const [loading, setLoading] = useState(false)
  const cardRef = useRef(null)

  // Tilt the card toward the pointer and move the spotlight with it.
  const onCardMove = (e) => {
    const el = cardRef.current
    if (!el || e.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const r = el.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width
    const y = (e.clientY - r.top) / r.height
    el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`)
    el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`)
    el.style.setProperty('--tilt-x', `${((x - 0.5) * 8).toFixed(2)}deg`)
    el.style.setProperty('--tilt-y', `${((0.5 - y) * 8).toFixed(2)}deg`)
  }
  const onCardLeave = () => {
    const el = cardRef.current
    if (!el) return
    el.style.setProperty('--tilt-x', '0deg')
    el.style.setProperty('--tilt-y', '0deg')
  }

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
          <Eyebrow num="04" data-reveal>Join the community</Eyebrow>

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

        <div className="join" data-reveal style={{ '--d': '120ms' }}>
          <PartyPopper className="sticker join__sticker" size={84} rotate={-80} aria-hidden="true" />
          <div className="join__card" ref={cardRef} onPointerMove={onCardMove} onPointerLeave={onCardLeave}>
            <span className="join__border" aria-hidden="true" />
            <span className="join__spot" aria-hidden="true" />

            <div className="join__head">
              <div>
                <div className="join__server">Stackfolk Discord</div>
                <div className="join__status"><span className="live-dot" />Doors open · free to join</div>
              </div>
              <div className="join__orbit" aria-hidden="true">
                <span className="join__ring" />
                <span className="join__logo"><BrandIcon name="discord" size={20} color="#fff" /></span>
                <span className="join__sats">
                  {orbit.map(({ Icon, label }, i) => (
                    <span key={label} className="join__sat" style={{ '--i': i }}>
                      <span><Icon size={13} strokeWidth={2.2} /></span>
                    </span>
                  ))}
                </span>
              </div>
            </div>

            <h3 className="join__title">
              Pull up a <span className="join__accent">chair.</span>
            </h3>

            <ul className="join__perks">
              {perks.map((perk, i) => (
                <li key={perk} style={{ '--i': i }}>
                  <span className="join__check"><Check size={13} strokeWidth={3} aria-hidden="true" /></span>
                  {perk}
                </li>
              ))}
            </ul>

            <a href={discord} target="_blank" rel="noopener noreferrer" className="btn btn--accent join__cta">
              <BrandIcon name="discord" size={18} color="#141415" />
              Join us on Discord
              <span className="join__cta-arrow"><Arrow diagonal /></span>
            </a>

            <div className="join__ticker" aria-hidden="true">
              <div className="join__ticker-track">
                {[...ticker, ...ticker].map((item, i) => (
                  <span key={i}>{item}<i>✦</i></span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
