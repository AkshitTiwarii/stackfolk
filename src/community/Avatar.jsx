/* eslint-disable react/prop-types */
import { officialTier } from './Tick'
import './Avatar.css'

export default function Avatar({ user, size = 42 }) {
  const tier = officialTier(user)
  const ring = tier ? ` avatar--official avatar--official-${tier}${size >= 72 ? ' is-hero' : ''}` : ''
  const style = { width: size, height: size, fontSize: size * 0.38 }
  if (user.avatar) return <img className={`avatar${ring}`} src={user.avatar} alt="" style={style} />
  const initials = (user.name || user.handle || '?').split(/\s+/).slice(0, 2).map((w) => [...w][0]).join('')
  const tone = [...(user.handle || '')].reduce((n, c) => n + c.charCodeAt(0), 0) % 5
  return <span className={`avatar avatar--${tone}${ring}`} style={style} aria-hidden="true">{initials}</span>
}
