/* eslint-disable react/prop-types, react-refresh/only-export-components */
import { createContext, useContext, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ImagePlus, Palette, Reply, Search, Smile, SendHorizontal, X } from 'lucide-react'
import { api, fitImage } from '../lib/api'

// What private conversations and the channels of a community share

export const LIMIT = 1000
const PHOTO = 240 * 1024
export const time = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true })
export const day = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })

/** Runs `load` now and then again every few seconds while the page is on screen. */
export function usePolling(load, seconds) {
  useEffect(() => {
    load()
    const again = () => !document.hidden && load()
    const timer = setInterval(again, seconds * 1000)
    document.addEventListener('visibilitychange', again)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', again)
    }
  }, [load, seconds])
}

/** The messages at one address: new ones arrive by themselves, older ones on request, and the newest stays in view. */
export function useThread(url, seconds, onLoad, revision = 0) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const box = useRef(null)
  const atEnd = useRef(true)
  const keepAt = useRef(null)
  const changes = useRef(0) // an answer from before a change here is out of date
  const loaded = useRef(onLoad)
  const limit = useRef(50)
  const isRoom = url.startsWith('/rooms/')
  useEffect(() => { loaded.current = onLoad })

  const load = useCallback(async () => {
    const since = ++changes.current
    try {
      const res = await api(isRoom ? url + "&limit=" + limit.current : url)
      if (since !== changes.current) return
      // Keep older pages that were loaded before
      setData((old) => {
        if (isRoom && (!old || old.messages.length <= 500 || !res.more)) return res
        const first = res.messages[0]
        const ids = new Set(res.messages.map((m) => m.id))
        const kept = old && first ? old.messages.filter((m) => m.at <= first.at && !ids.has(m.id)) : []
        return { ...res, more: kept.length ? old.more : res.more, messages: [...kept, ...res.messages] }
      })
      setError('')
      loaded.current?.(res)
    } catch (err) {
      if (since !== changes.current) return
      if ([401, 403, 404].includes(err.status)) setData(null)
      setError(err.message)
    }
  }, [url, isRoom])
  usePolling(load, seconds)
  useEffect(() => {
    if (revision) load()
  }, [revision, load])

  const toEnd = useCallback(() => {
    if (atEnd.current && box.current) box.current.scrollTop = box.current.scrollHeight
  }, [])
  const messages = data?.messages
  useLayoutEffect(() => {
    if (keepAt.current !== null && box.current) {
      box.current.scrollTop = box.current.scrollHeight - keepAt.current
      keepAt.current = null
    } else toEnd()
  }, [messages, toEnd])

  const older = async () => {
    if (isRoom && limit.current < 500) {
      keepAt.current = box.current.scrollHeight - box.current.scrollTop
      limit.current += 50
      return load()
    }
    try {
      const res = await api(`${url}${url.includes('?') ? '&' : '?'}before=${messages[0].id}`)
      keepAt.current = box.current.scrollHeight - box.current.scrollTop
      setData((d) => ({ ...d, more: res.more, messages: [...res.messages, ...d.messages] }))
    } catch (err) {
      setError(err.message)
    }
  }
  /** Sends a message. Returns whether it worked. */
  const send = async (body) => {
    try {
      const { message, ...rest } = await api(url.split('?')[0], { method: 'POST', body })
      changes.current++
      atEnd.current = true
      setError('')
      setData((d) => ({ ...d, ...rest, messages: [...d.messages.filter((m) => m.id !== message.id), message] }))
      return true
    } catch (err) {
      await load()
      setError(err.message)
      return false
    }
  }
  const remove = (id) => {
    changes.current++
    setData((d) => ({ ...d, messages: d.messages.filter((m) => m.id !== id) }))
  }
  const onScroll = (e) => { atEnd.current = e.target.scrollHeight - e.target.scrollTop - e.target.clientHeight < 60 }
  return { data, error, setError, box, onScroll, toEnd, load, older, send, remove }
}

