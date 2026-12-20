/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ArrowLeft, Zap, Compass, Code2, Sparkles, Lock } from 'lucide-react'
import { LightningBolt, Rocket, FloppyDisk, WavyUnderline } from 'trazo-stickers'
import Eyebrow from '../components/Eyebrow'
import Arrow from '../components/Arrow'
import './RoadmapPage.css'

gsap.registerPlugin(ScrollTrigger)

const DISCORD_URL = 'https://discord.gg/99RFbZrUXk'
const APPSTORM_LUMA_URL = 'https://luma.com/im2abt83'

const milestones = [
  {
    id: 'appstorm',
    step: '01',
    type: 'Kickoff Hackathon · with Serverpod',
    title: 'AppStorm',
    status: 'Live · Free',
    note: 'Flutter & Dart hackathon in collaboration with Serverpod. Three weeks, fully online: build a Flutter app, deploy it on Serverpod Cloud, and ship a live backend.',
    highlights: ['₹1,00,000 prize pool', '₹15,000 cash', '20 Dec – 10 Jan', 'Fully online'],
    schedule: [
      ['20 Dec', 'Kickoff & building begins'],
      ['7 Jan', 'Submission deadline'],
      ['8 Jan', 'Mentor review & judging'],
      ['10 Jan', 'Winners announced'],
    ],
    discordNote: 'Join our Discord after registering: kickoff, mentor sessions, team matching, and submissions all happen there.',
    registerUrl: APPSTORM_LUMA_URL,
    registerLabel: 'Register on Luma',
    Icon: Zap,
    Sticker: LightningBolt,
    side: 'left',
  },
  {
    id: 'zerohour',
    step: '02',
    type: 'Hackathon',
    title: 'ZeroHour',
    status: 'Upcoming',
    note: 'Next major sprint on the calendar. Full format and reveal coming soon.',
    Icon: Compass,
    Sticker: Rocket,
    side: 'right',
  },
  {
    id: 'sfsof',
    step: '03',
    type: 'Open Source Program',
    title: 'SFSOF',
    status: 'Classified',
    note: 'Our upcoming open source program. Kept under wraps for now.',
    Icon: Code2,
    Sticker: FloppyDisk,
    side: 'left',
    redacted: true,
  },
  {
    id: 'more',
    step: '04',
    type: 'What comes next',
    title: 'More coming soon',
    status: 'TBA',
    note: 'New hackathons, global chapters, and builder programs are already in motion.',
    Icon: Sparkles,
    side: 'right',
    isOpen: true,
  },
]

function buildSmoothPath(points, height) {
  if (!points.length) return ''
  const topX = points[0].x
  const parts = [`M ${topX.toFixed(1)} 0`]

  // Lead-in curve from top center into first node
  const p0 = points[0]
  parts.push(
    `C ${topX.toFixed(1)} ${(p0.y * 0.4).toFixed(1)}, ${p0.x.toFixed(1)} ${(p0.y * 0.65).toFixed(1)}, ${p0.x.toFixed(1)} ${p0.y.toFixed(1)}`,
  )

  // Smooth S-curves directly through every measured node center
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1]
    const curr = points[i]
    const midY = (prev.y + curr.y) / 2
    parts.push(
      `C ${prev.x.toFixed(1)} ${midY.toFixed(1)}, ${curr.x.toFixed(1)} ${midY.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`,
    )
  }

  // Exit curve from last node down to bottom of roadmap
  const last = points[points.length - 1]
  parts.push(
    `C ${last.x.toFixed(1)} ${(last.y + (height - last.y) * 0.5).toFixed(1)}, ${last.x.toFixed(1)} ${height.toFixed(1)}, ${last.x.toFixed(1)} ${height.toFixed(1)}`,
  )
  return parts.join(' ')
}

