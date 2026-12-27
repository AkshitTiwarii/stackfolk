/* eslint-disable react/prop-types */
import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import BrandIcon from './BrandIcon'
import Arrow from './Arrow'
import { useSettings } from '../hooks/useContent'
import './DiscordPopup.css'

const STORAGE_KEY = 'stackfolk_discord_popup_dismissed'
const SHOW_DELAY_MS = 4500

export default function DiscordPopup({ suppressed = false }) {
  const { discord } = useSettings()
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    try {
      if (sessionStorage.getItem(STORAGE_KEY) === '1') return
    } catch {
      // Ignore storage access errors
    }

    const timer = setTimeout(() => {
      setVisible(true)
    }, SHOW_DELAY_MS)

    return () => clearTimeout(timer)
  }, [])

  const dismiss = () => {
    setVisible(false)
    try {
      sessionStorage.setItem(STORAGE_KEY, '1')
    } catch {
      // Ignore storage access errors
    }
  }

  useEffect(() => {
    if (!visible || suppressed) return
    const onKey = (e) => {
      if (e.key === 'Escape') dismiss()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [visible, suppressed])

  if (!visible || suppressed) return null

  return (
    <div
      className="dc-pop"
      role="dialog"
      aria-modal="false"
      aria-labelledby="dc-pop-title"
      aria-describedby="dc-pop-desc"
    >
      <button
        type="button"
        className="dc-pop__close"
        onClick={dismiss}
        aria-label="Close Discord invite"
      >
        <X size={16} strokeWidth={2} />
      </button>

      <div className="dc-pop__badge">
        <span className="live-dot" />
        <span>Community hub</span>
      </div>

      <div className="dc-pop__head">
        <span className="dc-pop__icon" aria-hidden="true">
          <BrandIcon name="discord" size={22} color="#fff" />
        </span>
        <div>
          <h3 id="dc-pop-title" className="dc-pop__title">
            Build with us on Discord.
          </h3>
          <p id="dc-pop-desc" className="dc-pop__desc">
            Find teammates, share progress, and hear about new events before anyone else.
          </p>
        </div>
      </div>

      <div className="dc-pop__actions">
        <a
          href={discord}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn--dark btn--sm dc-pop__cta"
          onClick={dismiss}
        >
          Join Discord
          <Arrow diagonal />
        </a>
        <button type="button" className="dc-pop__later" onClick={dismiss}>
          Maybe later
        </button>
      </div>
    </div>
  )
}
