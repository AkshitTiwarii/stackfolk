import './PartnerStrip.css'

// `label` is set when the file is only the icon, so the name is written next to it.
const featured = [
  { name: 'Serverpod', src: '/sponsors/hd/serverpod.svg' },
  { name: 'OpenAI', src: '/partners/network/openai.svg', wordmark: true },
  { name: 'ElevenLabs', src: '/sponsors/hd/elevenlabs.svg', label: 'ElevenLabs', tight: true },
  { name: 'n8n', src: '/sponsors/hd/n8n.svg', label: 'n8n' },
  { name: 'Mistral AI', src: '/partners/network/mistral-ai.png', wordmark: true },
  { name: 'GitHub', src: '/sponsors/hd/github.svg', label: 'GitHub' },
  { name: 'Major League Hacking', src: '/partners/network/mlh.png' },
  { name: 'Fish Audio', src: '/sponsors/hd/fish-audio.svg', label: 'Fish Audio' },
  { name: 'Algorand', src: '/partners/network/algorand.png' },
  { name: 'Render', src: '/partners/network/render.png', wordmark: true },
  { name: 'adaption', src: '/sponsors/hd/adaption.svg', wordmark: true },
  { name: 'Tavily', src: '/partners/network/tavily.png' },
  { name: 'GeeksforGeeks', src: '/sponsors/hd/geeksforgeeks.svg', label: 'GeeksforGeeks' },
  { name: 'Tripo AI', src: '/partners/network/tripo.png', label: 'Tripo AI' },
  { name: 'Unstop', src: '/partners/network/unstop.png' },
  { name: 'Zoho for Startups', src: '/sponsors/hd/zoho-for-startups.svg' },
  { name: 'Masters’ Union', src: '/partners/network/masters-union.png' },
  { name: 'Tracxn', src: '/sponsors/hd/tracxn.png', jpgInvert: true },
  { name: 'Chitkara University', src: '/partners/network/chitkara-university.svg', jpgInvert: true },
  { name: 'QNG', src: '/sponsors/hd/qng.jpg', jpgInvert: true },
  { name: 'ZeroCarbon', src: '/partners/zerocarbon.png' },
  { name: 'Corsair', src: '/partners/network/corsair.png', label: 'Corsair' },
  { name: 'Countersign', src: '/sponsors/hd/countersign.svg' },
  { name: 'Keel', src: '/sponsors/hd/keel.svg' },
  { name: 'Fruuto', src: '/partners/network/fruuto.png' },
  { name: 'Headstart', src: '/sponsors/hd/headstart.png' },
  { name: 'eChai Ventures', src: '/sponsors/hd/echai-ventures.png', jpgInvert: true },
  { name: 'Decoder Lab', src: '/partners/network/decoder-lab.jpg', label: 'Decoder Lab', tile: true },
]

// Two rows that drift in opposite directions.
const half = Math.ceil(featured.length / 2)
const rows = [featured.slice(0, half), featured.slice(half)]

export default function PartnerStrip() {
  return (
    <section className="pstrip" aria-label="Our network">
      <div className="container pstrip__inner">
        <span className="pstrip__label">Our network</span>
        <div className="pstrip__viewport" data-loop>
          {rows.map((items, row) => (
            <div key={row} className={`pstrip__track ${row === 1 ? 'pstrip__track--reverse' : ''}`}>
              {[0, 1].map((copy) => (
                <ul key={copy} className="pstrip__list" aria-hidden={copy === 1 || undefined}>
                  {items.map((item) => (
                    <li key={item.name} className={`pstrip__item ${item.jpgInvert ? 'pstrip__item--jpg' : ''} ${item.label ? 'pstrip__item--icon' : ''} ${item.tight ? 'pstrip__item--tight' : ''} ${item.wordmark ? 'pstrip__item--wordmark' : ''} ${item.tile ? 'pstrip__item--tile' : ''}`}>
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
          ))}
        </div>
      </div>
    </section>
  )
}
