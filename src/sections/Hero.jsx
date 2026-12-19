/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react'
import {
  MechanicalKeyboard,
  YellowPencil,
  IcedCoffee,
  TinyPaperclip,
  WoodenRuler,
  Pizza,
} from 'trazo-stickers'
import BrandIcon from '../components/BrandIcon'
import Arrow from '../components/Arrow'
import { tracks } from '../data/tracks'
import { trackPointer } from '../lib/motion'
import './Hero.css'

/* Ideas the placeholder types out, one after another */
const sampleIdeas = [
  'An agent that books my dentist appointments for me',
  'A sensor that texts me when the plants are thirsty',
  'A wallet my parents could actually use',
  'A tool that finds leaked keys before attackers do',
  'Something nobody has thought of yet',
]

export default function Hero({ onOpenApply, eventStats, onNavigate }) {
  const stageRef = useRef(null)
  const inputRef = useRef(null)
  const [loaded, setLoaded] = useState(false)
  const [idea, setIdea] = useState('')
  const [track, setTrack] = useState('')

  // Load-in, plus desk objects drifting with the pointer (transforms only)
  useEffect(() => {
    const id = requestAnimationFrame(() => setLoaded(true))
    const items = [...stageRef.current.querySelectorAll('[data-depth]')].map((el) => [el, Number(el.dataset.depth)])
    const stop = trackPointer(stageRef.current, (x, y) => {
      for (const [el, d] of items) el.style.transform = `translate3d(${(x * d * 14).toFixed(1)}px, ${(y * d * 14).toFixed(1)}px, 0)`
    })
    return () => {
      cancelAnimationFrame(id)
      stop()
    }
  }, [])

  // Typewriter placeholder. Writes the attribute directly, no re-renders.
  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.placeholder = sampleIdeas[0]
      return
    }
    let i = 0
    let n = 0
    let deleting = false
    let timer = 0
    const tick = () => {
      const text = sampleIdeas[i]
      if (!deleting) {
        n++
        if (n >= text.length) {
          deleting = true
          el.placeholder = text
          timer = setTimeout(tick, 2200)
          return
        }
      } else {
        n -= 2
        if (n <= 0) {
          n = 0
          deleting = false
          i = (i + 1) % sampleIdeas.length
        }
      }
      el.placeholder = text.slice(0, n) + (n ? '▍' : '')
      timer = setTimeout(tick, deleting ? 22 : 45)
    }
    timer = setTimeout(tick, 900)
    return () => clearTimeout(timer)
  }, [])

  const submit = (e) => {
    e.preventDefault()
    onOpenApply?.(track || 'AI Agents', idea.trim())
  }

  const seats = eventStats ? `${eventStats.seatsRemaining} of ${eventStats.maxSeats} seats left` : '250 seats'

  return (
    <section className={`hero ${loaded ? 'is-loaded' : ''}`} id="hero">
      <div className="hero__stage" ref={stageRef}>
        <div className="hero__mat" aria-hidden="true" />
        <div className="hero__ruler hero__ruler--top" aria-hidden="true" />
        <div className="hero__ruler hero__ruler--left" aria-hidden="true" />

        {/* Desk objects around the edges */}
        <div className="hero__desk" aria-hidden="true" data-loop>
          <span className="desk desk--keyboard" data-depth="0.6"><MechanicalKeyboard size={190} rotate={-18} /></span>
          <span className="desk desk--pencil" data-depth="1.2"><YellowPencil size={130} rotate={38} /></span>
          <span className="desk desk--ruler" data-depth="0.5"><WoodenRuler size={200} rotate={-62} /></span>
          <span className="desk desk--coffee" data-depth="1"><IcedCoffee size={120} rotate={12} /></span>
          <span className="desk desk--clip" data-depth="1.6"><TinyPaperclip size={70} rotate={-24} /></span>
          <span className="desk desk--pizza" data-depth="0.8"><Pizza size={110} rotate={16} /></span>

          <span className="desk desk--discord" data-depth="1.4">
            <span className="tile tile--discord"><BrandIcon name="discord" size={30} color="#fff" /></span>
          </span>
          <span className="desk desk--github" data-depth="0.9">
            <span className="tile tile--github"><BrandIcon name="github" size={28} color="#fff" /></span>
          </span>
          <span className="desk desk--x" data-depth="1.2">
            <span className="tile tile--x"><BrandIcon name="x" size={22} color="#fff" /></span>
          </span>
        </div>

        <div className="container hero__inner">
          <a
            href="/zerohack"
            className="hero__badge hero__in"
            style={{ '--i': 0 }}
            onClick={onNavigate ? (e) => {
              e.preventDefault()
              onNavigate('/zerohack')
            } : undefined}
          >
            <span className="live-dot" />
            <span>Zero-Hack #1 · 10 January</span>
            <span className="hero__badge-pill">View event →</span>
          </a>

          <h1 className="hero__title">
            <span className="hero__line"><span className="hero__line-in" style={{ '--i': 1 }}>Bring the idea.</span></span>
            <span className="hero__line"><span className="hero__line-in" style={{ '--i': 2 }}>Leave with <span className="mark">the thing.</span></span></span>
          </h1>

          <p className="hero__description hero__in" style={{ '--i': 3 }}>
            Stackfolk is an international collective of engineers, hackers, designers, and founders
            who would rather ship than talk about shipping. Join the global crew or jump straight into Zero-Hack #1.
          </p>

          {/* The idea box: type it, pick a track, go */}
          <form className="ideabox hero__in" style={{ '--i': 4 }} onSubmit={submit}>
            <label htmlFor="hero-idea" className="ideabox__label">What would you build in 8 hours?</label>
            <textarea
              id="hero-idea"
              ref={inputRef}
              className="ideabox__input"
              rows={2}
              maxLength={600}
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) submit(e)
              }}
            />
            <div className="ideabox__row">
              <div className="ideabox__tracks" role="radiogroup" aria-label="Pick a track (optional)">
                {tracks.map((t) => (
                  <button
                    key={t.label}
                    type="button"
                    role="radio"
                    aria-checked={track === t.label}
                    className="ideabox__track"
                    style={{ '--mesh': t.mesh }}
                    onClick={() => setTrack((cur) => (cur === t.label ? '' : t.label))}
                  >
                    <span className="ideabox__dot" aria-hidden="true" />
                    {t.label}
                  </button>
                ))}
              </div>
              <button type="submit" className="ideabox__go" aria-label="Apply with this idea">
                <Arrow />
              </button>
            </div>
          </form>

          <ul className="hero__meta hero__in" style={{ '--i': 5 }}>
            <li><strong>{seats}</strong></li>
            <li>Free to attend</li>
            <li>Solo is fine</li>
          </ul>
        </div>
      </div>
    </section>
  )
}
