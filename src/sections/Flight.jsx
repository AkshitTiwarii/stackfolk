import { useEffect, useRef } from 'react'
import gsap from 'gsap'

// Anchor the flight to the plane printed on the globe, including on the mobile crop.
export default function Flight() {
  const button = useRef(null)
  const plane = useRef(null)
  const mask = useRef(null)
  const trail = useRef(null)
  const animation = useRef(null)

  const fly = () => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    animation.current?.kill()
    const { width, height, x, y } = button.current.getBoundingClientRect()
    const w = x + width / 2
    const h = y + height / 2 + window.scrollY
    const path = trail.current
    // A loop in the left margin, then a bank over the illustrated skyline.
    const mobilePath = 'M' + (-w - 44) + ' -14 C-165 32 -93 -110 -72 -55 S-104 33 0 0'
    path.setAttribute('d', w < 470 ? mobilePath : `M${-w - 70} ${-h * .68}
      C${-w * .63} ${-h * .38} ${-w * .47} ${-h * .91} ${-w * .77} ${-h * .74}
      S${-w * .63} ${h * .15} 0 0`)
    mask.current.setAttribute('d', path.getAttribute('d'))
    mask.current.style.strokeDasharray = '0 10000'
    const length = path.getTotalLength()
    const state = { distance: 0 }
    path.style.strokeDasharray = '7 8'
    const anchor = button.current
    anchor.classList.add('is-flying')
    animation.current = gsap.timeline({
      onComplete: () => { anchor.classList.remove('is-flying'); path.style.opacity = 0; plane.current.style.opacity = 0 },
    })
      .set(plane.current, { opacity: 1 })
      .set(path, { opacity: .65 })
      .to(state, {
        distance: length, duration: 1.65, ease: 'power1.inOut',
        onUpdate: () => {
          const p = path.getPointAtLength(state.distance)
          const prev = path.getPointAtLength(Math.max(0, state.distance - 2))
          const angle = Math.atan2(p.y - prev.y, p.x - prev.x) * 180 / Math.PI
          const t = state.distance / length
          plane.current.style.transform = `translate(${p.x}px, ${p.y}px) rotate(${angle}deg) scale(${.7 + Math.sin(t * Math.PI) * .58})`
          path.style.strokeDashoffset = -state.distance
          mask.current.style.strokeDasharray = `${state.distance} ${length}`
        },
      })
      .to(path, { opacity: 0, duration: .38 }, '-=.31')
      .to(plane.current, { opacity: 0, duration: .18 }, '-=.24')
  }

  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const cancel = () => {
      animation.current?.kill()
      button.current.classList.remove('is-flying')
      plane.current.style.opacity = 0
      trail.current.style.opacity = 0
    }
    const timer = setTimeout(() => { if (window.scrollY < 50) fly() }, 620)
    media.addEventListener('change', cancel)
    return () => {
      clearTimeout(timer)
      media.removeEventListener('change', cancel)
      animation.current?.kill()
    }
  }, [])

  return (
    <button ref={button} type="button" className="home-flight" onClick={fly} title="Fly again" aria-label="Replay paper plane flight">
      <svg width="1" height="1" className="flight-line" aria-hidden="true">
        <defs>
          <mask id="flight-draw" maskUnits="userSpaceOnUse" x="-5000" y="-3000" width="6000" height="4000">
            <path ref={mask} stroke="white" strokeWidth="6" fill="none" />
          </mask>
        </defs>
        <path ref={trail} stroke="black" strokeWidth="1.6" fill="none" mask="url(#flight-draw)" />
      </svg>
      <svg className="flight-plane" viewBox="0 0 80 50" ref={plane} aria-hidden="true">
        <path d="M3 3L77 25 3 47 17 26Z" fill="#ff681c" stroke="#160b05" strokeWidth="2.5" strokeLinejoin="round"/>
        <path d="M3 47L17 26 77 25 19 19Z" fill="#ffb174" stroke="#160b05" strokeWidth="2.5" strokeLinejoin="round"/>
      </svg>
    </button>
  )
}
