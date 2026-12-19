import { useState } from 'react'
import { QuestionMark } from 'trazo-stickers'
import Eyebrow from '../components/Eyebrow'
import './FAQ.css'

const faqs = [
  {
    q: 'What is Zero-Hack?',
    a: 'Zero-Hack is an 8-hour hackathon run by Stackfolk. We are bringing 200+ developers, designers and problem-solvers into one room to build things that actually work, across five tracks: AI Agents, Web3, IoT, Cybersecurity and Open Innovation.'
  },
  {
    q: 'How does the 8-hour format work?',
    a: 'We start at 09:00 with a kickoff and a quick briefing on the tracks. Then come two focused build blocks, with mentors checking in along the way. Code freezes at 15:00, followed by live demos on stage and awards for each of the five tracks. We wrap up at 17:00.'
  },
  {
    q: 'Can I come on my own?',
    a: 'Yes, and lots of people do. The first hour (09:00 to 10:00) is set aside for team matching, so you will find people whose skills fit yours. Nobody gets left building alone unless they want to.'
  },
  {
    q: 'What can I build?',
    a: 'Anything that fits one of the five tracks: AI Agents (autonomous workflows and agents), Web3 (smart contracts, DeFi, decentralised apps), IoT (connected hardware and sensors), Cybersecurity (threat defence and verifiable systems) or Open Innovation (anything that does not fit neatly anywhere else).'
  },
  {
    q: 'Does it cost anything?',
    a: 'Nothing at all. It is free for all builders we accept. Food, drinks, compute credits, testnet resources and mentor time are covered. Just bring your laptop and charger.'
  },
  {
    q: 'How is judging done?',
    a: 'Judges look at three things, which happen to be our motto. Ideas: how fresh is the approach? Code: how well is it built? Impact: does it actually work, and does it help someone? Demos have to be live. Pre-recorded videos are not allowed.'
  },
]

export default function FAQ() {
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
