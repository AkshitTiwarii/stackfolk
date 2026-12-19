import { InstantCamera } from 'trazo-stickers'
import eventImages from 'virtual:past-events'
import Eyebrow from '../components/Eyebrow'
import './PastEvents.css'

const SPANS = ['large', 'tall', 'medium', 'wide']

function getCardSpan(index, total) {
  if (total === 1) return 'full'
  if (total % 2 === 1 && index === total - 1) return 'full'
  return SPANS[index % SPANS.length]
}
export default function PastEvents() {
  return (
    <section className="past-events section section--ruled" id="past-events">
      <span className="cross cross--l" aria-hidden="true" />
      <span className="cross cross--r" aria-hidden="true" />
      <div className="container">
        <div className="sec-head">
          <div className="past-events__title-wrap">
            <Eyebrow num="04" data-reveal>Past events</Eyebrow>
            <h2 className="h-section" data-reveal="rise" style={{ '--d': '60ms' }}>
              We have done
              <br />
              this <span className="mark">before.</span>
            </h2>
            <InstantCamera className="sticker past-events__camera" size={96} rotate={10} aria-hidden="true" />
          </div>
          <p className="lede" data-reveal style={{ '--d': '120ms' }}>
            Summits, fireside chats and rooms packed past capacity. A few moments from the events that got us here.
          </p>
        </div>

        <div className="past-events__grid">
          {eventImages.map((item, i) => {
            const span = getCardSpan(i, eventImages.length)
            return (
              <figure
                key={item.name}
                className={`past-events__card past-events__card--${span}`}
                data-reveal
                style={{ '--d': `${80 + i * 70}ms` }}
              >
                <div className="past-events__img" data-speed="-0.06">
                  <img
                    src={item.src}
                    alt={`Stackfolk past event moment ${i + 1}`}
                    loading="lazy"
                    decoding="async"
                  />
                </div>
              </figure>
            )
          })}
        </div>
      </div>
    </section>
  )
}
