/* eslint-disable react/prop-types */
import { useContext, useEffect, useRef, useState } from 'react'
import { ArrowUpRight, BriefcaseBusiness, CalendarDays, Compass, Globe2, House, MapPin, MessageCircle, PenLine, Search, Users, X } from 'lucide-react'
import { Navigate } from '../community/Link'
import { api } from '../lib/api'
import { cities, countryName, savePlace } from '../lib/places'
import './QuickSearch.css'

const destinations = [
  ['AppStorm Hub', '/hub/appstorm', CalendarDays],
  ['Community feed', '/feed', House], ['Explore', '/explore', Compass],
  ['Builders near you', '/builders', MapPin], ['Communities', '/communities', Users],
  ['Events & hackathons', '/events', CalendarDays], ['Jobs & internships', '/jobs', BriefcaseBusiness],
  ['Partners', '/partners', Users], ['Messages', '/messages', MessageCircle],
  ['Locations', '/locations', MapPin], ['Services', '/services', BriefcaseBusiness], ['ZeroHack', '/zerohack', CalendarDays],
  ['Shop', '/shop', Globe2],
].map(([title, path, icon]) => ({ title, path, icon }))


function Results({ onClose, shortcuts, onNewShipped }) {
  const navigate = useContext(Navigate)
  const [text, setText] = useState('')
  const [active, setActive] = useState(0)
  const [found, setFound] = useState(null)
  const q = text.trim().toLowerCase()
  const channelOnly = shortcuts.length > 0 && q.startsWith('#')

  useEffect(() => {
    if (q.length < 2 || channelOnly) return
    let alive = true
    const timer = setTimeout(async () => {
      try {
        const { people, posts } = await api('/search?q=' + encodeURIComponent(q))
        if (alive) setFound({ q, items: [
          ...people.slice(0, 5).map(p => ({ title: p.name, note: '@' + p.handle, path: '/u/' + p.handle, icon: Users })),
          ...posts.slice(0, 5).map(p => ({ title: p.text || 'Photo', note: '@' + p.author.handle, path: '/post/' + p.id, icon: MessageCircle })),
        ] })
      } catch {
        if (alive) setFound({ q, items: [], error: true })
      }
    }, 250)
    return () => { alive = false; clearTimeout(timer) }
  }, [q, channelOnly])

  const actions = onNewShipped
    ? [{ title: 'New Shipped post', note: 'Action', action: onNewShipped, icon: PenLine }]
    : []

  const rows = [
    ...[...actions, ...shortcuts, ...destinations].filter(d => d.title.toLowerCase().includes(q)),
    ...(q ? cities.filter(c => c.name.toLowerCase().startsWith(q)).slice(0, 5).map(c => ({
      title: c.name, note: 'Builders · ' + countryName(c.country), place: { city: c.name, country: c.country },
      path: '/builders', icon: MapPin,
    })) : []),
    ...(found?.q === q ? found.items : []),
  ]
  const choose = (item) => {
    if (!item) return
    if (item.action) {
      onClose()
      item.action()
      return
    }
    if (item.place) savePlace(item.place)
    onClose()
    navigate(item.path)
  }

  const keyboard = (e) => {
    if (e.key === 'Enter') choose(rows[active])
    if (rows.length && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
      e.preventDefault()
      const next = (active + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length
      setActive(next)
      document.getElementById('result-' + next)?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
    }
  }
  return (
    <>
      <div className="quick-input">
        <Search size={18} />
        <input autoFocus type="text" role="combobox" aria-expanded="true" aria-label="Search Stackfolk" aria-controls="quick-results"
          aria-activedescendant={rows[active] ? 'result-' + active : undefined}
          value={text} onKeyDown={keyboard} maxLength={60} placeholder={shortcuts.length ? 'Jump to a channel or community' : 'Search people, posts, cities or actions'}
          onChange={e => { setText(e.target.value); setActive(0) }} />
        <button onClick={onClose} aria-label="Close search"><X size={18} /></button>
      </div>
      <div className="quick-results" id="quick-results" role="listbox" aria-label="Search results" data-lenis-prevent>
        {rows.map(({ title, note, icon: Icon, path }, i) => (
          <button role="option" id={'result-' + i} key={(path || 'act') + i} aria-selected={active === i} tabIndex={-1}
            onMouseMove={() => setActive(i)} onClick={() => choose(rows[i])}>
            <Icon size={17} /><span>{title}</span><small>{note}</small><ArrowUpRight size={15} />
          </button>
        ))}
      </div>
      <p role="status">{!channelOnly && q.length >= 2 && found?.q !== q ? 'Searching…' : found?.q === q && found.error ? 'People and posts are unavailable right now.' :
        !rows.length ? (q.length < 2 ? 'Type at least two characters.' : 'No results. Try another name or city.') : '↑ ↓ to navigate   ·   Enter to open   ·   Esc to close'}</p>
    </>
  )
}

export default function QuickSearch({ shortcuts = [], placeholder = 'Search Stackfolk', hint = '⌘K', onNewShipped }) {
  const dialog = useRef(null)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const shortcut = (e) => {
      if (e.isComposing || document.querySelector('dialog[open], [aria-modal="true"]')) return
      if (e.key === '/' && e.target.closest('input, textarea, select, [contenteditable]')) return
      if ((e.key === '/' && !e.ctrlKey && !e.metaKey) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) {
        e.preventDefault()
        setOpen(true)
      }
    }
    document.addEventListener('keydown', shortcut)
    return () => document.removeEventListener('keydown', shortcut)
  }, [])
  useEffect(() => {
    if (open) {
      dialog.current.showModal()
      dialog.current.querySelector('input').focus()
    } else dialog.current.close()
  }, [open])

  return (
    <>
      <button type="button" className="quick-trigger" aria-label={placeholder} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Search size={16} /><span>{placeholder}</span><kbd>{hint}</kbd>
      </button>
      <dialog ref={dialog} className="quick-dialog" aria-label={placeholder} onCancel={() => setOpen(false)}
        onClick={e => { if (e.target === dialog.current) setOpen(false) }}>
        {open && <Results shortcuts={shortcuts} onNewShipped={onNewShipped} onClose={() => setOpen(false)} />}
      </dialog>
    </>
  )
}
