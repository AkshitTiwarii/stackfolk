/* eslint-disable react/prop-types */
import { PartyPopper } from 'trazo-stickers'
import Eyebrow from '../components/Eyebrow'
import Arrow from '../components/Arrow'
import { mailto } from '../data/contact'
import './PastSponsors.css'

const track1 = [
  { name: 'QNG', logo: '/sponsors/hd/qng.jpg', category: 'Partner' },
  { name: 'ZeroCarbon', logo: '/partners/zerocarbon.png', category: 'Partner' },
  { name: 'IDFC FIRST Bank', logo: '/sponsors/hd/idfc-first-bank.svg', category: 'Banking Partner' },
  { name: "Masters' Union", logo: '/sponsors/hd/masters-union.png', category: 'Academic Partner' },
  { name: 'for STARTUPS (Zoho)', logo: '/sponsors/hd/zoho-for-startups.svg', category: 'Cloud Partner' },
  { name: 'AbhiBus', logo: '/sponsors/hd/abhibus.png', category: 'Travel Partner' },
  { name: 'Tracxn', logo: '/sponsors/hd/tracxn.png', category: 'Market Intelligence' },
  { name: 'Headstart', logo: '/sponsors/hd/headstart.png', category: 'Ecosystem Partner' },
  { name: 'Cravova', logo: '/sponsors/hd/cravova.png', category: 'Beverage Partner' },
  { name: 'KaroStartup', logo: '/sponsors/hd/karostartup.png', category: 'Media Partner' },
  { name: 'StartupNews.fyi', logo: '/sponsors/hd/startupnews.png', category: 'Media Partner' },
  { name: 'Bizsity', logo: '/sponsors/hd/bizsity.svg', category: 'Digital Solutions' },
  { name: 'Delhi Angels', logo: '/sponsors/hd/delhi-angels.jpeg', category: 'Angel Network' },
  { name: 'Tablon', logo: '/sponsors/hd/tablon.svg', category: 'Tech Partner' },
]

const track2 = [
  { name: 'Countersign', logo: '/sponsors/hd/countersign.svg', category: 'Partner' },
  { name: 'Keel', logo: '/sponsors/hd/keel.svg', category: 'Partner' },
  { name: 'OFIS Square', logo: '/sponsors/hd/ofis-square.png', category: 'Coworking Partner' },
  { name: 'eChai Ventures', logo: '/sponsors/hd/echai-ventures.png', category: 'Founder Community' },
  { name: 'PW IOI', logo: '/sponsors/hd/pw-ioi.png', category: 'Institute of Innovation' },
  { name: "Cheero's", logo: '/sponsors/hd/cheeros.svg', category: 'Snack Partner' },
  { name: 'WORCOZ', logo: '/sponsors/hd/worcoz.png', category: 'Workplace Partner' },
  { name: 'CEDAT Dynamic Nexus', logo: '/sponsors/hd/cedat.png', category: 'Innovation Hub' },
  { name: 'Global AI Community', logo: '/sponsors/hd/global-ai-community.svg', category: 'AI Developers' },
  { name: 'Oritic.in', logo: '/sponsors/hd/oritic.png', category: 'Tech Partner' },
  { name: 'Collabify Growth Labs', logo: '/sponsors/hd/collabify.svg', category: 'Growth Partner' },
  { name: 'Hubooze', logo: '/sponsors/hd/hubooze.svg', category: 'Investor Connect' },
  { name: 'Scentiments Global', logo: '/sponsors/hd/scentiments-global.svg', category: 'Gifting Partner' },
  { name: 'Global Startups Club', logo: '/sponsors/hd/global-startups-club.png', category: 'Startup Network' },
]

const track3 = [
  { name: 'PDI Creators Hub', logo: '/sponsors/hd/pdi-creators-hub.svg', category: 'Creator Hub' },
  { name: 'AIS Signature', logo: '/sponsors/hd/ais-signature.svg', category: 'Premium Events' },
  { name: 'Startups & Life', logo: '/sponsors/hd/startups-and-life.svg', category: 'Media & Newsletter' },
  { name: 'HulChul', logo: '/sponsors/hd/hulchul.svg', category: 'Media Partner' },
  { name: 'Matyaj', logo: '/sponsors/hd/matyaj.svg', category: 'Lifestyle Partner' },
  { name: 'Crispino', logo: '/sponsors/hd/crispino.svg', category: 'Snack Partner' },
  { name: 'BEYOND', logo: '/sponsors/hd/beyond.svg', category: 'Innovation Hub' },
  { name: 'Startup Unplugged', logo: '/sponsors/hd/startup-unplugged.svg', category: 'Podcast & Media' },
  { name: 'AI Nexus', logo: '/sponsors/hd/ai-nexus.svg', category: 'AI Ecosystem' },
  { name: 'LinkedInspire', logo: '/sponsors/hd/linkedinspire.svg', category: 'Growth Community' },
  { name: 'Easy Knowledge Club', logo: '/sponsors/hd/easy-knowledge-club.svg', category: 'Knowledge Partner' },
  { name: 'Guftagu', logo: '/sponsors/hd/guftagu.svg', category: 'Community Partner' },
  { name: 'B-Monogram', logo: '/sponsors/hd/b-monogram.svg', category: 'Brand Partner' },
]

function Rail({ items, reverse, duration }) {
  return (
    <div className={`rail ${reverse ? 'rail--reverse' : ''}`} data-loop style={{ '--dur': `${duration}s` }}>
      <div className="rail__track">
        {[0, 1].map((copy) => (
          <ul key={copy} className="rail__list" aria-hidden={copy === 1 || undefined}>
            {items.map((s) => (
              <li key={s.name} className="logo-tile">
                <img src={s.logo} alt={copy === 0 ? s.name : ''} title={s.name} loading="lazy" decoding="async" />
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  )
}

export default function PastSponsors() {
  return (
    <section className="past-sponsors section section--ruled" id="past-sponsors">
      <span className="cross cross--l" aria-hidden="true" />
      <span className="cross cross--r" aria-hidden="true" />
      <div className="container past-sponsors__head">
        <Eyebrow num="02" data-reveal>Who has backed us</Eyebrow>
        <h2 className="h-section" data-reveal="rise" style={{ '--d': '60ms' }}>
          Good company
          <br />
          <span className="dim">to keep.</span>
        </h2>
        <p className="lede" data-reveal style={{ '--d': '120ms' }}>
          Banks, startups, investors, media and the snack people who kept everyone going.
          These are the folks who have supported our events so far.
        </p>
      </div>

      <div className="past-sponsors__rails" data-reveal style={{ '--d': '160ms' }}>
        <Rail items={track1} duration={70} />
        <Rail items={track2} duration={80} reverse />
        <Rail items={track3} duration={75} />
      </div>

      <div className="container">
        <div className="partner-cta" data-reveal>
          <PartyPopper className="partner-cta__sticker" size={56} rotate={-10} aria-hidden="true" />
          <div className="partner-cta__text">
            <span className="partner-cta__badge">Partner with Stackfolk</span>
            <p className="partner-cta__title">Want your logo up here next time? Let us talk.</p>
          </div>
          <a href={mailto('Stackfolk Partnership Inquiry')} className="btn btn--dark">
            Partner with us
            <Arrow />
          </a>
        </div>
      </div>
    </section>
  )
}
