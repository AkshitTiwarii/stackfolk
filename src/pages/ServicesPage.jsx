/* eslint-disable react/prop-types */
import { ArrowLeft, CalendarDays, Check, Handshake, Mail, Trophy, Users, Utensils, Wrench } from 'lucide-react'
import { SparkleFour, PaperPlane } from 'trazo-stickers'
import Eyebrow from '../components/Eyebrow'
import Arrow from '../components/Arrow'
import { steps } from '../data/services'
import { useContent, useSettings } from '../hooks/useContent'
import './ServicesPage.css'

const icons = {
  hackathons: Trophy,
  'tech-events': CalendarDays,
  dinners: Utensils,
  workshops: Wrench,
  community: Users,
  partnerships: Handshake,
}

const COUNT = ['', 'One way', 'Two ways', 'Three ways', 'Four ways', 'Five ways', 'Six ways', 'Seven ways', 'Eight ways', 'Nine ways']

function Crosses() {
  return (
    <>
      <span className="cross cross--l" aria-hidden="true" />
      <span className="cross cross--r" aria-hidden="true" />
    </>
  )
}

export default function ServicesPage({ onNavigate }) {
  const { email, mailto } = useSettings()
  const services = useContent('services')
  const go = (path, hash = '') => (e) => {
    e.preventDefault()
    onNavigate?.(path, hash)
  }

  return (
    <div className="sv-page">
      <div className="container sv-top">
        <a href="/" onClick={go('/')} className="sv-back">
          <ArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
          <span>Back to Stackfolk</span>
        </a>
      </div>

      <section className="section section--ruled sv-hero">
        <Crosses />
        <div className="container">
          <Eyebrow>Stackfolk services</Eyebrow>
          <h1 className="h-section sv-hero__title">
            Bring your idea.
            <br />
            We bring the <span className="mark">builders.</span>
          </h1>
          <p className="lede sv-hero__lede">
            From hackathons to small founder dinners, we plan and run events that put your company in the
            same room as developers and founders.
          </p>
          <div className="sv-hero__actions">
            <a href={mailto('Stackfolk Services Inquiry')} className="btn btn--dark">
              Start a conversation
              <Arrow />
            </a>
            <a href={mailto()} className="sv-mail">
              <Mail size={16} strokeWidth={1.8} aria-hidden="true" />
              {email}
            </a>
          </div>
          <SparkleFour className="sticker sv-hero__sparkle" size={64} rotate={10} aria-hidden="true" />
        </div>
      </section>

      <section className="section section--ruled" id="services">
        <Crosses />
        <div className="container">
          <div className="sec-head">
            <div>
              <Eyebrow num="01">What we do</Eyebrow>
              <h2 className="h-section">
                {COUNT[services.length] || 'Many ways'} to <span className="mark">work with us.</span>
              </h2>
            </div>
            <p className="lede">Pick one or combine them. If yours does not fit a box, email us anyway.</p>
          </div>

          <div className="sv-grid">
            {services.map((s) => {
              const Icon = icons[s.icon] || Handshake
              const [page, hash] = (s.exampleLink || '').split('#')
              return (
                <article key={s.id || s.title} className="sv-card">
                  <div className="sv-card__top">
                    <span className="sv-card__icon"><Icon size={20} strokeWidth={1.8} aria-hidden="true" /></span>
                    <span className="sv-card__kind">{s.kind}</span>
                  </div>
                  <h3 className="sv-card__title">{s.title}</h3>
                  <p className="sv-card__text">{s.text}</p>
                  <ul className="sv-card__points">
                    {(s.points || []).map((p) => (
                      <li key={p}>
                        <Check size={14} strokeWidth={2.6} aria-hidden="true" />
                        {p}
                      </li>
                    ))}
                  </ul>
                  <div className="sv-card__foot">
                    <a href={mailto(`${s.title} inquiry`)} className="btn btn--dark btn--sm" aria-label={`Enquire about ${s.title}`}>
                      Enquire
                      <Arrow />
                    </a>
                    {page && s.exampleLabel && (
                      <a href={s.exampleLink} onClick={go(page, hash && `#${hash}`)} className="sv-card__more">{s.exampleLabel}</a>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      </section>

      <section className="section section--ruled" id="process">
        <Crosses />
        <div className="container">
          <Eyebrow num="02">How it works</Eyebrow>
          <h2 className="h-section sv-steps__title">
            Three steps. <span className="dim">No runaround.</span>
          </h2>
          <ol className="sv-steps">
            {steps.map((s, i) => (
              <li key={s.title}>
                <span className="sv-steps__num" aria-hidden="true">0{i + 1}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section section--ruled" id="contact">
        <Crosses />
        <div className="container">
          <div className="sv-cta">
            <PaperPlane className="sticker sv-cta__sticker" size={84} rotate={-12} aria-hidden="true" />
            <div>
              <h2 className="sv-cta__title">Have something in mind?</h2>
              <p className="sv-cta__text">Write to us with the idea, however rough it is.</p>
            </div>
            <a href={mailto('Stackfolk Services Inquiry')} className="btn btn--accent">
              <Mail size={17} strokeWidth={2} aria-hidden="true" />
              {email}
            </a>
          </div>
        </div>
      </section>
    </div>
  )
}
