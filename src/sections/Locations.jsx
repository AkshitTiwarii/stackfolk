/* eslint-disable react/prop-types */
import { useState } from 'react'
import Eyebrow from '../components/Eyebrow'
import { landRows, locations, map } from '../data/locations'
import '../pages/LocationsPage.css'

const px = (lon) => lon - map.west
const py = (lat) => map.north - lat

// Every land dot as a zero-length line; round caps turn each into a circle.
const dots = landRows
  .flatMap((row, r) =>
    [...row].flatMap((hex, h) =>
      [0, 1, 2, 3]
        .filter((b) => (parseInt(hex, 16) >> (3 - b)) & 1)
        .map((b) => `M${(h * 4 + b) * map.step} ${r * map.step}h0`),
    ),
  )
  .join('')

// A curve from each location to the next, west to east
const routes = locations.slice(1).map((to, i) => {
  const from = locations[i]
  const [x1, y1, x2, y2] = [px(from.lon), py(from.lat), px(to.lon), py(to.lat)]
  return `M${x1} ${y1}Q${(x1 + x2) / 2} ${Math.min(y1, y2) - (x2 - x1) * 0.22} ${x2} ${y2}`
})

/**
 * The "We operate in four countries" dotted world map.
 * Used as the main block of /locations (headingLevel h1) and as a section on the home page.
 */
export default function Locations({ headingLevel = 'h2', eyebrow, id = 'map', className = '' }) {
  const Title = headingLevel
  const [active, setActive] = useState('india')

  return (
    <section className={`loc ${className}`} id={id} data-loop>
      <div className="container">
        <div className="loc__head">
          {eyebrow && <Eyebrow num={eyebrow.num}>{eyebrow.label}</Eyebrow>}
          <Title className="loc__title">
            We operate in <span className="mark">four countries.</span>
          </Title>
          <p className="lede loc__lede">
            Stackfolk works with builders, companies and campuses in the USA, Dubai, India and Singapore.
          </p>
        </div>

        <div className="loc-map">
          <div className="loc-map__inner" style={{ aspectRatio: `${map.width} / ${map.height}` }}>
            <svg viewBox={`-2 -2 ${map.width + 4} ${map.height + 4}`} preserveAspectRatio="none" aria-hidden="true">
              <path className="loc-map__land" d={dots} />
              {routes.map((d) => (
                <g key={d}>
                  <path className="loc-map__route" d={d} />
                  <path className="loc-map__pulse" d={d} pathLength="100" />
                </g>
              ))}
            </svg>
            {locations.map((l) => (
              <button
                key={l.id}
                type="button"
                className={`loc-pin loc-pin--${l.side} ${active === l.id ? 'is-on' : ''}`}
                style={{
                  left: `${((px(l.lon) + 2) / (map.width + 4)) * 100}%`,
                  top: `${((py(l.lat) + 2) / (map.height + 4)) * 100}%`,
                }}
                aria-pressed={active === l.id}
                onClick={() => setActive(l.id)}
                onPointerEnter={() => setActive(l.id)}
              >
                <span className="loc-pin__dot" />
                <span className="loc-pin__label">{l.name}</span>
              </button>
            ))}
          </div>
        </div>

      </div>
    </section>
  )
}
