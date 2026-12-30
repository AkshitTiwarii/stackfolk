/* eslint-disable react/prop-types */
import './SpaceCover.css'

const themes = [
  ['#ff6927','#18110c'], ['#21261a','#ddf599'], ['#ffe0aa','#e64517'],
  ['#472136','#ffbcda'], ['#ffdf48','#222019'], ['#182c22','#ff9856'],
]

export default function SpaceCover({ seed, title }) {
  let hash = 5381
  for (const char of seed) hash = (Math.imul(hash, 33) ^ char.codePointAt(0)) >>> 0
  const [paper, ink] = themes[hash % themes.length]
  const form = (hash >>> 5) % 4
  const turns = 8 + ((hash >>> 8) % 8)
  return (
    <div className={'space-art style-' + form} aria-hidden="true" style={{ background: paper, color: ink }}>
      <svg viewBox="0 0 400 160" preserveAspectRatio="xMidYMid slice">
        <g transform={'translate(' + (title ? 332 : 200) + ' 80) rotate(' + hash % 180 + ')'}>
          {Array.from({length: turns}, (_,i) => (
            <g key={i} transform={'rotate(' + (360*i/turns) + ')'} fill="currentColor">
              {form === 0 && <ellipse cx="66" rx="65" ry="14" />}
              {form === 1 && <rect x="28" y="-28" width="114" height="56" rx="12" fill="none" stroke="currentColor" strokeWidth="3" />}
              {form === 2 && <path d="M0 0Q80 5 130 54L42 5Z" />}
              {form === 3 && <circle cx="74" r="62" fill="none" stroke="currentColor" strokeWidth="3" />}
            </g>
          ))}
        </g>
      </svg>
      {title && <strong>{title}</strong>}
    </div>
  )
}
