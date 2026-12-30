/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react'
import { siWhatsapp } from 'simple-icons'
import { toast } from 'sonner'
import { Ellipsis, Link2, Share2 } from 'lucide-react'
import BrandIcon from '../components/BrandIcon'
import { pageUrl } from '../data/seo'

/** Shares a page of the live site. Its picture and text in the other app come from backend/api/share.go. */
export default function ShareButton({ path, title, text }) {
  const [open, setOpen] = useState(false)
  const box = useRef(null)
  const url = pageUrl(path)
  const enc = encodeURIComponent

  useEffect(() => {
    if (!open) return
    const close = (e) => {
      if (e.type === 'keydown' ? e.key === 'Escape' : !box.current?.contains(e.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  const copy = async () => {
    setOpen(false)
    try {
      await navigator.clipboard.writeText(url)
      toast.success('Link copied')
    } catch {
      window.prompt('Copy this link', url)
    }
  }
  const more = () => {
    setOpen(false)
    navigator.share({ title, text, url }).catch(() => {}) // closed without sharing
  }
  const to = (href, icon, label) => <a href={href} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}>{icon} {label}</a>

  return (
    <div className="cm-menu cm-share" ref={box}>
      <button type="button" className="btn btn--light btn--sm" onClick={() => setOpen((v) => !v)} aria-expanded={open}><Share2 size={16} aria-hidden="true" /> Share</button>
      {open && (
        <div className="cm-menu__list">
          {to(`https://wa.me/?text=${enc(`${text}\n${url}`)}`, <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={siWhatsapp.path} /></svg>, 'WhatsApp')}
          {to(`https://x.com/intent/post?text=${enc(text)}&url=${enc(url)}`, <BrandIcon name="x" size={16} />, 'X (Twitter)')}
          {to(`https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}`, <BrandIcon name="linkedin" size={16} />, 'LinkedIn')}
          <button type="button" onClick={copy}><Link2 size={16} aria-hidden="true" /> Copy link</button>
          {navigator.share && <button type="button" onClick={more}><Ellipsis size={16} aria-hidden="true" /> More apps</button>}
        </div>
      )}
    </div>
  )
}
