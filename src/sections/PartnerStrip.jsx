import './PartnerStrip.css'

const featured = [
  { name: 'Zoho for Startups', src: '/sponsors/hd/zoho-for-startups.svg' },
  { name: 'Tracxn', src: '/sponsors/hd/tracxn.png', jpgInvert: true },
  { name: 'QNG', src: '/sponsors/hd/qng.jpg', jpgInvert: true },
  { name: 'ZeroCarbon', src: '/partners/zerocarbon.png' },
  { name: 'Countersign', src: '/sponsors/hd/countersign.svg' },
  { name: 'Keel', src: '/sponsors/hd/keel.svg' },
  { name: 'Headstart', src: '/sponsors/hd/headstart.png' },
  { name: 'eChai Ventures', src: '/sponsors/hd/echai-ventures.png', jpgInvert: true },
]

export default function PartnerStrip() {
  return (
    <section className="pstrip" aria-label="Backed by">
      <div className="container pstrip__inner">
        <span className="pstrip__label">Backed by</span>
        <div className="pstrip__viewport" data-loop>
          <div className="pstrip__track">
            {[0, 1].map((copy) => (
              <ul key={copy} className="pstrip__list" aria-hidden={copy === 1 || undefined}>
                {featured.map((item) => (
                  <li key={item.name} className={`pstrip__item ${item.jpgInvert ? 'pstrip__item--jpg' : ''}`}>
                    <img
                      src={item.src}
                      alt={copy === 0 ? item.name : ''}
                      title={item.name}
                      loading="lazy"
                      decoding="async"
                    />
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
