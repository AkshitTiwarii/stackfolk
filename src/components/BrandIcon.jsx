/* eslint-disable react/prop-types */
import { siDiscord, siX, siGithub, siInstagram } from 'simple-icons'

const ICONS = {
  discord: siDiscord,
  x: siX,
  github: siGithub,
  instagram: siInstagram,
  linkedin: {
    hex: '0A66C2',
    path: 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.35V9h3.414v1.561h.049c.476-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.124 2.062 2.062 0 0 1 0 4.124zM6.119 9H4.555v11.452h3.554V9H6.119zm14.328 11.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.35V9h3.414v1.561h.049c.476-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286z',
  },
}

/** Official brand marks from Simple Icons, rendered inline. */
export default function BrandIcon({ name, size = 20, color = 'currentColor', brandColor = false, title }) {
  const icon = ICONS[name]
  if (!icon) return null
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={brandColor ? `#${icon.hex}` : color}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title && <title>{title}</title>}
      <path d={icon.path} />
    </svg>
  )
}

export const brandHex = (name) => (ICONS[name] ? `#${ICONS[name].hex}` : null)
