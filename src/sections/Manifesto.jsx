import { useEffect, useRef } from 'react'
import { onScroll } from '../lib/scroll'
import './Manifesto.css'

const text =
  'Most good ideas die in a group chat. Someone says “we should build that”, everyone agrees, and then nothing happens. Stackfolk is for the next part: the part where you open the laptop, find the two people who get it, and have something real to show for it.'

/* Words that turn green once lit */
const accents = new Set(['nothing', 'happens.', 'real'])

export default function Manifesto() {
  const words = text.split(' ')
  const ref = useRef(null)

  // Words light up in order as the paragraph scrolls up the screen.
  // Only words that cross the line are touched, so most frames do no DOM work.
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const spans = [...el.querySelectorAll('.manifesto__w')]
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      spans.forEach((s) => s.setAttribute('data-lit', ''))
      return
    }
    let top = 0
    let h = 1
    let lit = 0
    const measure = () => {
      top = el.getBoundingClientRect().top + window.scrollY
      h = el.offsetHeight
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(document.body)

    const off = onScroll(({ scroll, vh }) => {
      // 0 when the paragraph's top is 85% down the screen, 1 when its bottom reaches 45%
      const p = (scroll + vh * 0.85 - top) / (h + vh * 0.4)
      const next = Math.max(0, Math.min(spans.length, Math.round(p * spans.length)))
      if (next === lit) return
      const [from, to, on] = next > lit ? [lit, next, true] : [next, lit, false]
      for (let i = from; i < to; i++) spans[i].toggleAttribute('data-lit', on)
      lit = next
    })
    return () => {
      off()
      ro.disconnect()
    }
  }, [])

  return (
    <section className="manifesto section section--ruled" aria-label="Why we exist">
      <span className="cross cross--l" aria-hidden="true" />
      <span className="cross cross--r" aria-hidden="true" />
      <div className="container">
        <div className="eyebrow" data-reveal>Why we exist</div>
        <p className="manifesto__text" ref={ref}>
          <span className="sr-only">{text}</span>
          <span aria-hidden="true">
            {words.map((w, i) => (
              <span key={i} className={`manifesto__w ${accents.has(w) ? 'manifesto__w--accent' : ''}`}>
                {w}{' '}
              </span>
            ))}
          </span>
        </p>
        <p className="manifesto__sign" data-reveal>
          <span className="live-dot" /> The Stackfolk crew
        </p>
      </div>
    </section>
  )
}