export default function RoadmapPage({ onNavigate }) {
  const wrapRef = useRef(null)
  const mapRef = useRef(null)
  const svgRef = useRef(null)
  const basePathRef = useRef(null)
  const pathRef = useRef(null)
  const riderRef = useRef(null)
  const hudBarRef = useRef(null)
  const nodeRefs = useRef([])
  const cardRefs = useRef([])
  const ghostRefs = useRef([])
  const [activeIdx, setActiveIdx] = useState(0)

  const goHome = (e) => {
    e.preventDefault()
    onNavigate?.('/')
  }

  const goZeroHack = (e) => {
    e.preventDefault()
    onNavigate?.('/zerohack')
  }

  const jumpTo = (id) => {
    const el = document.getElementById(`rm-${id}`)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  useEffect(() => {
    const wrap = wrapRef.current
    const mapEl = mapRef.current
    const svgEl = svgRef.current
    const baseEl = basePathRef.current
    const pathEl = pathRef.current
    if (!wrap || !mapEl || !svgEl || !baseEl || !pathEl) return

    let length = 0
    const proxy = { p: 0 }

    const syncCurve = () => {
      const mapRect = mapEl.getBoundingClientRect()
      const w = Math.max(1, mapRect.width)
      const h = Math.max(1, mapRect.height)

      svgEl.setAttribute('viewBox', `0 0 ${w.toFixed(1)} ${h.toFixed(1)}`)

      const pts = nodeRefs.current
        .filter(Boolean)
        .map((node) => {
          const r = node.getBoundingClientRect()
          return {
            x: r.left - mapRect.left + r.width / 2,
            y: r.top - mapRect.top + r.height / 2,
          }
        })

      const d = buildSmoothPath(pts, h)
      baseEl.setAttribute('d', d)
      pathEl.setAttribute('d', d)
      length = pathEl.getTotalLength()
      gsap.set(pathEl, {
        strokeDasharray: length,
        strokeDashoffset: length * (1 - proxy.p),
      })
      if (riderRef.current && length > 0) {
        const pt = pathEl.getPointAtLength(length * proxy.p)
        riderRef.current.setAttribute('cx', pt.x.toFixed(2))
        riderRef.current.setAttribute('cy', pt.y.toFixed(2))
      }
    }

    syncCurve()
    const ro = new ResizeObserver(syncCurve)
    ro.observe(mapEl)

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) {
      proxy.p = 1
      syncCurve()
      nodeRefs.current.forEach((n) => n?.classList.add('is-active'))
      return () => ro.disconnect()
    }

    const ctx = gsap.context(() => {
      gsap.to(proxy, {
        p: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: wrap,
          start: 'top 62%',
          end: 'bottom 80%',
          scrub: 0.45,
          invalidateOnRefresh: true,
          onRefresh: syncCurve,
        },
        onUpdate: () => {
          const p = proxy.p
          pathEl.style.strokeDashoffset = String(length * (1 - p))
          if (hudBarRef.current) {
            hudBarRef.current.style.transform = `scaleX(${p.toFixed(4)})`
          }
          if (riderRef.current && length > 0) {
            const pt = pathEl.getPointAtLength(length * p)
            riderRef.current.setAttribute('cx', pt.x.toFixed(2))
            riderRef.current.setAttribute('cy', pt.y.toFixed(2))
          }
          const nextIdx = Math.min(
            milestones.length - 1,
            Math.max(0, Math.floor(p * milestones.length)),
          )
          setActiveIdx((cur) => (cur === nextIdx ? cur : nextIdx))
        },
      })

      // Cards glide in + ghost index numbers drift with subtle depth parallax
      milestones.forEach((m, i) => {
        const card = cardRefs.current[i]
        const node = nodeRefs.current[i]
        const ghost = ghostRefs.current[i]
        const fromX = m.side === 'left' ? -36 : 36

        if (card) {
          gsap.fromTo(
            card,
            { opacity: 0.2, x: fromX, y: 28 },
            {
              opacity: 1,
              x: 0,
              y: 0,
              duration: 0.75,
              ease: 'power3.out',
              scrollTrigger: {
                trigger: card,
                start: 'top 82%',
                end: 'top 46%',
                toggleActions: 'play none none reverse',
                onEnter: () => node?.classList.add('is-active'),
                onLeaveBack: () => node?.classList.remove('is-active'),
              },
            },
          )
        }

        if (ghost) {
          gsap.fromTo(
            ghost,
            { y: 36 },
            {
              y: -36,
              ease: 'none',
              scrollTrigger: {
                trigger: card || wrap,
                start: 'top bottom',
                end: 'bottom top',
                scrub: 0.6,
              },
            },
          )
        }
      })
    }, wrap)

    return () => {
      ro.disconnect()
      ctx.revert()
    }
  }, [])

  const active = milestones[activeIdx] || milestones[0]

  return (
    <div className="rm-page">
      <div className="container rm-page__top">
        <a href="/" onClick={goHome} className="rm-page__back">
          <ArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
          <span>Back to Stackfolk</span>
        </a>
        <span className="chip rm-page__pill">
          <span className="live-dot" />
          Stackfolk Roadmap
        </span>
      </div>

      {/* Hero with interactive stop selector */}
      <section className="section section--ruled rm-hero">
        <span className="cross cross--l" aria-hidden="true" />
        <span className="cross cross--r" aria-hidden="true" />
        <div className="container rm-hero__inner">
          <Eyebrow>Where we are headed</Eyebrow>
          <h1 className="h-section rm-hero__title">
            The{' '}
            <span className="rm-underlined">
              roadmap
              <WavyUnderline className="rm-wave" color="#62e23b" preserveAspectRatio="none" aria-hidden="true" />
            </span>
            .
          </h1>
          <p className="lede rm-hero__lede">
            A live sequence of hackathons and open source programs coming out of Stackfolk. Scroll to trace the route.
          </p>

          <div className="rm-jumps" role="tablist" aria-label="Jump to roadmap milestone">
            {milestones.map((m, i) => (
              <button
                key={m.id}
                type="button"
                className={`rm-jump ${activeIdx === i ? 'is-active' : ''}`}
                onClick={() => jumpTo(m.id)}
              >
                <span className="rm-jump__num">{m.step}</span>
                <span>{m.title}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Sticky Scroll HUD */}
      <div className="rm-hud-wrap" aria-hidden="true">
        <div className="rm-hud">
          <span className="live-dot" />
          <span className="rm-hud__step">{active.step} / 0{milestones.length}</span>
          <span className="rm-hud__sep">·</span>
          <span className="rm-hud__title">{active.title}</span>
          <div className="rm-hud__track">
            <span className="rm-hud__fill" ref={hudBarRef} />
          </div>
        </div>
      </div>

      {/* Winding interactive roadmap */}
      <section className="rm-map-section" ref={wrapRef} aria-label="Stackfolk roadmap timeline">
        <div className="container rm-map" ref={mapRef}>
          <svg
            ref={svgRef}
            className="rm-spine"
            preserveAspectRatio="xMidYMid meet"
            aria-hidden="true"
          >
            <path ref={basePathRef} className="rm-spine__base" fill="none" />
            <path ref={pathRef} className="rm-spine__progress" fill="none" />
            <circle ref={riderRef} className="rm-spine__rider" cx="0" cy="0" r="6" />
          </svg>

          <ol className="rm-list">
            {milestones.map((m, i) => {
              const Icon = m.Icon
              const Sticker = m.Sticker
              return (
                <li
                  key={m.id}
                  id={`rm-${m.id}`}
                  className={`rm-item rm-item--${m.side} ${m.isOpen ? 'rm-item--open' : ''}`}
                >
                  {/* Giant ghost index number with parallax */}
                  <span
                    className="rm-ghost"
                    ref={(el) => {
                      ghostRefs.current[i] = el
                    }}
                    aria-hidden="true"
                  >
                    {m.step}
                  </span>

                  <span
                    className="rm-node"
                    ref={(el) => {
                      nodeRefs.current[i] = el
                    }}
                    aria-hidden="true"
                  >
                    <span className="rm-node__dot" />
                  </span>

                  <article
                    className={`rm-card ${m.isOpen ? 'rm-card--open' : ''} ${m.redacted ? 'rm-card--classified' : ''}`}
                    ref={(el) => {
                      cardRefs.current[i] = el
                    }}
                  >
                    <div className="rm-card__top">
                      <span className="rm-card__step">{m.step}</span>
                      <span className="rm-card__type">{m.type}</span>
                      <span className={`rm-card__status ${m.redacted ? 'rm-card__status--lock' : ''}`}>
                        {m.redacted && <Lock size={10} strokeWidth={2.2} aria-hidden="true" />}
                        {m.status}
                      </span>
                    </div>

                    <div className="rm-card__rule" aria-hidden="true" />

                    <div className="rm-card__body">
                      <span className="rm-card__icon" aria-hidden="true">
                        <Icon size={20} strokeWidth={1.85} />
                      </span>
                      <div className="rm-card__text">
                        <h2 className="rm-card__title">{m.title}</h2>
                        <p className="rm-card__note">{m.note}</p>

                        {m.highlights && (
                          <div className="rm-chips">
                            {m.highlights.map((h) => (
                              <span key={h} className="rm-chip">{h}</span>
                            ))}
                          </div>
                        )}

                        {m.schedule && (
                          <dl className="rm-sched">
                            {m.schedule.map(([date, desc]) => (
                              <div key={date} className="rm-sched__row">
                                <dt>{date}</dt>
                                <dd>{desc}</dd>
                              </div>
                            ))}
                          </dl>
                        )}

                        {m.discordNote && (
                          <p className="rm-card__discord-note">{m.discordNote}</p>
                        )}

                        {m.redacted && (
                          <div className="rm-redact" aria-hidden="true">
                            <span className="rm-redact__bar rm-redact__bar--lg" />
                            <span className="rm-redact__bar rm-redact__bar--sm" />
                          </div>
                        )}
                      </div>
                    </div>

                    {m.registerUrl && (
                      <div className="rm-card__actions rm-card__actions--row">
                        <a
                          href={m.registerUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn--dark btn--sm"
                        >
                          {m.registerLabel}
                          <Arrow diagonal />
                        </a>
                        <a
                          href={DISCORD_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn--accent btn--sm"
                        >
                          Join Discord
                          <Arrow diagonal />
                        </a>
                      </div>
                    )}

                    {m.isOpen && (
                      <div className="rm-card__actions">
                        <a
                          href={DISCORD_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn--dark btn--sm"
                        >
                          Get notified on Discord
                          <Arrow diagonal />
                        </a>
                      </div>
                    )}

                    {Sticker && (
                      <Sticker
                        className="sticker rm-card__sticker"
                        size={66}
                        rotate={i % 2 === 0 ? -10 : 12}
                        aria-hidden="true"
                      />
                    )}
                  </article>
                </li>
              )
            })}
          </ol>
        </div>
      </section>

      {/* Bold finale panel */}
      <section className="rm-finale">
        <div className="container">
          <div className="rm-finale__panel">
            <div className="rm-finale__copy">
              <span className="eyebrow rm-finale__eyebrow">Early access</span>
              <h2 className="rm-finale__title">Catch every drop before it goes public.</h2>
              <p className="rm-finale__desc">
                Announcements for AppStorm, ZeroHour, and SFSOF land first inside Discord.
              </p>
            </div>
            <div className="rm-finale__actions">
              <a
                href={DISCORD_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn--accent"
              >
                Join Discord
                <Arrow diagonal />
              </a>
              <a href="/zerohack" onClick={goZeroHack} className="btn btn--light">
                Explore Zero-Hack #1
                <Arrow />
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