// Links can be opened, everything else stays plain text
export const withLinks = (text) => text.split(/(https:\/\/[^\s<>"]+)/).map((part, i) => (i % 2 ? <a key={i} href={part} target="_blank" rel="noopener noreferrer nofollow ugc">{part}</a> : part))

export function Photo({ id, from, onLoad }) {
  const dialog = useRef(null)
  const src = `/api/me/photos/${id}`
  return (
    <>
      <button type="button" className="cm-shot" onClick={() => dialog.current.showModal()} aria-label={`Open the photo from ${from}`}><img src={src} alt="" onLoad={onLoad} /></button>
      <dialog ref={dialog} className="cm-lightbox" aria-label={`Photo from ${from}`} onClick={() => dialog.current.close()}>
        <img src={src} alt={`Photo from ${from}`} loading="lazy" />
        <button type="button" aria-label="Close"><X size={22} aria-hidden="true" /></button>
      </dialog>
    </>
  )
}

// Store replies as portable quotations so older clients can still display them.
const quoteLine = /^> (@\w+: [^\n]*)\n\n/
export function ChatText({ text }) {
  const quote = text.match(quoteLine)
  return quote
    ? <><span className="cm-quote">{quote[1]}</span>{withLinks(text.slice(quote[0].length))}</>
    : withLinks(text)
}

export function useChatTools(messages) {
  const [query, setQuery] = useState(null)
  const [reply, setReply] = useState('')
  const term = query?.trim().toLowerCase()
  const visible = term ? messages?.filter(m =>
    [m.text, m.author?.name, m.author?.handle].some(t => t?.toLowerCase().includes(term))
  ) : messages

  const replyTo = (m, handle) => {
    const body = (m.text || '').replace(quoteLine, '').replace(/\s+/g, ' ').trim() || 'Photo'
    const chars = Array.from(body)
    setReply('> @' + handle + ': ' + chars.slice(0, 100).join('') + (chars.length > 100 ? '…' : '') + '\n\n')
    setQuery(null)
  }
  const toggle = (
    <button className="cm-act" type="button" aria-label="Search messages" aria-expanded={query !== null}
      onClick={() => setQuery(query === null ? '' : null)}><Search size={18} /></button>
  )
  const bar = query !== null && (
    <div className="cm-find">
      <input autoFocus aria-label="Search loaded messages" placeholder="Search loaded messages" value={query}
        onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') setQuery(null) }} />
      <small role="status">{visible?.length || 0} found</small>
      <button type="button" aria-label="Close message search" onClick={() => setQuery(null)}><X size={18} /></button>
    </div>
  )
  return { visible, replyTo, toggle, bar, form: { reply, clearReply: () => setReply(''), closeSearch: () => setQuery(null) } }
}

// The community shell owns these text drafts. They never go to disk or the server.
export const ChatDrafts = createContext(null)

export function MessageForm({ thread, reply, clearReply, closeSearch, label, placeholder, photos, onSend, onError }) {
  const drafts = useContext(ChatDrafts)
  const [text, setText] = useState(() => drafts.get(thread) || '')
  const updateText = value => {
    if (value) drafts.set(thread, value)
    else drafts.delete(thread)
    setText(value)
  }
  const [photo, setPhoto] = useState('')
  const [busy, setBusy] = useState(false)
  const input = useRef(null)
  const remaining = LIMIT - reply.length - text.length
  const empty = (!text.trim() && !photo) || remaining < 0

  useEffect(() => {
    if (reply) input.current?.focus()
  }, [reply])
  useLayoutEffect(() => {
    const el = input.current
    el.style.height = 'auto'
    el.style.height = Math.min(el.scrollHeight, 140) + 'px'
  }, [text])
  const insert = (emoji) => {
    const el = input.current
    const start = el.selectionStart
    const next = text.slice(0, start) + emoji + text.slice(el.selectionEnd)
    if (next.length + reply.length > LIMIT) return
    updateText(next)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(start + emoji.length, start + emoji.length)
    })
  }

  const choose = async (file) => {
    if (!file) return
    setBusy(true)
    try {
      setPhoto(await fitImage(file, PHOTO))
      onError('')
      input.current?.focus()
    } catch (err) {
      onError(err.message)
    } finally {
      setBusy(false)
    }
  }
  const send = async (e) => {
    e.preventDefault()
    if (busy || empty) return
    setBusy(true)
    const body = { text: reply + text }
    if (photo) body.photo = photo
    if (await onSend(body)) {
      clearReply()
      closeSearch()
      if (drafts.get(thread) === text) drafts.delete(thread)
      setText('')
      setPhoto('')
      if (input.current) input.current.style.height = 'auto'
    }
    setBusy(false)
  }
  const paste = (e) => {
    const file = [...e.clipboardData.files].find((f) => f.type.startsWith('image/'))
    if (!file || !photos) return
    e.preventDefault()
    choose(file)
  }
  return (
    <form className="cm-chat__form" onSubmit={send}>
      {reply && <div className="cm-reply"><Reply size={16} /><span>{reply.slice(2)}</span>
        <button type="button" aria-label="Cancel reply" onClick={clearReply}><X size={16} /></button>
      </div>}
      {remaining < 60 && <small className="cm-remaining" role="status">{remaining} characters left</small>}
      {photo && <div className="cm-chat__photo"><img src={`data:image/jpeg;base64,${photo}`} alt="The photo you are about to send" /><button type="button" onClick={() => setPhoto('')} aria-label="Remove photo"><X size={16} aria-hidden="true" /></button></div>}
      {photos && (
        <label className="cm-act cm-chat__add" title="Send a photo">
          <ImagePlus size={21} aria-hidden="true" /><span className="sr-only">Add a photo</span>
          <input type="file" className="sr-only" accept="image/*" disabled={busy} onChange={(e) => { choose(e.target.files[0]); e.target.value = '' }} />
        </label>
      )}
      <textarea
        ref={input} readOnly={busy} value={text} rows={1} maxLength={LIMIT - reply.length} aria-label={label} placeholder={placeholder} onPaste={paste}
        onChange={e => updateText(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia('(hover: hover)').matches) send(e) }}
      />
      <Menu label="Insert emoji" icon={Smile}>
        {['👍','❤️','😂','🎉','🚀','🔥','💯','👀','👋','🙌','💡','🤝','✨','😅','🤔','🙏'].map(emoji =>
          <button key={emoji} type="button" disabled={busy} onClick={() => insert(emoji)}>{emoji}</button>)}
      </Menu>
      <button type="submit" className="btn btn--accent btn--sm" disabled={busy || empty} aria-label="Send"><SendHorizontal size={18} aria-hidden="true" /></button>
    </form>
  )
}

