import './PartnerStrip.css'

// `label` is set when the file is only the icon, so the name is written next to it.
const featured = [
  { name: 'Serverpod', src: '/sponsors/hd/serverpod.svg' },
  { name: 'ElevenLabs', src: '/sponsors/hd/elevenlabs.svg', label: 'ElevenLabs', tight: true },
  { name: 'n8n', src: '/sponsors/hd/n8n.svg', label: 'n8n' },
  { name: 'GitHub', src: '/sponsors/hd/github.svg', label: 'GitHub' },
  { name: 'Fish Audio', src: '/sponsors/hd/fish-audio.svg', label: 'Fish Audio' },
  { name: 'adaption', src: '/sponsors/hd/adaption.svg', wordmark: true },
  { name: 'GeeksforGeeks', src: '/sponsors/hd/geeksforgeeks.svg', label: 'GeeksforGeeks' },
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
                  <li key={item.name} className={`pstrip__item ${item.jpgInvert ? 'pstrip__item--jpg' : ''} ${item.label ? 'pstrip__item--icon' : ''} ${item.tight ? 'pstrip__item--tight' : ''} ${item.wordmark ? 'pstrip__item--wordmark' : ''}`}>
                    <img
                      src={item.src}
                      alt={copy === 0 && !item.label ? item.name : ''}
                      title={item.name}
                      loading="lazy"
                      decoding="async"
                    />
                    {item.label && <span className="pstrip__name">{item.label}</span>}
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
