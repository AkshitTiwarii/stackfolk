import { TornMaskingTape } from 'trazo-stickers'
import Eyebrow from '../components/Eyebrow'
import Arrow from '../components/Arrow'
import { useSettings } from '../hooks/useContent'
import './Sponsors.css'

/* Confirmed partners. Each logo is drawn from that brand's own files. */
const partners = [
  {
    name: 'ZeroCarbon',
    logo: <img src="/partners/zerocarbon.png" alt="" width="130" height="53" loading="lazy" decoding="async" />,
  },
  {
    name: 'Countersign',
    logo: (
      <span className="partner__word partner__word--countersign">
        <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <g stroke="#1F6FFF" strokeWidth="4.6">
            <path d="M20.4 10.6A9 9 0 1 0 20.9 22.8" />
            <path d="M11.6 15.4 15 18.8 27.6 6.2" strokeLinejoin="miter" />
          </g>
        </svg>
        Countersign
      </span>
    ),
  },
  {
    name: 'Keel',
    logo: (
      <span className="partner__word partner__word--keel">
        <svg viewBox="0 0 173 107" aria-hidden="true">
          <path d="M0 107 L60 22 C68 9 82 0 100 0 H162 L135 32 C118 40 100 42 85 52 C66 66 50 92 38 100 C30 106 22 107 14 107 Z" fill="#171715" />
          <path d="M43 107 C60 92 80 70 102 58 C110 53 120 54 126 61 L173 107 Z" fill="#1e5b3a" />
        </svg>
        Keel
      </span>
    ),
  },
]
const openSlots = 8 - partners.length

export default function Sponsors() {
  const { mailto } = useSettings()
  return (
    <section className="sponsors section section--ruled" id="sponsors">
      <span className="cross cross--l" aria-hidden="true" />
      <span className="cross cross--r" aria-hidden="true" />
      <div className="container">
        <div className="sec-head">
          <div>
            <Eyebrow num="03" data-reveal>Partners</Eyebrow>
            <h2 className="h-section" data-reveal="rise" style={{ '--d': '60ms' }}>
              The people backing
              <br />
              <span className="dim">the builders.</span>
            </h2>
          </div>
          <p className="lede" data-reveal style={{ '--d': '120ms' }}>
            We are lining up partners who genuinely care about builders: prize bounties, compute credits,
            API access and mentors who show up. The full list lands before the event.
          </p>
        </div>

        <div className="tba" data-reveal style={{ '--d': '160ms' }}>
          <TornMaskingTape className="sticker tba__tape" size={120} rotate={-6} aria-hidden="true" />

          <div className="tba__top">
            <span className="chip">
              <span className="live-dot" />
              {partners.length} confirmed · more soon
            </span>
            <span className="tba__badge">Zero-Hack · 20 Jan 2027</span>
          </div>

          <div className="tba__body">
            <ul className="tba__slots" data-loop>
              {partners.map((p) => (
                <li key={p.name} className="tba__slot partner" title={p.name}>
                  <span className="sr-only">{p.name}</span>
                  <span className="partner__logo" aria-hidden="true">{p.logo}</span>
                </li>
              ))}
              {Array.from({ length: openSlots }, (_, i) => (
                <li key={i} className="tba__slot tba__slot--open" style={{ '--i': i }} aria-hidden="true">
                  <span>?</span>
                </li>
              ))}
            </ul>

            <div className="tba__content">
              <h3 className="tba__title">The first three are in.</h3>
              <p className="tba__desc">
                ZeroCarbon, Countersign and Keel are backing Zero-Hack. More bounties, compute credits
                and mentors are being locked in right now, and we will reveal the rest closer to the day.
              </p>
            </div>
          </div>

          <div className="tba__footer">
            <span className="tba__meta">Want to put your tools in front of 200+ builders?</span>
            <a href={mailto('Zero-Hack Sponsorship Inquiry')} className="btn btn--dark">
              Partner with us
              <Arrow />
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