/** A button that opens a short list. It closes after a choice, with Escape or when the focus leaves it. */
export function Menu({ label, icon: Icon, children }) {
  const [open, setOpen] = useState(false)
  const box = useRef(null)
  useEffect(() => {
    if (!open) return
    const outside = (e) => { if (!box.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
    }
  }, [open])
  return (
    <span
      ref={box} className="cm-menu"
      onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false) }}
    >
      <button type="button" className="cm-act" aria-label={label} title={label} aria-expanded={open} onClick={() => setOpen(!open)}><Icon size={20} aria-hidden="true" /></button>
      {open && <span className="cm-menu__list cm-menu__list--down" onClick={() => setOpen(false)}>{children}</span>}
    </span>
  )
}

const WALLS = [['drawings', 'Drawings'], ['grid', 'Grid'], ['dots', 'Dots'], ['plain', 'Plain']]
const KEY = 'stackfolk-wallpaper'

export function useWallpaper() {
  const [wall, setWall] = useState(() => {
    try {
      const saved = localStorage.getItem(KEY)
      return WALLS.some(([id]) => id === saved) ? saved : 'drawings'
    } catch {
      return 'drawings'
    }
  })
  const choose = (id) => {
    setWall(id)
    try {
      localStorage.setItem(KEY, id)
    } catch { /* it lasts until the page is closed */ }
  }
  const picker = (
    <Menu label="Background" icon={Palette}>
      {WALLS.map(([id, name]) => <button key={id} type="button" aria-pressed={wall === id} onClick={() => choose(id)}><span className="cm-wall cm-swatch" data-wall={id} aria-hidden="true" />{name}</button>)}
    </Menu>
  )
  return [wall, picker]
}
