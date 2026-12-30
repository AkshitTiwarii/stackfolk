/* eslint-disable react/prop-types, react-refresh/only-export-components */
import { createContext, useContext, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { Film, ImagePlus, Palette, Reply, Search, Smile, SmilePlus, Sticker, SendHorizontal, X } from 'lucide-react'
import { api, fitImage } from '../lib/api'
import { EMOJI_CATEGORIES, EMOJI_KEYWORDS, FX_GIFS, getRecentEmoji, isAllowedGifUrl, mediaLabel, pushRecentEmoji, REACTION_EMOJI, STICKERS } from './chatMedia'
import { MentionPopover, useMentionTrigger } from './MentionBox'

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
export function stripQuote(text = '', media = null) {
  const quote = text.match(quoteLine)
  const clean = quote ? `↩ ${text.slice(quote[0].length).trim()}` : text.trim()
  if (clean) return clean
  return media ? mediaLabel(media) : quote ? '↩ Photo' : ''
}

export function ChatMedia({ media }) {
  if (!media) return null
  if (media.kind === 'sticker') {
    const def = STICKERS.find((s) => s.id === media.id)
    if (!def) return <span className="cm-meta">{media.title || 'Sticker'}</span>
    return (
      <div className={`cm-sticker cm-sticker--${def.tone}`} role="img" aria-label={def.title}>
        <span className="cm-sticker__emoji" aria-hidden="true">{def.emoji}</span>
        <span className="cm-sticker__text">
          <b>{def.tag}</b>
          <small>{def.sub}</small>
        </span>
      </div>
    )
  }
  if (media.url) {
    return (
      <div className="cm-gif">
        <img src={media.url} alt={media.title || 'GIF'} loading="lazy" />
        <span className="cm-gif__tag" aria-hidden="true">GIF</span>
      </div>
    )
  }
  const fx = FX_GIFS.find((g) => g.id === media.id)
  if (!fx) return null
  return (
    <div className={`cm-fxgif cm-fxgif--${fx.tone} is-${fx.anim}`} role="img" aria-label={fx.title}>
      <span className="cm-fxgif__bg" aria-hidden="true" />
      <span className="cm-fxgif__emoji" aria-hidden="true">{fx.emoji}</span>
      <b className="cm-fxgif__caption">{fx.caption}</b>
      <span className="cm-gif__tag" aria-hidden="true">GIF</span>
    </div>
  )
}

export function TypingBar({ users }) {
  if (!users?.length) return null
  const label = users.length === 1
    ? `${users[0].name} is typing`
    : users.length === 2
      ? `${users[0].name} and ${users[1].name} are typing`
      : `${users.length} builders are typing`
  return (
    <div className="cm-typing" role="status" aria-live="polite">
      <span className="cm-typing__dots" aria-hidden="true"><i /><i /><i /></span>
      <span>{label}…</span>
    </div>
  )
}

export function ReactionPicker({ onPick, onClose }) {
  const [q, setQ] = useState('')
  const term = q.trim().toLowerCase()
  const shown = term
    ? REACTION_EMOJI.filter((e) => (EMOJI_KEYWORDS[e] || '').includes(term) || e.includes(term))
    : REACTION_EMOJI
  return (
    <motion.div
      className="cm-reactpop"
      initial={{ opacity: 0, scale: 0.94, y: 4 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95, y: 4 }}
      transition={{ type: 'spring', visualDuration: 0.16, bounce: 0.15 }}
      onKeyDown={(e) => { if (e.key === 'Escape') onClose() }}
    >
      <div className="cm-picker__search">
        <Search size={13} aria-hidden="true" />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search reactions…" aria-label="Search reactions" />
      </div>
      <div className="cm-reactpop__grid">
        {shown.map((e) => (
          <button key={e} type="button" onClick={() => { onPick(e); onClose() }}>{e}</button>
        ))}
        {!shown.length && <p className="cm-picker__empty">No match</p>}
      </div>
    </motion.div>
  )
}

function MediaPicker({ onEmoji, onSendMedia, busy }) {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState('emoji')
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('smileys')
  const [recent, setRecent] = useState(() => getRecentEmoji())
  const [gifState, setGifState] = useState({ configured: false, provider: '', gifs: [], loading: false })
  const [gifLink, setGifLink] = useState('')
  const [gifErr, setGifErr] = useState('')
  const box = useRef(null)

  useEffect(() => {
    if (!open) return
    const outside = (e) => { if (!box.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  useEffect(() => {
    if (!open || tab !== 'gif') return
    let dead = false
    const timer = setTimeout(() => {
      setGifState((s) => ({ ...s, loading: true }))
      api(`/media/gifs?q=${encodeURIComponent(q.trim())}`).then(
        (res) => { if (!dead) setGifState({ configured: Boolean(res.configured), provider: res.provider || '', gifs: res.gifs || [], loading: false }) },
        () => { if (!dead) setGifState({ configured: false, provider: '', gifs: [], loading: false }) },
      )
    }, q.trim() ? 220 : 0)
    return () => { dead = true; clearTimeout(timer) }
  }, [open, tab, q])

  const term = q.trim().toLowerCase()
  const activeCat = EMOJI_CATEGORIES.find((c) => c.id === cat) || EMOJI_CATEGORIES[0]
  const allEmoji = [...new Set(EMOJI_CATEGORIES.flatMap((c) => c.items))]
  const shownEmoji = term
    ? allEmoji.filter((e) => (EMOJI_KEYWORDS[e] || '').includes(term) || e.includes(term))
    : activeCat.items
  const shownStickers = term
    ? STICKERS.filter((s) => `${s.title} ${s.tag} ${s.sub}`.toLowerCase().includes(term))
    : STICKERS
  const shownFx = term
    ? FX_GIFS.filter((g) => `${g.title} ${g.caption} ${g.tags}`.toLowerCase().includes(term))
    : FX_GIFS

  const pickEmoji = (emoji) => {
    setRecent(pushRecentEmoji(emoji))
    onEmoji(emoji)
  }

  const sendSticker = async (s) => {
    setOpen(false)
    await onSendMedia({ kind: 'sticker', id: s.id, title: s.title })
  }

  const sendGif = async (g) => {
    setOpen(false)
    await onSendMedia(g.url ? { kind: 'gif', id: g.id, title: g.title, url: g.url } : { kind: 'gif', id: g.id, title: g.title })
  }

  const sendPastedGif = async (e) => {
    e.preventDefault()
    const clean = gifLink.trim()
    if (!isAllowedGifUrl(clean)) {
      setGifErr('Paste an HTTPS link from Giphy or Tenor.')
      return
    }
    setGifErr('')
    setGifLink('')
    setOpen(false)
    await onSendMedia({ kind: 'gif', url: clean, title: 'GIF' })
  }

  const tabs = [['emoji', 'Emoji', Smile], ['sticker', 'Stickers', Sticker], ['gif', 'GIFs', Film]]
  return (
    <span ref={box} className="cm-menu cm-pickerwrap" onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false) }}>
      <button type="button" className="cm-act" aria-label="Emoji, stickers, and GIFs" title="Emoji, stickers & GIFs" aria-expanded={open} disabled={busy} onClick={() => setOpen((v) => !v)}>
        <SmilePlus size={19} aria-hidden="true" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            className="cm-picker"
            role="dialog"
            aria-label="Emoji, stickers, and GIFs"
            initial={{ opacity: 0, scale: 0.95, y: 8, filter: 'blur(4px)' }}
            animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, scale: 0.96, y: 6, filter: 'blur(4px)' }}
            transition={{ type: 'spring', visualDuration: 0.18, bounce: 0.15 }}
          >
            <div className="cm-picker__tabs" role="tablist">
              {tabs.map(([id, label, Icon]) => (
                <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => { setTab(id); setQ(''); setGifErr('') }}>
                  <Icon size={14} aria-hidden="true" />
                  <span>{label}</span>
                  {tab === id && <motion.span layoutId="cm-picker-tab" className="cm-picker__line" transition={{ type: 'spring', visualDuration: 0.18, bounce: 0.12 }} />}
                </button>
              ))}
            </div>

            <div className="cm-picker__search">
              <Search size={14} aria-hidden="true" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={tab === 'emoji' ? 'Search emoji…' : tab === 'sticker' ? 'Search stickers…' : gifState.configured ? `Search ${gifState.provider} GIFs…` : 'Search reactions…'}
                aria-label="Search picker"
              />
              {q && <button type="button" className="cm-picker__clr" onClick={() => setQ('')} aria-label="Clear"><X size={12} /></button>}
            </div>

            {tab === 'emoji' && (
              <>
                {!term && recent.length > 0 && (
                  <div className="cm-picker__recent">
                    <small>Recent</small>
                    <div className="cm-picker__grid">{recent.map((e) => <button key={e} type="button" onClick={() => pickEmoji(e)}>{e}</button>)}</div>
                  </div>
                )}
                <div className="cm-picker__body">
                  <div className="cm-picker__grid">
                    {shownEmoji.map((e) => <button key={e} type="button" title={EMOJI_KEYWORDS[e] || e} onClick={() => pickEmoji(e)}>{e}</button>)}
                  </div>
                  {!shownEmoji.length && <p className="cm-picker__empty">No emoji matches &ldquo;{q}&rdquo;</p>}
                </div>
                {!term && (
                  <div className="cm-picker__cats" role="tablist" aria-label="Categories">
                    {EMOJI_CATEGORIES.map((c) => (
                      <button key={c.id} type="button" role="tab" aria-selected={cat === c.id} title={c.label} onClick={() => setCat(c.id)}>{c.icon}</button>
                    ))}
                  </div>
                )}
              </>
            )}

            {tab === 'sticker' && (
              <div className="cm-picker__body">
                <div className="cm-picker__stickers">
                  {shownStickers.map((s) => (
                    <motion.button key={s.id} type="button" whileTap={{ scale: 0.94 }} className="cm-picker__stkbtn" onClick={() => sendSticker(s)}>
                      <span className={`cm-sticker cm-sticker--${s.tone} is-mini`}>
                        <span className="cm-sticker__emoji" aria-hidden="true">{s.emoji}</span>
                        <span className="cm-sticker__text"><b>{s.tag}</b><small>{s.sub}</small></span>
                      </span>
                    </motion.button>
                  ))}
                </div>
                {!shownStickers.length && <p className="cm-picker__empty">No sticker matches &ldquo;{q}&rdquo;</p>}
              </div>
            )}

            {tab === 'gif' && (
              <div className="cm-picker__body">
                {gifState.configured && gifState.gifs.length > 0 && (
                  <div className="cm-picker__gifs">
                    {gifState.gifs.map((g) => (
                      <button key={g.id} type="button" className="cm-picker__gifbtn" title={g.title} onClick={() => sendGif(g)}>
                        <img src={g.preview || g.url} alt={g.title || 'GIF'} loading="lazy" />
                      </button>
                    ))}
                  </div>
                )}
                {gifState.loading && <p className="cm-picker__empty">Loading GIFs…</p>}
                {(!gifState.configured || !gifState.gifs.length) && !gifState.loading && (
                  <div className="cm-picker__fx">
                    {shownFx.map((g) => (
                      <motion.button key={g.id} type="button" whileTap={{ scale: 0.95 }} className="cm-picker__stkbtn" onClick={() => sendGif(g)}>
                        <span className={`cm-fxgif cm-fxgif--${g.tone} is-${g.anim} is-mini`}>
                          <span className="cm-fxgif__bg" aria-hidden="true" />
                          <span className="cm-fxgif__emoji" aria-hidden="true">{g.emoji}</span>
                          <b className="cm-fxgif__caption">{g.caption}</b>
                        </span>
                      </motion.button>
                    ))}
                    {!shownFx.length && <p className="cm-picker__empty">No reaction matches &ldquo;{q}&rdquo;</p>}
                  </div>
                )}
                <form className="cm-picker__url" onSubmit={sendPastedGif}>
                  <input
                    value={gifLink}
                    onChange={(e) => { setGifLink(e.target.value); setGifErr('') }}
                    placeholder="Paste Giphy / Tenor GIF URL…"
                    aria-label="Paste GIF URL"
                  />
                  <button type="submit" disabled={!gifLink.trim()}>Send</button>
                </form>
                {gifErr && <p className="cm-picker__err">{gifErr}</p>}
                {!gifState.configured && (
                  <p className="cm-picker__hint">Instant reaction cards ready. Add <code>GIPHY_API_KEY</code> or <code>TENOR_API_KEY</code> for live search.</p>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </span>
  )
}
export function ChatText({ text, onJump }) {
  const quote = text.match(quoteLine)
  if (!quote) return withLinks(text)
  const label = quote[1]
  return (
    <>
      {onJump ? (
        <button type="button" className="cm-quote cm-quote--btn" onClick={() => onJump(label)}>
          {label}
        </button>
      ) : (
        <span className="cm-quote">{label}</span>
      )}
      {withLinks(text.slice(quote[0].length))}
    </>
  )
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

// The community shell may own these text drafts; otherwise keep them in memory for this mount.
export const ChatDrafts = createContext(null)

export function MessageForm({ thread, reply = '', clearReply = () => {}, closeSearch = () => {}, label, placeholder, photos, onSend, onTyping, onError }) {
  const provided = useContext(ChatDrafts)
  const local = useRef(null)
  if (!local.current) local.current = new Map()
  const drafts = provided || local.current
  const draftKey = thread || label
  const [text, setText] = useState(() => drafts.get(draftKey) || '')
  const lastTyping = useRef(0)
  const updateText = value => {
    if (value) drafts.set(draftKey, value)
    else drafts.delete(draftKey)
    setText(value)
    if (onTyping) {
      if (!value.trim()) {
        lastTyping.current = 0
        onTyping(true)
      } else if (Date.now() - lastTyping.current > 2400) {
        lastTyping.current = Date.now()
        onTyping(false)
      }
    }
  }
  useEffect(() => () => { if (onTyping && lastTyping.current) onTyping(true) }, [onTyping])
  const [photo, setPhoto] = useState('')
  const [busy, setBusy] = useState(false)
  const input = useRef(null)
  const mention = useMentionTrigger(text, updateText, input)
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
  const sendMedia = async (media) => {
    if (busy) return
    setBusy(true)
    const body = { text: reply, media }
    if (await onSend(body)) {
      lastTyping.current = 0
      clearReply()
      closeSearch()
    }
    setBusy(false)
  }
  const send = async (e) => {
    e.preventDefault()
    if (busy || empty) return
    setBusy(true)
    const body = { text: reply + text }
    if (photo) body.photo = photo
    if (await onSend(body)) {
      lastTyping.current = 0
      clearReply()
      closeSearch()
      if (drafts.get(draftKey) === text) drafts.delete(draftKey)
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
      <div className="cm-mentionanchor cm-mentionanchor--grow">
        <textarea
          ref={input} readOnly={busy} value={text} rows={1} maxLength={LIMIT - reply.length} aria-label={label} placeholder={placeholder} onPaste={paste}
          onChange={e => { updateText(e.target.value); mention.inspect(e.target.value, e.target.selectionStart) }}
          onClick={e => mention.inspect(e.target.value, e.target.selectionStart)}
          onKeyDown={(e) => {
            if (mention.onKeyDown(e)) return
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia('(hover: hover)').matches) send(e)
          }}
        />
        <MentionPopover mention={mention} above />
      </div>
      <MediaPicker onEmoji={insert} onSendMedia={sendMedia} busy={busy} />
      <motion.button whileTap={{ scale: 0.94 }} type="submit" className="btn btn--accent btn--sm" disabled={busy || empty} aria-label="Send"><SendHorizontal size={18} aria-hidden="true" /></motion.button>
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
