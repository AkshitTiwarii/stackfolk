/* eslint-disable react/prop-types */
import { useCallback, useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { ArrowLeft, Bell, BellOff, Ellipsis, Phone, PhoneMissed, Reply, Video } from 'lucide-react'
import { toast } from 'sonner'
import { refreshSession } from '../hooks/useSession'
import { api } from '../lib/api'
import Avatar from './Avatar'
import { useCalls } from './callContext'
import { ChatMedia, ChatText, day, Menu, MessageForm, Photo, stripQuote, time, TypingBar, useChatTools, usePolling, useThread, useWallpaper } from './ChatParts'
import { confirmDialog, promptDialog } from './Dialog'
import Link from './Link'
import { Head } from './Pages'
import { ago } from './PostCard'
import Tick from './Tick'

const ALERTS_KEY = 'stackfolk-dm-alerts'

function useAlertToggle() {
  const supported = typeof window !== 'undefined' && 'Notification' in window
  const [on, setOn] = useState(() => {
    try {
      return supported && Notification.permission === 'granted' && localStorage.getItem(ALERTS_KEY) !== '0'
    } catch {
      return false
    }
  })

  const toggle = async () => {
    if (!supported) {
      toast.info('This browser does not support desktop alerts.')
      return
    }
    if (on) {
      setOn(false)
      try { localStorage.setItem(ALERTS_KEY, '0') } catch { /* ignore */ }
      toast.success('Message alerts paused')
      return
    }
    let perm = Notification.permission
    if (perm === 'default') perm = await Notification.requestPermission().catch(() => 'denied')
    if (perm !== 'granted') {
      toast.error('Notifications are blocked in your browser settings.')
      return
    }
    setOn(true)
    try { localStorage.setItem(ALERTS_KEY, '1') } catch { /* ignore */ }
    toast.success('Message alerts enabled')
  }

  return [supported, on, toggle]
}

export function Inbox() {
  const [chats, setChats] = useState(null)
  const [error, setError] = useState('')
  const [supported, alertsOn, toggleAlerts] = useAlertToggle()
  const load = useCallback(() => api('/me/messages').then((res) => { setChats(res.chats); setError('') }, (err) => setError(err.message)), [])
  usePolling(load, 10)
  return (
    <>
      <Head title="Messages">
        <span className="cm-head__end cm-inbox__acts">
          {supported && (
            <button
              type="button"
              className={`cm-act ${alertsOn ? 'is-alerts-on' : ''}`}
              onClick={toggleAlerts}
              aria-pressed={alertsOn}
              aria-label={alertsOn ? 'Mute message alerts' : 'Enable message alerts'}
              title={alertsOn ? 'Desktop alerts on' : 'Enable desktop alerts'}
            >
              {alertsOn ? <Bell size={18} aria-hidden="true" /> : <BellOff size={18} aria-hidden="true" />}
            </button>
          )}
          <Link to="/builders" className="cm-textbtn">Find builders</Link>
        </span>
      </Head>
      {error && <p className="cm-error" role="alert">{error}</p>}
      {chats?.length === 0 && <p className="cm-empty">No messages yet. <Link to="/builders" className="cm-textbtn">Find builders near you</Link> and say hello.</p>}
      {chats?.map((c) => (
        <Link key={c.person.handle} to={`/messages/${c.person.handle}`} className={`cm-chatrow ${c.unread ? 'is-new' : ''}`}>
          <Avatar user={c.person} size={46} />
          <span className="cm-chatrow__info">
            <span><b>{c.person.name}<Tick user={c.person} size={15} /></b> <span className="cm-meta">{ago(c.at)}</span>{c.request && <span className="cm-status">New person</span>}</span>
            <span className="cm-chatrow__text">{c.mine && 'You: '}{stripQuote(c.text)}</span>
          </span>
          {c.unread > 0 && <b className="cm-badge" aria-label={`${c.unread} new`}>{c.unread}</b>}
        </Link>
      ))}
    </>
  )
}

export function Conversation({ handle }) {
  const [notice, setNotice] = useState('')
  const [flashId, setFlashId] = useState('')
  const [swipe, setSwipe] = useState({ id: '', x: 0 })
  const [typers, setTypers] = useState([])
  const [wall, wallPicker] = useWallpaper()
  const { start, busy: onCall } = useCalls()
  const seen = useRef('')
  const touchStart = useRef(null)
  const { data, error, setError, box, onScroll, toEnd, load, older, send } = useThread(`/me/messages/${handle}`, 4, (res) => {
    const last = res.messages.findLast((m) => !m.mine)?.id || ''
    if (last === seen.current) return
    seen.current = last
    refreshSession() // the number of new messages
  })
  const sendTyping = useCallback((stop) => {
    api(`/me/messages/${handle}/typing`, { method: 'POST', body: stop ? { stop: true } : {} }).catch(() => {})
  }, [handle])
  const canType = Boolean(data && !data.closed)
  useEffect(() => {
    if (!canType) return setTypers([])
    let dead = false
    const check = () => {
      if (document.hidden) return
      api(`/me/messages/${handle}/typing`).then((res) => { if (!dead) setTypers(res.typing || []) }, () => {})
    }
    check()
    const timer = setInterval(check, 2500)
    return () => { dead = true; clearInterval(timer) }
  }, [handle, canType])
  const tools = useChatTools(data?.messages)
  const messages = tools.visible
  const name = data?.person.name

  const jumpToQuote = (quoteLabel) => {
    const snippet = quoteLabel.replace(/^@\w+:\s*/, '').replace(/…$/, '').trim().toLowerCase()
    if (!snippet || !data?.messages?.length) return
    const target = [...data.messages].reverse().find((msg) => (msg.text || '').toLowerCase().includes(snippet))
    if (!target) return
    const el = document.getElementById(`dm-${target.id}`)
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setFlashId(target.id)
    setTimeout(() => setFlashId((cur) => (cur === target.id ? '' : cur)), 1400)
  }

  const startTouch = (e, id) => {
    if (!data || data.closed) return
    const t = e.touches[0]
    touchStart.current = { id, x: t.clientX, y: t.clientY }
  }
  const moveTouch = (e) => {
    const st = touchStart.current
    if (!st) return
    const t = e.touches[0]
    const dx = t.clientX - st.x
    const dy = Math.abs(t.clientY - st.y)
    if (dy > 24 || dx < 0) {
      setSwipe({ id: '', x: 0 })
      return
    }
    setSwipe({ id: st.id, x: Math.min(64, dx) })
  }
  const endTouch = (m, authorHandle) => {
    if (swipe.id === m.id && swipe.x >= 48) {
      tools.replyTo(m, authorHandle)
      if (navigator.vibrate) navigator.vibrate(12)
    }
    touchStart.current = null
    setSwipe({ id: '', x: 0 })
  }

  const block = async () => {
    if (!data.blocked) {
      const ok = await confirmDialog({
        title: `Block ${name}?`,
        message: 'They can no longer write to you, call you, or follow you.',
        confirmLabel: 'Block',
        danger: true,
      })
      if (!ok) return
    }
    try {
      await api(`/members/${handle}/block`, { method: data.blocked ? 'DELETE' : 'POST' })
      toast.success(data.blocked ? `Unblocked ${name}` : `Blocked ${name}`)
      await load()
    } catch (err) {
      setError(err.message)
    }
  }
  const report = async () => {
    const reason = await promptDialog({
      title: `Report ${name}?`,
      message: 'The Stackfolk team receives the last 20 messages and photos of this conversation.',
      placeholder: 'What is wrong?',
      confirmLabel: 'Send report',
    })
    if (reason === null) return
    try {
      await api(`/me/messages/${handle}/report`, { method: 'POST', body: { reason } })
      toast.success('Report sent to the team')
      setNotice('')
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="cm-chat">
      <div className="cm-head">
        <Link to="/messages" className="cm-act" aria-label="Back to messages"><ArrowLeft size={19} aria-hidden="true" /></Link>
        {data ? <h1 className="cm-chat__who"><Link to={`/u/${handle}`} className="cm-person"><Avatar user={data.person} size={34} /><span>{name}</span></Link></h1> : <h1>@{handle}</h1>}
        {data && (
          <span className="cm-head__end cm-chat__acts">
            {tools.toggle}
            {data.calls && <button type="button" className="cm-act" disabled={onCall} onClick={() => start(data.person, false)} aria-label={`Call ${name}`} title="Voice call"><Phone size={18} aria-hidden="true" /></button>}
            {data.calls && <button type="button" className="cm-act" disabled={onCall} onClick={() => start(data.person, true)} aria-label={`Video call with ${name}`} title="Video call"><Video size={19} aria-hidden="true" /></button>}
            {wallPicker}
            <Menu label="More" icon={Ellipsis}>
              {data.messages.some((m) => !m.mine && !m.call) && <button type="button" onClick={report}>Report</button>}
              <button type="button" onClick={block}>{data.blocked ? 'Unblock' : 'Block'}</button>
            </Menu>
          </span>
        )}
      </div>
      {tools.bar}
      {notice && <p className="cm-note" role="status">{notice}</p>}
      <div className="cm-wall" data-wall={wall}>
        <div className="cm-chat__box" ref={box} tabIndex={0} role="log" aria-label="Messages" onScroll={onScroll}>
          {data?.more && <button type="button" className="cm-chat__chip" onClick={older}>Show older messages</button>}
          {messages?.length === 0 && !data.closed && !tools.bar && <div className="cm-chat__hello"><Avatar user={data.person} size={72} /><h2>Say hello to {name}</h2><p>{data.photos ? 'They follow you, so write as much as you like.' : 'You can send one message now. When they answer or follow you, you can send more, with photos.'}</p></div>}
          {messages?.map((m, i) => {
            const at = new Date(m.at)
            const before = messages[i - 1]
            const newDay = !before || day.format(new Date(before.at)) !== day.format(at)
            const joined = !newDay && !before.call && before.mine === m.mine && at - new Date(before.at) < 300_000
            const CallIcon = m.call === 'missed' ? PhoneMissed : Phone
            const authorHandle = m.mine ? 'you' : handle
            const offset = swipe.id === m.id ? swipe.x : 0
            return (
              <motion.div
                id={`dm-${m.id}`}
                key={m.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: 'spring', visualDuration: 0.18, bounce: 0.1 }}
                className={`cm-msg ${m.mine ? 'is-mine' : ''} ${joined ? 'is-joined' : ''} ${m.call ? 'is-call' : ''} ${flashId === m.id ? 'is-flash' : ''}`}
              >
                {newDay && <p className="cm-chat__chip">{day.format(at)}</p>}
                {m.call
                  ? <p className="cm-chat__chip"><CallIcon size={14} aria-hidden="true" />{m.mine ? 'You called. ' : `${name} called. `}{m.text}, {time.format(at)}</p>
                  : (
                    <div
                      className={`cm-msg__bubble ${m.photo ? 'has-photo' : ''} ${m.media ? 'has-media' : ''}`}
                      style={offset ? { transform: `translateX(${offset}px)` } : undefined}
                      onDoubleClick={() => !data.closed && tools.replyTo(m, authorHandle)}
                      onTouchStart={(e) => startTouch(e, m.id)}
                      onTouchMove={moveTouch}
                      onTouchEnd={() => endTouch(m, authorHandle)}
                    >
                      <span className="sr-only">{m.mine ? 'You: ' : `${name}: `}</span>
                      {m.photo && <Photo id={m.photo} from={m.mine ? 'you' : name} onLoad={toEnd} />}
                      {m.media && <ChatMedia media={m.media} />}
                      {m.text && <p className="cm-msg__text"><ChatText text={m.text} onJump={jumpToQuote} /></p>}
                      <time dateTime={m.at}>{time.format(at)}</time>
                      {!data.closed && (
                        <button
                          type="button"
                          className="cm-msg-reply"
                          aria-label="Reply to message"
                          title="Reply (or double-click / swipe right)"
                          onClick={() => tools.replyTo(m, authorHandle)}
                        >
                          <Reply size={14} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  )}
              </motion.div>
            )
          })}
        </div>
        <TypingBar users={typers} />
        {error && <p className="cm-error" role="alert">{error}</p>}
        {data && (data.closed ? <p className="cm-chat__closed">{data.closed}</p> : (
          <MessageForm
            thread={`dm/${handle}`}
            {...tools.form}
            label={`Message to ${name}`}
            placeholder="Write a message"
            photos={data.photos}
            onSend={send}
            onTyping={sendTyping}
            onError={setError}
          />
        ))}
      </div>
    </div>
  )
}
