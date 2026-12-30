/* eslint-disable react/prop-types, react-refresh/only-export-components */
import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { BadgeCheck, Hash, UserPlus, X } from 'lucide-react'
import { api } from '../lib/api'
import Avatar from './Avatar'

const MENTION_AT = /(?:^|[\s(])@([a-z0-9_]{0,20})$/i
const HASH_AT = /(?:^|[\s(])#([a-z0-9_-]{0,28})$/i
const DEFAULT_TAGS = ['buildinpublic', 'webdev', 'ai', 'flutter', 'go', 'react', 'opensource', 'appstorm', 'design', 'devtools']

export function useMentionTrigger(text, setText, inputRef, { enableTags = false } = {}) {
  const [match, setMatch] = useState(null) // { kind: 'mention' | 'tag', start, end, query }
  const [items, setItems] = useState([])
  const [active, setActive] = useState(0)
  const [trending, setTrending] = useState(DEFAULT_TAGS)

  useEffect(() => {
    if (!enableTags) return
    api('/around').then(
      (res) => {
        const live = (res?.tags || []).map((t) => t.tag).filter(Boolean)
        setTrending([...new Set([...live, ...DEFAULT_TAGS])])
      },
      () => {},
    )
  }, [enableTags])

  const inspect = (val, cursor) => {
    const pos = typeof cursor === 'number' ? cursor : val.length
    const before = val.slice(0, pos)
    const m = before.match(MENTION_AT)
    if (m) {
      const query = m[1]
      setMatch({ kind: 'mention', start: pos - query.length - 1, end: pos, query })
      setActive(0)
      return
    }
    if (enableTags) {
      const h = before.match(HASH_AT)
      if (h) {
        const query = h[1]
        setMatch({ kind: 'tag', start: pos - query.length - 1, end: pos, query })
        setActive(0)
        return
      }
    }
    setMatch(null)
  }

  const kind = match?.kind ?? null
  const query = match?.query ?? null
  useEffect(() => {
    if (!kind || query === null) {
      setItems([])
      return
    }
    if (kind === 'tag') {
      const q = query.toLowerCase()
      const filtered = trending.filter((t) => !q || t.toLowerCase().includes(q)).slice(0, 7)
      setItems(filtered.map((tag) => ({ kind: 'tag', tag })))
      return
    }
    let alive = true
    const t = setTimeout(() => {
      api(`/suggest/mentions?q=${encodeURIComponent(query)}`).then(
        (res) => { if (alive) setItems((res?.people || []).map((p) => ({ ...p, kind: 'mention' }))) },
        () => { if (alive) setItems([]) },
      )
    }, query ? 110 : 0)
    return () => { alive = true; clearTimeout(t) }
  }, [kind, query, trending])

  const pick = (item) => {
    if (!match) return
    const insert = item.kind === 'tag' ? `#${item.tag} ` : `@${item.handle} `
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
    if (!match || !items.length) return false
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
    open: Boolean(match && items.length > 0),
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
          aria-label="Suggestions"
          initial={{ opacity: 0, y: above ? 6 : -6, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: above ? 4 : -4, scale: 0.97 }}
          transition={{ type: 'spring', visualDuration: 0.14, bounce: 0.1 }}
        >
          {mention.items.map((item, i) => (
            item.kind === 'tag' ? (
              <button
                key={`#${item.tag}`}
                type="button"
                role="option"
                aria-selected={i === mention.active}
                className={`cm-mentionpop__row ${i === mention.active ? 'is-active' : ''}`}
                onMouseDown={(e) => { e.preventDefault(); mention.pick(item) }}
              >
                <span className="cm-mentionpop__hash" aria-hidden="true"><Hash size={13} /></span>
                <span className="cm-mentionpop__meta"><b>#{item.tag}</b></span>
              </button>
            ) : (
              <button
                key={item.handle}
                type="button"
                role="option"
                aria-selected={i === mention.active}
                className={`cm-mentionpop__row ${i === mention.active ? 'is-active' : ''}`}
                onMouseDown={(e) => { e.preventDefault(); mention.pick(item) }}
              >
                <Avatar user={item} size={26} />
                <span className="cm-mentionpop__meta">
                  <b>
                    {item.name}
                    {(item.handle === 'stackfolk' || item.badge?.id === 'official') && (
                      <BadgeCheck size={13} className="cm-official-icon" aria-label="Official" />
                    )}
                  </b>
                  <small>@{item.handle}</small>
                </span>
              </button>
            )
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function CollaboratorBar({ value = [], onChange, max = 5, excludeHandle = '', onClose }) {
  const [q, setQ] = useState('')
  const [options, setOptions] = useState([])
  const [open, setOpen] = useState(true)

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
    }, q.trim() ? 110 : 0)
    return () => { alive = true; clearTimeout(t) }
  }, [open, q, value, excludeHandle])

  const add = (handle) => {
    if (value.length >= max || value.includes(handle)) return
    onChange([...value, handle])
    setQ('')
  }

  return (
    <div className="cm-collabbar">
      <UserPlus size={14} className="cm-collabbar__icon" aria-hidden="true" />
      <div className="cm-collabbar__in">
        {value.map((h) => (
          <button
            key={h}
            type="button"
            className={`cm-chip is-on ${h === 'stackfolk' ? 'is-official' : ''}`}
            onClick={() => onChange(value.filter((x) => x !== h))}
          >
            @{h}
            {h === 'stackfolk' && <BadgeCheck size={11} aria-hidden="true" />}
            <X size={11} aria-hidden="true" />
          </button>
        ))}
        {value.length < max && (
          <input
            autoFocus
            value={q}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 140)}
            onKeyDown={(e) => { if (e.key === 'Escape') onClose?.() }}
            onChange={(e) => { setQ(e.target.value); setOpen(true) }}
            placeholder={value.length ? 'Add another…' : 'Search collaborator…'}
            aria-label="Search collaborator"
          />
        )}
      </div>
      {onClose && (
        <button type="button" className="cm-collabbar__x" onClick={onClose} aria-label="Close collaborator search">
          <X size={13} aria-hidden="true" />
        </button>
      )}
      {open && options.length > 0 && value.length < max && (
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
