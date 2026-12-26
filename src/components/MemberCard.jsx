/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react'
import { Check, Link2, Share2, X } from 'lucide-react'
import BrandIcon from './BrandIcon'
import { lockScroll } from '../lib/scroll'
import { SITE_URL } from '../data/seo'
import './MemberCard.css'

function cardUrl(slug) {
  const origin = typeof window !== 'undefined' ? window.location.origin : SITE_URL
  return `${origin}/partners?card=${slug}`
}

// Full-screen, shareable "X is part of Stackfolk" card.
export default function MemberCard({ partner, onClose }) {
  const { card } = partner
  const cardRef = useRef(null)
  const closeRef = useRef(null)
  const [copied, setCopied] = useState(false)
  const url = cardUrl(partner.slug)
  const shareText = card.title

  // Lock scroll, focus the close button, restore focus afterwards, Esc to close.
  useEffect(() => {
    const prevOverflow = document.body.style.overflow
    const prevFocus = document.activeElement
    document.body.style.overflow = 'hidden'
    lockScroll(true)
    closeRef.current?.focus()
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      lockScroll(false)
      window.removeEventListener('keydown', onKey)
      prevFocus?.focus?.()
    }
  }, [onClose])

  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 1800)
    return () => clearTimeout(t)
  }, [copied])

  // 3D tilt + soft light that follows the pointer (mouse and pen only).
  const onMove = (e) => {
    if (e.pointerType === 'touch') return
    const el = cardRef.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const r = el.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width
    const y = (e.clientY - r.top) / r.height
    el.style.setProperty('--rx', `${(0.5 - y) * 9}deg`)
    el.style.setProperty('--ry', `${(x - 0.5) * 11}deg`)
    el.style.setProperty('--px', `${x * 100}%`)
    el.style.setProperty('--py', `${y * 100}%`)
  }
  const onLeave = () => {
    const el = cardRef.current
    if (!el) return
    el.style.setProperty('--rx', '0deg')
    el.style.setProperty('--ry', '0deg')
    el.style.setProperty('--px', '50%')
    el.style.setProperty('--py', '30%')
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      window.prompt('Copy this link', url)
    }
  }

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: card.title, text: shareText, url })
      } catch {
        /* share sheet dismissed */
      }
    } else {
      copy()
    }
  }

  const enc = encodeURIComponent
  const xHref = `https://x.com/intent/post?text=${enc(shareText)}&url=${enc(url)}`
  const inHref = `https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}`

  return (
    <div className="mc" data-lenis-prevent onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="mc__stage" role="dialog" aria-modal="true" aria-labelledby="mc-title">
        <button ref={closeRef} type="button" className="mc__close" onClick={onClose} aria-label="Close card">
          <X size={18} strokeWidth={2.2} />
        </button>

        <div className="mc__reveal">
          <article ref={cardRef} className="mc-card" onPointerMove={onMove} onPointerLeave={onLeave}>
            <div className="mc-card__inner">
              <span className="mc-card__halo" aria-hidden="true" />
              <div className="mc-card__hero" aria-hidden="true">
                <div className="mc-card__float">
                  <img src={card.mark} alt="" className="mc-card__mark" width="440" height="327" />
                  <i className="mc-card__eye mc-card__eye--l" />
                  <i className="mc-card__eye mc-card__eye--r" />
                </div>
              </div>
              <span className="mc-card__grain" aria-hidden="true" />
              <span className="mc-card__glare" aria-hidden="true" />

              <span className="mc-card__country">{card.country}</span>
              <div className="mc-card__foot">
                <h2 id="mc-title" className="mc-card__title">{partner.name}</h2>
                <p className="mc-card__by">
                  <img src="/favicon-32.png" alt="" width="18" height="18" />
                  Part of Stackfolk
                </p>
              </div>
            </div>
          </article>
        </div>

        <div className="mc__actions">
          <button type="button" className="mc__btn mc__btn--main" onClick={share}>
            <Share2 size={16} strokeWidth={2.2} aria-hidden="true" />
            Share card
          </button>
          <button type="button" className="mc__btn" onClick={copy} aria-live="polite">
            {copied ? <Check size={16} strokeWidth={2.4} aria-hidden="true" /> : <Link2 size={16} strokeWidth={2.2} aria-hidden="true" />}
            {copied ? 'Copied!' : 'Copy link'}
          </button>
          <a className="mc__btn mc__btn--icon" href={xHref} target="_blank" rel="noopener noreferrer" aria-label="Share on X">
            <BrandIcon name="x" size={15} />
          </a>
          <a className="mc__btn mc__btn--icon" href={inHref} target="_blank" rel="noopener noreferrer" aria-label="Share on LinkedIn">
            <BrandIcon name="linkedin" size={15} />
          </a>
        </div>
      </div>
    </div>
  )
}
