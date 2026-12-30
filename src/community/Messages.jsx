/* eslint-disable react/prop-types */
import { useCallback, useRef, useState } from 'react'
import { ArrowLeft, Ellipsis, Phone, PhoneMissed, MessageCircle, Video, Reply } from 'lucide-react'
import { refreshSession, useSession } from '../hooks/useSession'
import { api } from '../lib/api'
import EmptyState from './EmptyState'
import Avatar from './Avatar'
import { useCalls } from './callContext'
import { day, Menu, MessageForm, Photo, time, usePolling, useThread, useWallpaper, useChatTools, ChatText } from './ChatParts'
import Link from './Link'
import { Head } from './Pages'
import { ago } from './PostCard'

export function Inbox() {
  const [chats, setChats] = useState(null)
  const [error, setError] = useState('')
  const load = useCallback(() => api('/me/messages').then((res) => { setChats(res.chats); setError('') }, (err) => setError(err.message)), [])
  usePolling(load, 15)
  return (
    <>
      <Head title="Messages"><Link to="/builders" className="cm-textbtn cm-head__end">Find builders</Link></Head>
      {error && <p className="cm-error" role="alert">{error}</p>}
      {chats?.length === 0 && <EmptyState icon={MessageCircle} title="Start a conversation" to="/builders" action="Find builders">Open a builder’s profile to send them a message.</EmptyState>}
      {chats?.map((c) => (
        <Link key={c.person.handle} to={`/messages/${c.person.handle}`} className={`cm-chatrow ${c.unread ? 'is-new' : ''}`}>
          <Avatar user={c.person} size={46} />
          <span className="cm-chatrow__info"><span><b>{c.person.name}</b> <span className="cm-meta">{ago(c.at)}</span>{c.request && <span className="cm-status">New person</span>}</span><span className="cm-chatrow__text">{c.mine && 'You: '}{c.text}</span></span>
          {c.unread > 0 && <b className="cm-badge" aria-label={`${c.unread} new`}>{c.unread}</b>}
        </Link>
      ))}
    </>
  )
}

export function Conversation({ handle }) {
  const { user } = useSession()
  const [notice, setNotice] = useState('')
  const [wall, wallPicker] = useWallpaper()
  const { start, busy: onCall } = useCalls()
  const seen = useRef('')
  const { data, error, setError, box, onScroll, toEnd, load, older, send } = useThread(`/me/messages/${handle}`, 6, (res) => {
    const last = res.messages.findLast((m) => !m.mine)?.id || ''
    if (last === seen.current) return
    seen.current = last
    refreshSession() // the number of new messages
  })
  const tools = useChatTools(data?.messages)
  const messages = tools.visible
  const name = data?.person.name

  const block = async () => {
    if (!data.blocked && !window.confirm(`Block ${name}? They can no longer write to you, call you or follow you.`)) return
    try {
      await api(`/members/${handle}/block`, { method: data.blocked ? 'DELETE' : 'POST' })
      await load()
    } catch (err) {
      setError(err.message)
    }
  }
  const report = async () => {
    const reason = window.prompt(`Report ${name}? The Stackfolk team gets the last 20 messages and photos of this conversation. What is wrong?`)
    if (reason === null) return
    try {
      await api(`/me/messages/${handle}/report`, { method: 'POST', body: { reason } })
      setNotice('Thank you. The team will look at it.')
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="cm-chat">
      <div className="cm-head">
        <Link to="/messages" className="cm-act" aria-label="Back to messages"><ArrowLeft size={19} aria-hidden="true" /></Link>
        {data ? <h1 className="cm-chat__who"><Link to={`/u/${handle}`} className="cm-person"><Avatar user={data.person} size={36} /><span>{name}</span></Link></h1> : <h1>@{handle}</h1>}
        {data && (
          <span className="cm-head__end cm-chat__acts">
            {data.calls && <button type="button" className="cm-act" disabled={onCall} onClick={() => start(data.person, false)} aria-label={`Call ${name}`} title="Voice call"><Phone size={19} aria-hidden="true" /></button>}
            {data.calls && <button type="button" className="cm-act" disabled={onCall} onClick={() => start(data.person, true)} aria-label={`Video call with ${name}`} title="Video call"><Video size={21} aria-hidden="true" /></button>}
            {tools.toggle}{wallPicker}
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
        <div className="cm-chat__box" ref={box} data-lenis-prevent tabIndex={0} role="log" aria-label="Messages" onScroll={onScroll}>
          {data?.more && <button type="button" className="cm-chat__chip" onClick={older}>Show older messages</button>}
          {!tools.bar && messages?.length === 0 && !data.closed && <div className="cm-chat__hello"><Avatar user={data.person} size={72} /><h2>Say hello to {name}</h2><p>{data.photos ? 'They follow you, so write as much as you like.' : 'You can send one message now. When they answer or follow you, you can send more, with photos.'}</p></div>}
          {messages?.map((m, i) => {
            const at = new Date(m.at)
            const before = messages[i - 1]
            const newDay = !before || day.format(new Date(before.at)) !== day.format(at)
            const joined = !newDay && !before.call && before.mine === m.mine && at - new Date(before.at) < 300_000
            const CallIcon = m.call === 'missed' ? PhoneMissed : Phone
            return (
              <div key={m.id} className={`cm-msg ${m.mine ? 'is-mine' : ''} ${joined ? 'is-joined' : ''} ${m.call ? 'is-call' : ''}`}>
                {newDay && <p className="cm-chat__chip">{day.format(at)}</p>}
                {m.call
                  ? <p className="cm-chat__chip"><CallIcon size={14} aria-hidden="true" />{m.mine ? 'You called. ' : `${name} called. `}{m.text}, {time.format(at)}</p>
                  : (
                    <div className={`cm-msg__bubble ${m.photo ? 'has-photo' : ''}`}>
                      <span className="sr-only">{m.mine ? 'You: ' : `${name}: `}</span>
                      {m.photo && <Photo id={m.photo} from={m.mine ? 'you' : name} onLoad={toEnd} />}
                      {m.text && <p className="cm-msg__text"><ChatText text={m.text} /></p>}
                      {!data.closed && <button type="button" className="cm-msg-reply" aria-label="Reply" onClick={() => tools.replyTo(m, m.mine ? user.handle : handle)}><Reply size={15} /></button>}
                      <time dateTime={m.at}>{time.format(at)}</time>
                    </div>
                  )}
              </div>
            )
          })}
        </div>
        {error && <p className="cm-error" role="alert">{error}</p>}
        {data && (data.closed ? <p className="cm-chat__closed">{data.closed}</p> : <MessageForm thread={'dm/' + handle} {...tools.form} label={`Message to ${name}`} placeholder="Write a message" photos={data.photos} onSend={send} onError={setError} />)}
      </div>
    </div>
  )
}
