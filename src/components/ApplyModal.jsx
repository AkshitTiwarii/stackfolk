/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react'
import { lockScroll } from '../lib/scroll'
import { X, AlertCircle, PartyPopper } from 'lucide-react'
import { useSession } from '../hooks/useSession'
import './ApplyModal.css'

const TRACK_OPTIONS = ['AI Agents', 'Web3', 'IoT', 'Cybersecurity', 'Open Innovation']

const ROLE_OPTIONS = [
  'Full-Stack Developer',
  'AI / ML Engineer',
  'Smart Contract / Web3',
  'Security Researcher',
  'Hardware / IoT',
  'Product Designer',
]

const EMPTY_FORM = {
  name: '',
  email: '',
  track: 'AI Agents',
  role: ROLE_OPTIONS[0],
  githubUrl: '',
  teamName: '',
  ideaPitch: '',
}

export default function ApplyModal({ isOpen, initialTrack = 'AI Agents', initialIdea = '', eventStats, onClose, onSuccess }) {
  const { user } = useSession()
  const [form, setForm] = useState(EMPTY_FORM)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [confirmation, setConfirmation] = useState(null)
  const dialogRef = useRef(null)

  useEffect(() => {
    if (isOpen) {
      setForm((prev) => ({
        ...prev,
        track: TRACK_OPTIONS.includes(initialTrack) ? initialTrack : 'AI Agents',
        ideaPitch: initialIdea || prev.ideaPitch,
        // Signed-in members do not type their name and email again
        name: prev.name || user?.name || '',
        email: prev.email || user?.email || '',
      }))
      setError('')
    }
  }, [isOpen, initialTrack, initialIdea, user])

  // Lock page scroll, move focus in, restore focus on close
  useEffect(() => {
    if (!isOpen) return
    const prevOverflow = document.body.style.overflow
    const prevFocus = document.activeElement
    document.body.style.overflow = 'hidden'
    lockScroll(true)
    dialogRef.current?.querySelector('input')?.focus()
    return () => {
      document.body.style.overflow = prevOverflow
      lockScroll(false)
      prevFocus?.focus?.()
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, onClose])

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }))
    if (error) setError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setError('')

    try {
      const response = await fetch('/api/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        setError(data.error || 'Could not submit application. Please try again.')
        return
      }
      setConfirmation(data.application)
      onSuccess?.(data.application)
    } catch {
      setError('We could not reach the server. Give it a minute and try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleResetAndClose = () => {
    setConfirmation(null)
    setError('')
    setForm(EMPTY_FORM)
    onClose()
  }

  if (!isOpen) return null

  const seatsRemaining = eventStats?.seatsRemaining ?? 250

  return (
    <div
      className="apply-modal__backdrop"
      data-lenis-prevent
      onMouseDown={(e) => e.target === e.currentTarget && handleResetAndClose()}
    >
      <div
        ref={dialogRef}
        className="apply-modal__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="apply-modal-title"
      >
        <div className="apply-modal__header">
          <div>
            <div className="eyebrow">Zero-Hack #1 · 20 Jan 2027</div>
            <h3 id="apply-modal-title" className="apply-modal__title">
              {confirmation ? 'You are in.' : 'Save your seat'}
            </h3>
          </div>
          <div className="apply-modal__header-right">
            <span className="apply-modal__seats">
              <span className="live-dot" />
              {seatsRemaining} of 250 seats left
            </span>
            <button type="button" className="apply-modal__close" onClick={handleResetAndClose} aria-label="Close application modal">
              <X size={18} />
            </button>
          </div>
        </div>

        {confirmation ? (
          <div className="apply-modal__success">
            <PartyPopper size={72} aria-hidden="true" />
            <p className="apply-modal__success-text">
              Your application for <strong>Zero-Hack #1</strong> is in. Keep your Builder Pass ID handy, you will need it at check-in at 09:00. See you there.
            </p>
            <div className="apply-modal__ticket">
              <div>
                <span className="apply-modal__ticket-label">BUILDER PASS</span>
                <span className="apply-modal__ticket-id">{confirmation.id}</span>
              </div>
              <div>
                <span className="apply-modal__ticket-label">TRACK</span>
                <span className="apply-modal__ticket-val">{confirmation.track}</span>
              </div>
              <div>
                <span className="apply-modal__ticket-label">BUILDER</span>
                <span className="apply-modal__ticket-val">{confirmation.name}</span>
              </div>
            </div>
            <button type="button" className="btn btn--dark apply-modal__submit" onClick={handleResetAndClose}>
              Back to ZeroHack
            </button>
          </div>
        ) : (
          <form className="apply-modal__form" onSubmit={handleSubmit}>
            <div className="apply-modal__row">
              <label className="apply-modal__field">
                <span>Full Name *</span>
                <input type="text" required autoComplete="name" placeholder="Ada Lovelace" value={form.name} onChange={handleChange('name')} />
              </label>
              <label className="apply-modal__field">
                <span>Email *</span>
                <input type="email" required autoComplete="email" placeholder="ada@stackfolk.com" value={form.email} onChange={handleChange('email')} />
              </label>
            </div>

            <div className="apply-modal__row">
              <label className="apply-modal__field">
                <span>Track *</span>
                <select value={form.track} onChange={handleChange('track')}>
                  {TRACK_OPTIONS.map((track) => <option key={track} value={track}>{track}</option>)}
                </select>
              </label>
              <label className="apply-modal__field">
                <span>Primary Role</span>
                <select value={form.role} onChange={handleChange('role')}>
                  {ROLE_OPTIONS.map((role) => <option key={role} value={role}>{role}</option>)}
                </select>
              </label>
            </div>

            <div className="apply-modal__row">
              <label className="apply-modal__field">
                <span>GitHub / Portfolio URL</span>
                <input type="url" placeholder="https://github.com/username" value={form.githubUrl} onChange={handleChange('githubUrl')} />
              </label>
              <label className="apply-modal__field">
                <span>Team Name (optional)</span>
                <input type="text" placeholder="Solo or team name" value={form.teamName} onChange={handleChange('teamName')} />
              </label>
            </div>

            <label className="apply-modal__field">
              <span>What do you want to build in 8 hours? (optional)</span>
              <textarea rows={3} placeholder="A rough idea is fine. What problem, what stack?" value={form.ideaPitch} onChange={handleChange('ideaPitch')} />
            </label>

            {error && (
              <div className="apply-modal__error" role="alert">
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}

            <div className="apply-modal__actions">
              <button type="button" className="btn btn--light" onClick={handleResetAndClose}>Cancel</button>
              <button type="submit" className="btn btn--dark" disabled={submitting}>
                {submitting ? 'Sending...' : 'Send my application'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
