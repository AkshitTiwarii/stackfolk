/* eslint-disable react/prop-types, react-refresh/only-export-components */
import { useEffect, useRef, useState } from 'react'
import { BadgeCheck } from 'lucide-react'
import Link from './Link'

const ORG_HANDLE = 'stackfolk'
const TEAM_HANDLES = new Set(['akshit', 'akshittiwari', 'akshittiwarii', 'rajan', 'lavish'])

const ROLE_TITLES = {
  akshit: 'Co-founder & CTO',
  akshittiwari: 'Co-founder & CTO',
  akshittiwarii: 'Co-founder & CTO',
  rajan: 'Founder',
}

function handleOf(userOrHandle) {
  if (!userOrHandle) return ''
  const raw = typeof userOrHandle === 'object' ? userOrHandle.handle : userOrHandle
  return String(raw || '').toLowerCase().replace(/^@/, '')
}

export function officialTier(userOrHandle) {
  if (!userOrHandle) return ''
  if (typeof userOrHandle === 'object') {
    const h = handleOf(userOrHandle)
    if (h === ORG_HANDLE || userOrHandle.official === 'org' || userOrHandle.badge?.id === 'official') return 'org'
    if (userOrHandle.founder || userOrHandle.official === 'team' || TEAM_HANDLES.has(h)) return 'team'
    return ''
  }
  const h = handleOf(userOrHandle)
  if (h === ORG_HANDLE) return 'org'
  if (TEAM_HANDLES.has(h)) return 'team'
  return ''
}

export function officialRoleTitle(userOrHandle) {
  const h = handleOf(userOrHandle)
  if (ROLE_TITLES[h]) return ROLE_TITLES[h]
  if (typeof userOrHandle === 'object' && userOrHandle?.founder) return 'Founder'
  return ''
}

function AffiliationMark({ roleTitle }) {
  const [open, setOpen] = useState(false)
  const wrap = useRef(null)

  useEffect(() => {
    if (!open) return
    const outside = (e) => { if (!wrap.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  return (
    <span
      ref={wrap}
      className="cm-aff-wrap"
      onPointerEnter={() => setOpen(true)}
      onPointerLeave={() => setOpen(false)}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        className="cm-aff-mark"
        aria-label="Affiliated with @stackfolk"
        aria-expanded={open}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen((v) => !v) }}
      >
        <img src="/apple-touch-icon.png" alt="Stackfolk" width="14" height="14" />
      </button>
      {open && (
        <span className="cm-aff-pop" role="tooltip">
          <img src="/apple-touch-icon.png" alt="" width="20" height="20" />
          <span className="cm-aff-pop__body">
            <b>
              Affiliated with{' '}
              <Link to="/u/stackfolk" className="cm-aff-pop__link" onClick={() => setOpen(false)}>@stackfolk</Link>
            </b>
            {roleTitle && <small>{roleTitle}</small>}
          </span>
        </span>
      )}
    </span>
  )
}

/**
 * Unified X-style tick after a name:
 * - green tick for official @stackfolk org account
 * - gold tick (same as Rajan's founder tick) + real Stackfolk `S` affiliation mark
 *   for @akshit, @rajan, @lavish (and any DB-verified founder).
 *   Hover or click the `S` mark to reveal "Affiliated with @stackfolk".
 */
export default function Tick({ user, size = 15, affiliated = true }) {
  const tier = officialTier(user)
  if (!tier) return null
  const roleTitle = officialRoleTitle(user)
  const label = tier === 'org'
    ? 'Official Stackfolk account'
    : roleTitle || 'Verified Stackfolk team'
  const cls = tier === 'org' ? 'cm-tick cm-tick--org' : 'cm-tick cm-tick--gold'
  return (
    <span className={cls} role="img" aria-label={label} title={label}>
      <BadgeCheck size={size} aria-hidden="true" />
      {tier === 'team' && affiliated && <AffiliationMark roleTitle={roleTitle} />}
    </span>
  )
}

/** Clean role label under profile/hover-card name (only where defined: Co-founder & CTO, Founder, or Official org). */
export function OfficialPill({ user }) {
  const tier = officialTier(user)
  if (!tier) return null
  const title = tier === 'org' ? 'Official organization' : officialRoleTitle(user)
  if (!title) return null
  return (
    <p className={`cm-officialpill cm-officialpill--${tier === 'org' ? 'org' : 'gold'}`}>
      <span className={`cm-tick cm-tick--${tier === 'org' ? 'org' : 'gold'}`} aria-hidden="true">
        <BadgeCheck size={13} />
      </span>
      <span>{title}</span>
    </p>
  )
}
