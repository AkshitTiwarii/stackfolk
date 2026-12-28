/* eslint-disable react/prop-types */
import './LogoOrbit.css'

function Ring({ partners, className }) {
  return (
    <ul className={`orbit__ring ${className}`}>
      {partners.map((p, i) => (
        <li key={`${p.name}-${i}`} style={{ '--at': `${(i / partners.length).toFixed(4)}turn` }}>
          <img src={p.card?.mark || p.logo} alt={p.name} title={p.name} decoding="async" />
        </li>
      ))}
    </ul>
  )
}

/** Partner logos that circle the Stackfolk mark on two rings. They stop while the pointer is over them. */
export default function LogoOrbit({ outer, inner }) {
  const withLogo = (list, max) => list.filter((p) => p.logo).slice(0, max)
  return (
    <div className="orbit" data-loop>
      <Ring partners={withLogo(outer, 7)} className="orbit__ring--outer" />
      <Ring partners={withLogo(inner, 4)} className="orbit__ring--inner" />
      <img src="/apple-touch-icon.png" alt="" className="orbit__core" width="88" height="88" />
    </div>
  )
}
