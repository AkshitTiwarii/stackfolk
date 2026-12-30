/* eslint-disable react/prop-types */
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronDown, Search } from 'lucide-react'

const MENU_SPRING = { type: 'spring', visualDuration: 0.16, bounce: 0.12 }

/** Custom macOS frosted-glass dropdown replacing native OS <select>. */
export default function Select({
  value,
  onChange,
  options = [],
  placeholder = 'Choose one',
  disabled = false,
  compact = false,
  searchable,
  id,
  'aria-label': ariaLabel,
  'aria-invalid': ariaInvalid,
  name,
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const root = useRef(null)
  const searchRef = useRef(null)
  const listId = useId()

  const normalized = useMemo(() => options.map((opt) => (
    typeof opt === 'string' ? { value: opt, label: opt } : opt
  )), [options])

  const useSearch = searchable ?? normalized.length > 10
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return normalized
    return normalized.filter((o) => o.label.toLowerCase().includes(q) || String(o.value).toLowerCase().includes(q))
  }, [normalized, query])

  const current = normalized.find((o) => String(o.value) === String(value))

  useEffect(() => {
    if (!open) {
      setQuery('')
      return
    }
    const idx = Math.max(0, filtered.findIndex((o) => String(o.value) === String(value)))
    setActive(idx)
    if (useSearch) requestAnimationFrame(() => searchRef.current?.focus())
    const close = (e) => {
      if (e.type === 'keydown' && e.key === 'Escape') {
        setOpen(false)
        return
      }
      if (e.type === 'pointerdown' && !root.current?.contains(e.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (opt) => {
    if (!opt) return
    onChange?.({ target: { name, value: opt.value } }, opt.value)
    setOpen(false)
  }

  const onKeyDown = (e) => {
    if (disabled) return
    if (!open) {
      if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
        e.preventDefault()
        setOpen(true)
      }
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => Math.min(filtered.length - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(0, i - 1))
    } else if (e.key === 'Enter' && filtered[active]) {
      e.preventDefault()
      pick(filtered[active])
    } else if (e.key === 'Escape') {
      e.preventDefault()
      setOpen(false)
    }
  }

  return (
    <div className={`cm-select ${compact ? 'is-compact' : ''} ${open ? 'is-open' : ''}`} ref={root}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={ariaLabel}
        aria-invalid={ariaInvalid}
        className="cm-select__trigger"
        onClick={() => !disabled && setOpen((v) => !v)}
        onKeyDown={onKeyDown}
      >
        <span className={current ? '' : 'is-placeholder'}>{current ? current.label : placeholder}</span>
        <ChevronDown size={compact ? 13 : 15} className="cm-select__chev" aria-hidden="true" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -4 }}
            transition={MENU_SPRING}
            className="cm-select__menu"
          >
            {useSearch && (
              <div className="cm-select__search">
                <Search size={13} aria-hidden="true" />
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => { setQuery(e.target.value); setActive(0) }}
                  onKeyDown={onKeyDown}
                  placeholder="Filter…"
                  aria-label="Filter options"
                />
              </div>
            )}
            <ul id={listId} role="listbox" className="cm-select__list" data-lenis-prevent>
              {filtered.length === 0 && <li className="cm-select__empty">No matches</li>}
              {filtered.map((opt, i) => {
                const selected = String(opt.value) === String(value)
                return (
                  <li key={`${opt.value}-${i}`} role="option" aria-selected={selected}>
                    <button
                      type="button"
                      className={`cm-select__opt ${selected ? 'is-selected' : ''} ${i === active ? 'is-active' : ''}`}
                      onMouseMove={() => setActive(i)}
                      onClick={() => pick(opt)}
                    >
                      <span>{opt.label}</span>
                      {selected && <Check size={14} aria-hidden="true" />}
                    </button>
                  </li>
                )
              })}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
