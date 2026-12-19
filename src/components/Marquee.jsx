/* eslint-disable react/prop-types */
import { useEffect, useRef } from 'react'
import { SparkleFour, LightningBolt, Asterisk, SolidStar } from 'trazo-stickers'
import { onScroll } from '../lib/scroll'
import './Marquee.css'

const items = [
  'Global builder collective',
  'Ship real things',
  'Zero-Hack #1',
  'No spectators',
  'Ideas · Code · Impact',
  'AI · Web3 · IoT · Security',
  'Built in public',
  'Open worldwide',
]

const marks = [SparkleFour, LightningBolt, Asterisk, SolidStar]

function Row({ hidden }) {
  return (
    <div className="ticker__row" aria-hidden={hidden || undefined}>
      {items.map((item, i) => {
        const Mark = marks[i % marks.length]
        return (
          <span key={item} className="ticker__item">
            {item}
            <Mark size={26} rotate={(i * 37) % 40 - 20} aria-hidden="true" />
          </span>
        )
      })}
    </div>
  )
}

/**
 * Drifts on its own, speeds up with scroll velocity and flips direction
 * with the scroll direction. Runs only while on screen.
 */
export default function MarqueeSection() {
  const wrap = useRef(null)
  const track = useRef(null)

  useEffect(() => {
    const el = track.current
    if (!el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let x = 0
    let dir = -1
    let boost = 0
    let raf = 0
    let last = 0
    let visible = false

    const off = onScroll(({ velocity, direction }) => {
      if (direction) dir = direction > 0 ? -1 : 1
      boost = Math.min(14, Math.abs(velocity) * 0.5)
    })

    const loop = (t) => {
      const dt = last ? Math.min(48, t - last) : 16
      last = t
      const half = el.scrollWidth / 2
      x += dir * (0.045 + boost * 0.06) * dt
      boost *= 0.92
      if (x <= -half) x += half
      if (x > 0) x -= half
      el.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`
      raf = visible ? requestAnimationFrame(loop) : 0
    }

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible && !raf) {
        last = 0
        raf = requestAnimationFrame(loop)
      }
    })
    io.observe(wrap.current)

    return () => {
      off()
      io.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <div className="ticker" ref={wrap} role="marquee" aria-label={items.join(', ')}>
      <div className="ticker__track" ref={track}>
        <Row />
        <Row hidden />
      </div>
    </div>
  )
}
