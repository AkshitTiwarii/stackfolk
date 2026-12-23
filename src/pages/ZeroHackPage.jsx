/* eslint-disable react/prop-types */
import { ArrowLeft } from 'lucide-react'
import EventTicket from '../sections/EventTicket'
import Program from '../sections/Program'
import ZeroHack from '../sections/ZeroHack'
import Sponsors from '../sections/Sponsors'
import FAQ from '../sections/FAQ'
import './ZeroHackPage.css'

export default function ZeroHackPage({ onOpenApply, eventStats, onNavigate }) {
  const goHome = (e) => {
    e.preventDefault()
    onNavigate?.('/')
  }

  return (
    <div className="zh-page">
      <div className="container zh-page__top">
        <a href="/" onClick={goHome} className="zh-page__back">
          <ArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
          <span>Back to Stackfolk</span>
        </a>
        <span className="chip zh-page__pill">
          <span className="live-dot" />
          Flagship Hackathon · 20 Jan 2027
        </span>
      </div>

      <EventTicket eventStats={eventStats} />
      <Program />
      <ZeroHack onOpenApply={onOpenApply} eventStats={eventStats} />
      <Sponsors />
      <FAQ />
    </div>
  )
}
