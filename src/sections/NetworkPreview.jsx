import { useState } from 'react'
import { ArrowRight, BriefcaseBusiness, CalendarDays, CodeXml, Globe2, MessageCircle, MessagesSquare, PenTool, Shapes, Smile, Terminal } from 'lucide-react'
import Link from '../community/Link'
import { eventPlace, sortedEvents } from '../data/events'
import { useEvents } from '../hooks/useEvents'
import './NetworkPreview.css'

function Feed() {
  return (
    <>
      <div className="sample-post">
        <strong><Smile /> Maya Chen <small>Looking for team</small></strong>
        <p>I’m making a map of quiet places to work in Singapore. Anyone want to help design the first version?</p>
      </div>
      <div className="sample-reply">
        <strong><Shapes /> Arjun Rao</strong>
        <p>I’m in! I’ve got a few cafés to add, too.</p>
      </div>
    </>
  )
}

function Chat() {
  return (
    <div className="sample-chat">
      <strong><Shapes /> Arjun Rao</strong>
      <p>Want to see the map so far?</p>
      <p>Yes! Can we try it on mobile?</p>
      <p>Let’s jump on a call.</p>
    </div>
  )
}

function Events() {
  const events = sortedEvents(useEvents())
  return (
    <div className="sample-list">
      {events.slice(0, 3).map((event) => (
        <strong key={event.slug || event.id}>
          {event.online ? <Globe2 /> : <CalendarDays />}
          <span>{event.title}<small>{event.date} · {eventPlace(event)}</small></span>
        </strong>
      ))}
      {!events.length && <strong><CalendarDays /> Check back for more events.</strong>}
    </div>
  )
}

function Jobs() {
  return (
    <div className="sample-list">
      <strong><CodeXml /><span>Frontend engineer<small>Engineering · Remote</small></span></strong>
      <strong><PenTool /><span>Product design intern<small>Design · Bengaluru</small></span></strong>
      <strong><Terminal /><span>Data scientist<small>Data & AI · Singapore</small></span></strong>
    </div>
  )
}

const features = [
  {
    name: 'Feed', icon: MessageCircle, view: Feed, link: '/feed', action: 'Explore the feed',
    title: 'Find your', accent: 'teammates.',
    text: 'Post an idea, ask for help with your code, or show the world what you just shipped.',
  },
  {
    name: 'Messages', icon: MessagesSquare, view: Chat, link: '/messages', action: 'Open messages',
    title: 'Talk it', accent: 'through.',
    text: 'Take a conversation from the feed into a private chat. Share a sketch or get on a call together.',
  },
  {
    name: 'Events', icon: CalendarDays, view: Events, link: '/events', action: 'Browse events',
    title: 'Meet in', accent: 'person.',
    text: 'Find a local workshop, bring a team to a hackathon, or join an online sprint from anywhere.',
  },
  {
    name: 'Jobs', icon: BriefcaseBusiness, view: Jobs, link: '/jobs', action: 'Browse jobs',
    title: 'Make your', accent: 'next move.',
    text: 'Find an internship or a full-time role. Filter openings by experience, location, and the kind of work you want to do.',
  },
]

export default function NetworkPreview() {
  const [active, setActive] = useState(features[0])
  const View = active.view
  return (
    <section className="network-preview" aria-label="Inside Stackfolk" id="ecosystem">
      <div className="home-wrap">
        <div role="group" className="network-tabs" aria-label="Preview a feature">
          {features.map((item) => (
            <button key={item.name} type="button" aria-pressed={item === active} onClick={() => setActive(item)}>
              <item.icon size={18} />{item.name}
            </button>
          ))}
        </div>
        <div className="network-feature" aria-live="polite">
          <div key={'copy-' + active.name}>
            <h2>{active.title}<br /><em>{active.accent}</em></h2>
            <p>{active.text}</p>
            <Link className="home-button" to={active.link}>{active.action} <ArrowRight size={18} /></Link>
          </div>
          <figure className="network-sample" key={active.name}>
            <View />
            <figcaption>{active.name === 'Events' ? 'Stackfolk events' : `Sample ${active.name.toLowerCase()}`}</figcaption>
          </figure>
        </div>
      </div>
    </section>
  )
}
