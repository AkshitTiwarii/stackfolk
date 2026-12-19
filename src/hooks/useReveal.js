import { useEffect } from 'react'
import { onScroll } from '../lib/scroll'

/**
 * - [data-reveal]: gets `.is-in` the first time it enters the viewport.
 *   A scroll check backs up the IntersectionObserver, so content you jump
 *   past (scrollbar drag, End key, anchor link) is never left hidden.
 * - [data-loop]:   gets `.is-visible` while on screen, so looping CSS
 *   animations (marquees, stickers) pause when off screen.
 */
export function useReveal(routeKey = '') {
  useEffect(() => {
    const reveals = [...document.querySelectorAll('[data-reveal]:not(.is-in)')]
    const loops = document.querySelectorAll('[data-loop]')
    if (!('IntersectionObserver' in window)) {
      reveals.forEach((el) => el.classList.add('is-in'))
      loops.forEach((el) => el.classList.add('is-visible'))
      return
    }

    const show = (el) => {
      el.classList.add('is-in')
      io.unobserve(el)
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) show(entry.target)
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.12 }
    )
    const loopIo = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) entry.target.classList.toggle('is-visible', entry.isIntersecting)
      },
      { rootMargin: '120px 0px' }
    )
    reveals.forEach((el) => io.observe(el))
    loops.forEach((el) => loopIo.observe(el))

    // Backup: anything whose top is already above the bottom of the screen gets shown.
    let pending = []
    const measure = () => {
      pending = reveals
        .filter((el) => !el.classList.contains('is-in'))
        .map((el) => ({ el, top: el.getBoundingClientRect().top + window.scrollY }))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(document.body)
    const off = onScroll(({ scroll, vh }) => {
      if (!pending.length) return
      const line = scroll + (vh || window.innerHeight) * 0.92
      pending = pending.filter(({ el, top }) => {
        if (el.classList.contains('is-in')) return false
        if (top < line) {
          show(el)
          return false
        }
        return true
      })
    })

    return () => {
      off()
      ro.disconnect()
      io.disconnect()
      loopIo.disconnect()
    }
  }, [routeKey])
}
