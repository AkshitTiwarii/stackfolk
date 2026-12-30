/* eslint-disable react/prop-types, react-refresh/only-export-components */
import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { BadgeCheck, Search, X } from 'lucide-react'
import { api } from '../lib/api'
import Avatar from './Avatar'

const MENTION_AT = /(?:^|[\s(])@([a-z0-9_]{0,20})$/i

export function useMentionTrigger(text, setText, inputRef) {
  const [match, setMatch] = useState(null) // { start, end, query }
  const [items, setItems] = useState([])
  const [active, setActive] = useState(0)

  const inspect = (val, cursor) => {
    const pos = typeof cursor === 'number' ? cursor : val.length
    const before = val.slice(0, pos)
    const m = before.match(MENTION_AT)
    if (!m) {
      setMatch(null)
      return
    }
    const query = m[1]
    const start = pos - query.length - 1
    setMatch({ start, end: pos, query })
    setActive(0)
  }

  const query = match?.query ?? null
  useEffect(() => {
    if (query === null) {
      setItems([])
      return
    }
    let alive = true
    const t = setTimeout(() => {
      api(`/suggest/mentions?q=${encodeURIComponent(query)}`).then(
        (res) => { if (alive) setItems(res?.people || []) },
        () => { if (alive) setItems([]) },
      )
    }, query ? 110 : 0)
    return () => { alive = true; clearTimeout(t) }
  }, [query])

  const pick = (person) => {
    if (!match) return
    const insert = `@${person.handle} `
    const next = text.slice(0, match.start) + insert + text.slice(match.end)
    setText(next)
    setMatch(null)
    setItems([])
    requestAnimationFrame(() => {
      const el = inputRef.current
      if (!el) return
      const at = match.start + insert.length
      el.focus()
      el.setSelectionRange(at, at)
    })
  }

  const onKeyDown = (e) => {
    if (match === null || !items.length) return false
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => (i + 1) % items.length)
      return true
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => (i - 1 + items.length) % items.length)
      return true
    }
    if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault()
      pick(items[active] || items[0])
      return true
    }
    if (e.key === 'Escape') {
      e.preventDefault()
      setMatch(null)
      return true
    }
    return false
  }

  return {
    open: match !== null && items.length > 0,
    items,
    active,
    inspect,
    pick,
    onKeyDown,
    close: () => setMatch(null),
  }
}

export function MentionPopover({ mention, above = false }) {
  return (
    <AnimatePresence>
      {mention.open && (
        <motion.div
          className={`cm-mentionpop ${above ? 'is-above' : ''}`}
          role="listbox"
          aria-label="Mention suggestions"
          initial={{ opacity: 0, y: above ? 6 : -6, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: above ? 4 : -4, scale: 0.97 }}
          transition={{ type: 'spring', visualDuration: 0.14, bounce: 0.1 }}
        >
          {mention.items.map((p, i) => (
            <button
              key={p.handle}
              type="button"
              role="option"
              aria-selected={i === mention.active}
              className={`cm-mentionpop__row ${i === mention.active ? 'is-active' : ''}`}
              onMouseDown={(e) => { e.preventDefault(); mention.pick(p) }}
            >
              <Avatar user={p} size={26} />
              <span className="cm-mentionpop__meta">
                <b>
                  {p.name}
                  {(p.handle === 'stackfolk' || p.badge?.id === 'official') && (
                    <BadgeCheck size={13} className="cm-official-icon" aria-label="Official" />
                  )}
                </b>
                <small>@{p.handle}</small>
              </span>
            </button>
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function PeopleTagPicker({ label, placeholder, value = [], onChange, max = 5, excludeHandle = '' }) {
  const [q, setQ] = useState('')
  const [options, setOptions] = useState([])
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    let alive = true
    const t = setTimeout(() => {
      api(`/suggest/mentions?q=${encodeURIComponent(q.trim())}`).then(
        (res) => {
          if (!alive) return
          const filtered = (res?.people || []).filter(
            (p) => p.handle !== excludeHandle && !value.includes(p.handle),
          )
          setOptions(filtered)
        },
        () => { if (alive) setOptions([]) },
      )
    }, q.trim() ? 130 : 0)
    return () => { alive = true; clearTimeout(t) }
  }, [open, q, value, excludeHandle])

  const add = (handle) => {
    if (value.length >= max || value.includes(handle)) return
    onChange([...value, handle])
    setQ('')
    setOpen(false)
  }

  return (
    <div className="cm-tagpicker">
      <div className="cm-tpl__chips">
        {value.map((h) => (
          <button
            key={h}
            type="button"
            className={`cm-chip is-on ${h === 'stackfolk' ? 'is-official' : ''}`}
            onClick={() => onChange(value.filter((x) => x !== h))}
          >
            @{h}
            {h === 'stackfolk' && <BadgeCheck size={12} aria-hidden="true" />}
            <X size={11} aria-hidden="true" />
          </button>
        ))}
        {value.length < max && (
          <span className="cm-tagpicker__input">
            <Search size={13} aria-hidden="true" />
            <input
              value={q}
              onFocus={() => setOpen(true)}
              onBlur={() => setTimeout(() => setOpen(false), 140)}
              onChange={(e) => { setQ(e.target.value); setOpen(true) }}
              placeholder={placeholder || label}
              aria-label={label}
            />
          </span>
        )}
      </div>
      {open && options.length > 0 && (
        <div className="cm-tagpicker__menu" role="listbox">
          {options.map((p) => (
            <button key={p.handle} type="button" onMouseDown={(e) => { e.preventDefault(); add(p.handle) }}>
              <Avatar user={p} size={22} />
              <b>{p.name}</b>
              {(p.handle === 'stackfolk' || p.badge?.id === 'official') && (
                <BadgeCheck size={12} className="cm-official-icon" aria-label="Official" />
              )}
              <small>@{p.handle}</small>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
