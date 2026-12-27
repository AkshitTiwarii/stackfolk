import { useState } from 'react'
import { QuestionMark } from 'trazo-stickers'
import Eyebrow from '../components/Eyebrow'
import { useContent } from '../hooks/useContent'
import './FAQ.css'

export default function FAQ() {
  const faqs = useContent('faqs')
  const [open, setOpen] = useState(0)

  return (
    <section className="faq section section--ruled" id="faq">
      <span className="cross cross--l" aria-hidden="true" />
      <span className="cross cross--r" aria-hidden="true" />
      <div className="container faq__grid">
        <div className="faq__left">
          <Eyebrow num="07" data-reveal>Questions</Eyebrow>
          <h2 className="h-section" data-reveal="rise" style={{ '--d': '60ms' }}>
            Questions?
            <br />
            <span className="mark">Good ones.</span>
          </h2>
          <QuestionMark className="sticker faq__sticker" size={88} rotate={14} aria-hidden="true" />
        </div>

        <div className="faq__list">
          {faqs.map((item, i) => {
            const isOpen = open === i
            return (
              <div key={item.q} className="faq__item" data-open={isOpen} data-reveal style={{ '--d': `${60 + i * 50}ms` }}>
                <h3>
                  <button
                    type="button"
                    className="faq__q"
                    aria-expanded={isOpen}
                    aria-controls={`faq-a-${i}`}
                    id={`faq-q-${i}`}
                    onClick={() => setOpen(isOpen ? null : i)}
                  >
                    <span>{item.q}</span>
                    <span className="faq__icon" aria-hidden="true" />
                  </button>
                </h3>
                <div id={`faq-a-${i}`} role="region" aria-labelledby={`faq-q-${i}`} className="faq__a">
                  <div><p>{item.a}</p></div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
