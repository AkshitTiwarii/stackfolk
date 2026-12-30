/* eslint-disable react/prop-types */
import EventTicket from '../sections/EventTicket'
import Program from '../sections/Program'
import ZeroHack from '../sections/ZeroHack'
import Sponsors from '../sections/Sponsors'
import FAQ from '../sections/FAQ'
import './ZeroHackPage.css'

export default function ZeroHackPage({ onOpenApply, eventStats }) {
  return (
    <div className="zh-page">
      <div className="container zh-page__top">
        <span className="chip zh-page__pill">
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
