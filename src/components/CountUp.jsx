/* eslint-disable react/prop-types */
import { useEffect, useRef } from 'react'
import { onScroll } from '../lib/scroll'

/** Counts a number up from 0 the first time it scrolls into view. "12h" keeps its suffix. */
export default function CountUp({ value, duration = 1400 }) {
  const ref = useRef(null)
  const match = String(value).match(/^(\d+)(.*)$/)
  const target = match ? Number(match[1]) : 0
  const suffix = match ? match[2] : ''
  const isNumber = Boolean(match)

  useEffect(() => {
    const el = ref.current
    if (!el || !isNumber) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    el.textContent = `0${suffix}`
    let raf = 0
    let started = false
    const run = () => {
      const start = performance.now()
      const tick = (t) => {
        const k = Math.min(1, (t - start) / duration)
        const eased = 1 - Math.pow(1 - k, 4)
        el.textContent = `${Math.round(target * eased).toLocaleString('en-IN')}${suffix}`
        if (k < 1) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    }
    // Starts once its top passes 90% of the screen height. Checked on every scroll,
    // so a fast fling or an anchor jump can never skip it and leave a 0 behind.
    const off = onScroll(({ vh }) => {
      if (started) return
      if (el.getBoundingClientRect().top < (vh || window.innerHeight) * 0.9) {
        started = true
        queueMicrotask(() => off?.())
        run()
      }
    })
    return () => {
      off()
      cancelAnimationFrame(raf)
    }
  }, [target, suffix, duration, isNumber])

  return <span ref={ref}>{isNumber ? `${target.toLocaleString('en-IN')}${suffix}` : value}</span>
}
