import { useEffect, useRef } from 'react'
import { Users, Keyboard, MessagesSquare, Trophy } from 'lucide-react'
import Eyebrow from '../components/Eyebrow'
import { onScroll } from '../lib/scroll'
import './Program.css'

const programs = [
  {
    num: '01',
    time: '09:00 to 10:00',
    title: 'Find your team',
    desc: 'A quick kickoff, a walk through the five tracks, then team matching. Coming solo is completely fine. Plenty of people do.',
    tag: 'Hour 1',
    start: 9,
    hours: 1,
    Sticker: Users,
  },
  {
    num: '02',
    time: '10:00 to 13:00',
    title: 'Heads down',
    desc: 'The big build block. Set up the repo, wire up the APIs or the hardware, and get the core of your idea actually working.',
    tag: 'Hours 2 to 4',
    start: 10,
    hours: 3,
    Sticker: Keyboard,
  },
  {
    num: '03',
    time: '13:00 to 15:00',
    title: 'Mentor rounds',
    desc: 'Mentors come round table by table to poke holes in your plan, help you debug, and tell you what to cut so you finish on time.',
    tag: 'Hours 5 to 6',
    start: 13,
    hours: 2,
    Sticker: MessagesSquare,
  },
  {
    num: '04',
    time: '15:00 to 17:00',
    title: 'Demo time',
    desc: 'Code freezes at 15:00. Then every team gets on stage and shows the jury what they built, live. No pre-recorded videos.',
    tag: 'Hours 7 to 8',
    start: 15,
    hours: 2,
    Sticker: Trophy,
  },
]

const hours = Array.from({ length: 9 }, (_, i) => String(9 + i).padStart(2, '0'))

export default function Program() {
  const sectionRef = useRef(null)
  const nowRef = useRef(null)
  const markerRef = useRef(null)

  // As the section scrolls past, a "now" marker walks the day from 09:00 to 17:00
  // and the phase it is in lights up. Written straight to the DOM, no re-renders.
  useEffect(() => {
    const section = sectionRef.current
    if (!section) return
    const cards = section.querySelectorAll('.program__card')
    const segs = section.querySelectorAll('.program__seg')
    let lastPhase = -1
    let lastLabel = ''
    let top = 0
    let h = 1
    const measure = () => {
      top = section.getBoundingClientRect().top + window.scrollY
      h = section.offsetHeight
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(document.body)

    const off = onScroll(({ scroll, vh }) => {
      const p = Math.min(1, Math.max(0, (scroll + vh * 0.55 - top - h * 0.2) / (h * 0.6)))
      const t = 9 + p * 8
      if (markerRef.current) markerRef.current.style.left = `${(p * 100).toFixed(2)}%`
      // Label slides from left-aligned to right-aligned so it never leaves the track
      if (nowRef.current) nowRef.current.style.transform = `translateX(${(-p * 100).toFixed(1)}%)`
      const phase = programs.findIndex((ph) => t >= ph.start && t < ph.start + ph.hours)
      const idx = phase === -1 ? programs.length - 1 : phase
      if (idx !== lastPhase) {
        lastPhase = idx
        cards.forEach((c, i) => c.toggleAttribute('data-now', i === idx))
        segs.forEach((s, i) => s.toggleAttribute('data-now', i === idx))
      }
      const hh = Math.floor(t)
      const mm = Math.floor((t - hh) * 60 / 15) * 15
      const label = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
      if (label !== lastLabel && nowRef.current) {
        lastLabel = label
        nowRef.current.textContent = label
      }
    })
    return () => {
      off()
      ro.disconnect()
    }
  }, [])

  return (
    <section className="program section section--ruled" id="program" ref={sectionRef}>
      <span className="cross cross--l" aria-hidden="true" />
      <span className="cross cross--r" aria-hidden="true" />
      <div className="container">
        <Eyebrow num="02" data-reveal>How the day runs</Eyebrow>

        <div className="program__header sec-head">
          <h2 className="h-section" data-reveal="rise" style={{ '--d': '60ms' }}>
            Eight hours.
            <br />
            <span className="dim">One working demo.</span>
          </h2>
          <p className="lede" data-reveal style={{ '--d': '120ms' }}>
            You walk in at 9 AM with an idea, or with nothing at all. By 5 PM, you are on stage showing
            a working demo you built in just eight hours. Here is how we get you there.
          </p>
        </div>

        {/* Day ruler */}
        <div className="program__ruler" data-reveal style={{ '--d': '160ms' }} aria-hidden="true">
          <div className="program__segs">
            {programs.map((p) => (
              <div key={p.num} className="program__seg" style={{ flexGrow: p.hours }}>
                <span>{p.title}</span>
              </div>
            ))}
            <div className="program__now" ref={markerRef}>
              <span className="program__now-label" ref={nowRef}>09:00</span>
            </div>
          </div>
          <div className="program__ticks">
            {hours.map((h) => (
              <span key={h}>{h}:00</span>
            ))}
          </div>
        </div>

        <ol className="program__cards">
          {programs.map(({ num, time, title, desc, tag, Sticker }, i) => (
            <li key={num} className="program__card" data-reveal style={{ '--d': `${120 + i * 80}ms` }}>
              <Sticker className="program__sticker" size={44} strokeWidth={1.6} aria-hidden="true" />
              <div className="program__card-top">
                <span className="program__card-time">{time}</span>
                <span className="program__card-tag">{tag}</span>
              </div>
              <h3 className="program__card-title">{title}</h3>
              <p className="program__card-desc">{desc}</p>
            </li>
          ))}
        </ol>

        <div className="program__banner" data-reveal>
          <span>Zero-Hack #1 · 20 Jan 2027 · 8 hours to build something real</span>
          <a href="#hackathons" className="btn btn--accent btn--sm">Pick a track →</a>
        </div>
      </div>
    </section>
  )
}
