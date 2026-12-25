import { useEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { InstantCamera } from 'trazo-stickers'
import eventImages from 'virtual:past-events'
import Eyebrow from '../components/Eyebrow'
import { hackersCultPhotos } from '../data/events'
import './PastEvents.css'

gsap.registerPlugin(ScrollTrigger)

const LABELS = [
  'Packed Room',
  'Builder Cohort',
  'Fireside Chat',
  'Community Stage',
  'Demo Day',
  'Founder Meetup',
  'Late Night Build',
  'Mentor Round',
  'Stackfolk Crew',
]

// Our photos and the Hackers Cult ones, taking turns
const ourPhotos = eventImages.map((item, i) => {
  const title = LABELS[i % LABELS.length]
  return { ...item, title, alt: `Stackfolk past event: ${title}` }
})
const photos = Array.from({ length: Math.max(ourPhotos.length, hackersCultPhotos.length) }, (_, i) => [
  ourPhotos[i],
  hackersCultPhotos[i],
]).flat().filter(Boolean)

export default function PastEvents() {
  const sectionRef = useRef(null)
  const titleRef = useRef(null)
  const planeRef = useRef(null)
  const cardRefs = useRef([])
  const [reducedMotion, setReducedMotion] = useState(false)

  // Real event photos distributed on a balanced 3D spiral
  const tunnelCards = useMemo(() => {
    return photos.map((item, i) => {
      const goldenAngle = i * 137.5 * (Math.PI / 180)
      return {
        key: item.name,
        src: item.src,
        title: item.title,
        alt: item.alt,
        index: i,
        angleCos: Math.cos(goldenAngle),
        angleSin: Math.sin(goldenAngle),
        radiusFactorX: 0.34 + (i % 3) * 0.06,
        radiusFactorY: 0.27 + (i % 2) * 0.075,
        rotationZ: (i % 2 === 0 ? 1 : -1) * (3 + (i % 4) * 2),
      }
    })
  }, [])

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReducedMotion(mq.matches)
    const onChange = (e) => setReducedMotion(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    if (reducedMotion || !tunnelCards.length) return
    const section = sectionRef.current
    if (!section) return

    const ctx = gsap.context(() => {
      const isMobile = window.innerWidth < 768
      const width = window.innerWidth
      const height = window.innerHeight
      const farZ = isMobile ? -900 : -1300
      const nearZ = isMobile ? 320 : 480
      const total = tunnelCards.length

      // Master scroll-scrubbed timeline via GSAP ScrollTrigger
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.65,
          invalidateOnRefresh: true,
        },
      })

      // Keep heading crisp immediately, subtly scale as you scroll through
      if (titleRef.current) {
        tl.fromTo(
          titleRef.current,
          { scale: 1, opacity: 1 },
          { scale: 1.18, opacity: 0.15, ease: 'none', duration: 1 },
          0,
        )
      }

      // Animate each real photo card cleanly through 3D Z-space
      // First 2-3 photos start partway in so the stage is immediately alive
      const span = 0.56
      tunnelCards.forEach((card, i) => {
        const el = cardRefs.current[i]
        if (!el) return

        const baseX = card.angleCos * (width * card.radiusFactorX)
        const baseY = card.angleSin * (height * card.radiusFactorY)
        const start = Math.max(0, (i / total) * (1 - span) - (i < 2 ? 0.08 : 0))

        gsap.set(el, {
          x: baseX,
          y: baseY,
          xPercent: -50,
          yPercent: -50,
          z: i < 2 ? farZ * 0.32 : farZ,
          rotationZ: card.rotationZ,
          opacity: i < 2 ? 0.92 : 0,
        })

        tl.to(
          el,
          {
            z: nearZ,
            rotationZ: card.rotationZ * 0.4,
            ease: 'none',
            duration: span,
          },
          start,
        )

        if (i >= 2) {
          tl.to(el, { opacity: 1, duration: span * 0.22, ease: 'power1.out' }, start)
        }
        tl.to(el, { opacity: 0, duration: span * 0.24, ease: 'power1.in' }, start + span * 0.76)
      })

      // Ultra-smooth GPU pointer parallax using gsap.quickTo
      if (planeRef.current && !isMobile) {
        const qx = gsap.quickTo(planeRef.current, 'x', { duration: 0.7, ease: 'power3.out' })
        const qy = gsap.quickTo(planeRef.current, 'y', { duration: 0.7, ease: 'power3.out' })

        const onMove = (e) => {
          const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * -42
          const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * -32
          qx(nx)
          qy(ny)
        }
        window.addEventListener('pointermove', onMove, { passive: true })
        return () => window.removeEventListener('pointermove', onMove)
      }
      return undefined
    }, section)

    return () => ctx.revert()
  }, [reducedMotion, tunnelCards])

  if (reducedMotion) {
    return (
      <section className="past-events section section--ruled" id="past-events">
        <span className="cross cross--l" aria-hidden="true" />
        <span className="cross cross--r" aria-hidden="true" />
        <div className="container">
          <div className="sec-head">
            <div className="past-events__title-wrap">
              <Eyebrow>Past events</Eyebrow>
              <h2 className="h-section">
                We have done
                <br />
                this <span className="mark">before.</span>
              </h2>
            </div>
            <p className="lede">
              Summits, fireside chats and rooms packed past capacity. A few moments from our events and the hackathons by Hackers Cult.
            </p>
          </div>
          <div className="pe-static-grid">
            {photos.map((item) => (
              <figure key={item.name} className="pe-static-card">
                <img src={item.src} alt={item.alt} loading="lazy" decoding="async" />
              </figure>
            ))}
          </div>
        </div>
      </section>
    )
  }

  return (
    <section
      className="pe-tunnel section--ruled"
      id="past-events"
      ref={sectionRef}
      aria-labelledby="pe-heading"
    >
      <span className="cross cross--l" aria-hidden="true" />
      <span className="cross cross--r" aria-hidden="true" />

      <div className="pe-stage">
        {/* Central anchor heading */}
        <div className="pe-center" ref={titleRef}>
          <Eyebrow>Past events</Eyebrow>
          <h2 id="pe-heading" className="h-section pe-title">
            We have done
            <br />
            this <span className="mark">before.</span>
          </h2>
          <p className="lede pe-lede">
            Summits, fireside chats and rooms packed past capacity. Scroll to fly through our events and the hackathons by Hackers Cult.
          </p>
          <InstantCamera className="sticker pe-camera" size={84} rotate={10} aria-hidden="true" />
        </div>

        {/* 3D Z-space card plane */}
        <div className="pe-plane" ref={planeRef} aria-label="Past event photos">
          {tunnelCards.map((card, i) => (
            <figure
              key={card.key}
              className="pe-card"
              ref={(el) => {
                cardRefs.current[i] = el
              }}
              style={{ zIndex: i + 1 }}
            >
              <div className="pe-card__inner">
                <img
                  src={card.src}
                  alt={card.alt}
                  draggable={false}
                  loading="lazy"
                  decoding="async"
                />
                <figcaption className="pe-card__caption">
                  <span className="live-dot" />
                  <span>{card.title}</span>
                </figcaption>
              </div>
            </figure>
          ))}
        </div>
      </div>
    </section>
  )
}
