/* eslint-disable react/prop-types */
import { PaperPlane } from 'trazo-stickers'
import Arrow from '../components/Arrow'
import Locations from '../sections/Locations'
import './LocationsPage.css'

export default function LocationsPage({ onNavigate }) {
  return (
    <div className="loc-page">
      <Locations headingLevel="h1" />

      <section className="section section--ruled">
        <span className="cross cross--l" aria-hidden="true" />
        <span className="cross cross--r" aria-hidden="true" />
        <div className="container">
          <div className="loc-cta">
            <PaperPlane className="loc-cta__sticker" size={84} rotate={-8} aria-hidden="true" />
            <div className="loc-cta__copy">
              <h2 className="loc-cta__title">Planning something in one of these places?</h2>
              <p className="loc-cta__text">Tell us the city and the idea. We can help you plan and run the event.</p>
            </div>
            <a
              href="/services"
              className="btn btn--accent"
              onClick={(e) => {
                e.preventDefault()
                onNavigate?.('/services')
              }}
            >
              Host an event <Arrow />
            </a>
          </div>
        </div>
      </section>
    </div>
  )
}
