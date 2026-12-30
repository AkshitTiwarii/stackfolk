/* eslint-disable react/prop-types */
import { BadgeCheck } from 'lucide-react'

/** The tick after a name: gold for Stackfolk's founder, green for the Stackfolk account. Nobody else has one. */
export default function Tick({ user, size = 16 }) {
  const label = user?.founder ? 'Founder of Stackfolk' : user?.handle === 'stackfolk' ? 'Official Stackfolk account' : ''
  if (!label) return null
  return (
    <span className={`cm-tick ${user.founder ? 'cm-tick--gold' : ''}`} role="img" aria-label={label} title={label}>
      <BadgeCheck size={size} aria-hidden="true" />
    </span>
  )
}
