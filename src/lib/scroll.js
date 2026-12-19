import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

/**
 * One scroll source for the whole page.
 * Lenis gives smooth wheel scrolling on desktop synced directly to GSAP's ticker
 * and ScrollTrigger. Touch devices keep their native scroll, and reduced-motion
 * users get plain scrolling.
 */

const NAV_OFFSET = -88
const subs = new Set()
let lenis = null
let state = { scroll: 0, velocity: 0, direction: 0, vh: 0 }

const emit = () => subs.forEach((fn) => fn(state))

export function initScroll() {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const update = (scroll, velocity = 0, direction = 0) => {
    state = { scroll, velocity, direction, vh: window.innerHeight }
    emit()
  }

  let cleanupNative = () => {}
  let tickerFn = null

  if (!reduce) {
    lenis = new Lenis({
      autoRaf: false,
      lerp: 0.1,
      wheelMultiplier: 1,
      anchors: { offset: NAV_OFFSET },
      stopInertiaOnNavigate: true,
    })

    lenis.on('scroll', (l) => {
      update(l.scroll, l.velocity, l.direction)
      ScrollTrigger.update()
    })

    tickerFn = (time) => {
      lenis?.raf(time * 1000)
    }
    gsap.ticker.add(tickerFn)
    gsap.ticker.lagSmoothing(0)
  } else {
    let ticking = false
    const onNative = () => {
      if (ticking) return
      ticking = true
      requestAnimationFrame(() => {
        ticking = false
        update(window.scrollY)
        ScrollTrigger.update()
      })
    }
    window.addEventListener('scroll', onNative, { passive: true })
    cleanupNative = () => window.removeEventListener('scroll', onNative)
  }

  const onResize = () => {
    update(lenis ? lenis.scroll : window.scrollY)
    ScrollTrigger.refresh()
  }
  window.addEventListener('resize', onResize)
  update(window.scrollY)

  return () => {
    window.removeEventListener('resize', onResize)
    if (tickerFn) gsap.ticker.remove(tickerFn)
    cleanupNative()
    lenis?.destroy()
    lenis = null
  }
}

/** Subscribe to scroll updates. Called once immediately. Returns an unsubscribe fn. */
export function onScroll(fn) {
  subs.add(fn)
  fn(state)
  return () => subs.delete(fn)
}

export const getScroll = () => state

/** Pause / resume page scrolling (used by the modal). */
export function lockScroll(locked) {
  if (!lenis) return
  if (locked) lenis.stop()
  else lenis.start()
}

export function scrollToTarget(target) {
  const el = typeof target === 'string' ? document.querySelector(target) : target
  if (!el) return
  if (lenis) lenis.scrollTo(el, { offset: NAV_OFFSET })
  else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + NAV_OFFSET })
}
