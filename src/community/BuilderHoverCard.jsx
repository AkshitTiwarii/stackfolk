/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Flame, GitBranch, MessageCircle, Rocket, Users } from 'lucide-react'
import { api } from '../lib/api'
import Avatar from './Avatar'
import { FollowButton } from './Builders'
import { Medal } from './Career'
import Link from './Link'
import Tick, { OfficialPill } from './Tick'

const cardCache = new Map()
const TTL = 60_000

/** Frosted-glass Mac-app hover card over any builder's avatar or name. */
export default function BuilderHover({ handle, user, children }) {
  const [open, setOpen] = useState(false)
  const [card, setCard] = useState(null)
  const [err, setErr] = useState('')
  const timer = useRef(null)
  const closeTimer = useRef(null)

  const clear = () => {
    clearTimeout(timer.current)
    clearTimeout(closeTimer.current)
  }

  const show = () => {
    clear()
    timer.current = setTimeout(async () => {
      setOpen(true)
      const hit = cardCache.get(handle)
      if (hit && Date.now() - hit.at < TTL) {
        setCard(hit.data)
        return
      }
      try {
        const res = await api(`/members/${handle}/card`)
        cardCache.set(handle, { data: res.card, at: Date.now() })
        setCard(res.card)
        setErr('')
      } catch (e) {
        setErr(e.message)
      }
    }, 280)
  }

  const hide = () => {
    clear()
    closeTimer.current = setTimeout(() => setOpen(false), 180)
  }

  useEffect(() => clear, [])

  const shown = card || user
  return (
    <span className="cm-hover" onPointerEnter={show} onPointerLeave={hide} onFocus={show} onBlur={hide}>
      {children}
      <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 4 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 4 }}
          transition={{ type: 'spring', stiffness: 500, damping: 35, mass: 0.7 }}
          className="cm-hovercard"
          role="dialog"
          aria-label={`${shown?.name || handle} summary`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="cm-hovercard__top">
            <Link to={`/u/${handle}`}><Avatar user={shown || { handle, name: handle }} size={44} /></Link>
            <div className="cm-hovercard__id">
              <Link to={`/u/${handle}`} className="cm-hovercard__name">
                {shown?.name || `@${handle}`}<Tick user={shown} />
                {shown?.badge && <Medal badge={shown.badge} small />}
              </Link>
              <span className="cm-meta">@{handle}{card?.level ? ` · ${card.level}` : ''}</span>
              <OfficialPill user={shown || handle} />
            </div>
          </div>

          {card?.headline && <p className="cm-hovercard__head">{card.headline}</p>}

          {card?.activeProject && (
            <p className="cm-hovercard__proj">
              <Rocket size={13} aria-hidden="true" />
              <span>{card.activeProject}</span>
            </p>
          )}

          {card?.topStack?.length > 0 && (
            <ul className="cm-stack cm-hovercard__stack" aria-label="Top stack">
              {card.topStack.slice(0, 3).map((s) => <li key={s}>{s}</li>)}
            </ul>
          )}

          {card && (
            <div className="cm-hovercard__stats">
              <span><Flame size={13} aria-hidden="true" className={card.streak > 0 ? 'is-lit' : ''} /> {card.streak}d streak</span>
              <span><Users size={13} aria-hidden="true" /> {card.followers}</span>
              {card.github && <span><GitBranch size={13} aria-hidden="true" /> {card.github}</span>}
            </div>
          )}

          {err && <p className="cm-hovercard__err">{err}</p>}

          {card && !card.mine && (
            <div className="cm-hovercard__acts">
              <FollowButton
                person={card}
                onChange={(now) => {
                  const next = { ...card, ...now }
                  setCard(next)
                  cardCache.set(handle, { data: next, at: Date.now() })
                }}
                onError={setErr}
              />
              <Link to={`/messages/${handle}`} className="btn btn--light btn--sm">
                <MessageCircle size={14} aria-hidden="true" /> Message
              </Link>
            </div>
          )}
        </motion.div>
      )}
      </AnimatePresence>
    </span>
  )
}
