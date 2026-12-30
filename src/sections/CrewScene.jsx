import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import './CrewScene.css'

/** The crew at their desk. The plane flies its loop, the heart beats and the coffee steams. */
export default function CrewScene() {
  const scene = useRef(null)
  const plane = useRef(null)
  const trail = useRef(null)
  const reveal = useRef(null)

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return // the still picture is complete
    const path = trail.current
    const length = path.getTotalLength()
    const rest = length * 0.79 // where the plane waits, next to the third builder
    const at = { d: 0 }
    const place = () => {
      const p = path.getPointAtLength(at.d)
      const before = path.getPointAtLength(Math.max(0, at.d - 3))
      const angle = at.d < 3 ? 20 : Math.atan2(p.y - before.y, p.x - before.x) * 180 / Math.PI
      plane.current.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${angle})`)
      reveal.current.style.strokeDasharray = `${Math.max(0, at.d - 48)} ${length}`
    }
    const flight = gsap.timeline({ repeat: -1, repeatDelay: 1.2, delay: 0.7, paused: true })
      .set(at, { d: 0, onComplete: place })
      .set([plane.current, path], { opacity: 0 })
      .to([plane.current, path], { opacity: 1, duration: 0.2 })
      .to(at, { d: rest, duration: 2.6, ease: 'power1.inOut', onUpdate: place }, '<')
      .to(at, { d: length, duration: 1, ease: 'power2.in', onUpdate: place }, '+=3')
      .to([path, plane.current], { opacity: 0, duration: 0.5 }, '-=0.2')
    place()
    gsap.set([plane.current, path], { opacity: 0 })

    const seen = new IntersectionObserver(([entry]) => (entry.isIntersecting ? flight.play() : flight.pause()))
    seen.observe(scene.current)
    return () => {
      seen.disconnect()
      flight.kill()
    }
  }, [])

  return (
    <div className="crew" ref={scene}>
      <div className="crew__art">
        <img src="/home/crew-scene.webp" width="1440" height="554" alt="Three builders laughing and working together around a laptop" />
        <svg viewBox="0 0 1440 554" aria-hidden="true">
          <mask id="crew-trail" maskUnits="userSpaceOnUse" x="800" y="-80" width="760" height="300">
            <path ref={reveal} d="M838 152C880 172 915 140 943 104C975 62 940 26 912 48C888 70 906 112 962 107C1030 100 1050 48 1130 58C1185 66 1215 72 1268 50C1340 20 1420 -20 1500 -60" stroke="#fff" strokeWidth="14" strokeDasharray="378 2000" fill="none" />
          </mask>
          <path ref={trail} className="crew__trail" mask="url(#crew-trail)" d="M838 152C880 172 915 140 943 104C975 62 940 26 912 48C888 70 906 112 962 107C1030 100 1050 48 1130 58C1185 66 1215 72 1268 50C1340 20 1420 -20 1500 -60" />
          <g ref={plane} transform="translate(1262 52) rotate(-20)">
            <path className="crew__ink" d="M58 0-50-34-28-2-50 32Z" fill="#fff" />
            <path className="crew__ink" d="M58 0-28-2-34 34-14 12Z" fill="#ff681c" />
          </g>
          <g className="crew__bubble">
            <path className="crew__ink" d="M513 18C551 18 571 40 571 67C571 95 548 113 514 113C507 113 500 121 484 138C486 124 487 112 483 107C464 100 454 86 454 67C454 38 478 18 513 18Z" fill="#fff" />
            <path className="crew__heart" d="M514 95C480 72 478 45 498 40C508 38 513 47 514 52C516 45 523 36 534 39C552 46 548 74 514 95Z" fill="#ff681c" />
          </g>
          <path className="crew__sparks" d="M54 116 69 136M85 110 88 134M34 150 55 154" />
          <path className="crew__steam" d="M176 396C166 380 188 370 178 352M200 392C190 374 212 362 202 342M222 396C212 380 234 370 224 354" />
        </svg>
      </div>
    </div>
  )
}
