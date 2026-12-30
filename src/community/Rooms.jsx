/* eslint-disable react/prop-types */
import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { ChevronDown, Flag, Hash, MessageSquare, SmilePlus, Volume2, House, Info, Lock, Megaphone, MessageCircle, Moon, Plus, Settings, Sun, Trash2, Users, X, Reply } from 'lucide-react'
import { useSession } from '../hooks/useSession'
import { api } from '../lib/api'
import QuickSearch from '../components/QuickSearch'
import VoiceChannel from './VoiceChannel'
import Avatar from './Avatar'
import { ChatMedia, day, MessageForm, Photo, ReactionPicker, time, TypingBar, usePolling, useThread, useWallpaper, useChatTools, ChatText } from './ChatParts'
import { QUICK_REACTIONS } from './chatMedia'
import { confirmDialog, promptDialog } from './Dialog'
import Link, { Navigate } from './Link'
import Select from './Select'
import Tick from './Tick'
import { toast } from 'sonner'

// A community as a place to talk: communities on the left, then channels, the conversation and who is here

function Line({ m, onThread, onReact, onReply, joined, owner, onDelete, onReport, onLoad }) {
  const [picking, setPicking] = useState(false)
  const [moreReact, setMoreReact] = useState(false)
  const at = new Date(m.at)
  const toggleReact = (icon) => {
    onReact(icon, !m.reactions?.some(r => r.emoji === icon && r.mine))
    setPicking(false)
    setMoreReact(false)
  }
  return (
    <motion.article
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', visualDuration: 0.19, bounce: 0.1 }}
      className={`cm-line ${joined ? 'is-joined' : ''}`}
    >
      {joined ? <time dateTime={m.at}>{time.format(at)}</time> : <Link to={`/u/${m.author.handle}`} tabIndex={-1} aria-hidden="true"><Avatar user={m.author} size={40} /></Link>}
      <div className="cm-line__body">
        {!joined && <p className="cm-line__who"><Link to={`/u/${m.author.handle}`}>{m.author.name}</Link><Tick user={m.author} size={15} />{owner === m.author.handle && <span className="cm-status">Host</span>}<time className="cm-meta" dateTime={m.at}>{time.format(at)}</time></p>}
        {m.text && <p className="cm-line__text"><ChatText text={m.text} /></p>}
        {m.media && <ChatMedia media={m.media} />}
        {m.photo && <Photo id={m.photo} from={m.author.name} onLoad={onLoad} />}
        <AnimatePresence>
          {picking && (
            <motion.div
              className="cm-emojis"
              role="group"
              aria-label="Choose a reaction"
              initial={{ opacity: 0, scale: 0.94, y: 4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 4 }}
              transition={{ type: 'spring', visualDuration: 0.15, bounce: 0.15 }}
            >
              {QUICK_REACTIONS.map(icon => <button key={icon} type="button" onClick={() => toggleReact(icon)}>{icon}</button>)}
              <button type="button" className="cm-emojis__more" aria-label="More reactions" title="More reactions" onClick={() => setMoreReact(v => !v)}><Plus size={14} /></button>
            </motion.div>
          )}
          {moreReact && <ReactionPicker onPick={toggleReact} onClose={() => { setMoreReact(false); setPicking(false) }} />}
        </AnimatePresence>
        <div className="cm-reactions">
          <AnimatePresence>
            {m.reactions?.map(r => (
              <motion.button
                key={r.emoji}
                layout
                whileTap={{ scale: 0.9 }}
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.85 }}
                transition={{ type: 'spring', visualDuration: 0.16, bounce: 0.25 }}
                aria-pressed={r.mine}
                disabled={!onReact}
                onClick={() => onReact(r.emoji, !r.mine)}
              >{r.emoji} {r.count}</motion.button>
            ))}
          </AnimatePresence>
          {m.replies > 0 && <button type="button" onClick={onThread}><MessageSquare size={13} /> {m.replies} {m.replies === 1 ? 'reply' : 'replies'}</button>}
        </div>
      </div>
      <span className="cm-line__acts">
        {onReact && <button type="button" aria-label="Add reaction" title="Add reaction" aria-expanded={picking} onClick={() => { setPicking(!picking); setMoreReact(false) }}><SmilePlus size={16} /></button>}
        {onThread && <button type="button" onClick={onThread} aria-label="Open thread" title="Open thread"><MessageSquare size={16} /></button>}
        {onReply && <button type="button" onClick={onReply} aria-label="Reply" title="Reply"><Reply size={16} /></button>}
        {!m.mine && <button type="button" onClick={onReport} aria-label={`Report this message from ${m.author.name}`} title="Report"><Flag size={16} aria-hidden="true" /></button>}
        {m.canDelete && <button type="button" onClick={onDelete} aria-label="Delete this message" title="Delete"><Trash2 size={16} aria-hidden="true" /></button>}
      </span>
    </motion.article>
  )
}

function Room({ slug, room, owner, onRead, revision, typingTick, root, onClose, muted }) {
  const [selected, setSelected] = useState(null)
  const [typers, setTypers] = useState([])
  const thread = root?.id || ''
  const [notice, setNotice] = useState('')
  const [wall, wallPicker] = useWallpaper()
  const { data, error, setError, box, onScroll, toEnd, older, send, remove, load } = useThread(`/rooms/${slug}/messages?room=${room.name}&thread=${thread}`, 12, onRead, revision)
  const active = data?.messages.find(m => m.id === selected)
  const tools = useChatTools(data?.messages)
  const messages = tools.visible
  const sendTyping = useCallback((stop) => {
    api(`/rooms/${slug}/typing`, { method: 'POST', body: { room: room.name, thread, stop: Boolean(stop) } }).catch(() => {})
  }, [slug, room.name, thread])
  useEffect(() => {
    let dead = false
    const check = () => {
      if (document.hidden) return
      api(`/rooms/${slug}/typing?room=${encodeURIComponent(room.name)}&thread=${encodeURIComponent(thread)}`)
        .then(res => { if (!dead) setTypers(res.typing || []) }, () => {})
    }
    check()
    const timer = setInterval(check, 3500)
    return () => { dead = true; clearInterval(timer) }
  }, [slug, room.name, thread, typingTick])
  const run = async (work) => {
    try {
      await work()
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }
  const drop = async (m) => {
    const ok = await confirmDialog({
      title: 'Delete message?',
      message: m.replies ? 'This deletes the message and its entire thread for everyone.' : 'This deletes the message for everyone.',
      confirmLabel: 'Delete',
      danger: true,
    })
    if (!ok) return
    run(async () => {
      await api(`/room-messages/${m.id}`, { method: 'DELETE' })
      remove(m.id)
      toast.success('Message deleted')
    })
  }
  const report = async (m) => {
    const reason = await promptDialog({
      title: `Report message from ${m.author.name}?`,
      message: 'What is wrong with this message?',
      placeholder: 'Optional details…',
      confirmLabel: 'Send report',
    })
    if (reason === null) return
    run(async () => {
      await api(`/room-messages/${m.id}/report`, { method: 'POST', body: { reason } })
      toast.success('Report sent to the team')
      setNotice('')
    })
  }
  return (
    <div onKeyDown={e => { if (root && e.key === 'Escape') onClose() }} className={root ? 'cm-room cm-thread' : 'cm-room'}>
      {root ? <>
        <div className="cm-head"><MessageSquare size={18} /><h2>Thread in #{room.name}</h2><button className="cm-act cm-head__end" autoFocus onClick={onClose} aria-label="Close thread"><X size={19} /></button></div>
        <div className="cm-thread__root"><b>{root.author.name}</b><p>{root.text || 'Photo'}</p></div>
      </> : <div className="cm-head">{room.locked ? <Megaphone size={20} aria-hidden="true" /> : <Hash size={20} aria-hidden="true" />}<h1>{room.name}</h1><span className="cm-head__end">{tools.toggle}{wallPicker}</span></div>}
      {tools.bar}
      {notice && <p className="cm-note" role="status">{notice}</p>}
      <div className="cm-wall" data-wall={wall}>
        <div className="cm-chat__box cm-room__box" ref={box} data-lenis-prevent tabIndex={0} role="log" aria-label={`Messages in ${room.name}`} onScroll={onScroll}>
          {data?.more && <button type="button" className="cm-chat__chip" onClick={older}>Show older messages</button>}
          {root && data && !messages.length && <p className="cm-empty">No replies yet.</p>}
          {!root && data && !tools.bar && !data.more && <div className="cm-room__start"><span><Hash size={30} aria-hidden="true" /></span><h2>Welcome to #{room.name}</h2><p>{messages.length ? 'This is where it started.' : data.canWrite ? 'Nobody has written here yet. Go first.' : 'Nothing here yet.'}</p></div>}
          {messages?.map((m, i) => {
            const before = messages[i - 1]
            const newDay = !before || day.format(new Date(before.at)) !== day.format(new Date(m.at))
            const joined = !newDay && before.author.handle === m.author.handle && new Date(m.at) - new Date(before.at) < 300_000
            return [newDay && <p key={`${m.id}-day`} className="cm-room__day"><span>{day.format(new Date(m.at))}</span></p>, <Line key={m.id} m={m}
              onThread={root ? null : () => setSelected(m.id)}
              onReact={muted ? null : (emoji, active) => run(async () => {
                await api('/room-messages/' + m.id + '/reaction', { method: 'PUT', body: { emoji, active } })
                await load()
              })}
              onReply={data.canWrite ? () => tools.replyTo(m, m.author.handle) : null} joined={joined} owner={owner} onDelete={() => drop(m)} onReport={() => report(m)} onLoad={toEnd} />]
          })}
        </div>
        <TypingBar users={typers} />
        {error && <p className="cm-error" role="alert">{error}</p>}
        {data && (data.canWrite
          ? <MessageForm thread={'channel/' + slug + '/' + room.name + '/' + thread} {...tools.form} label={`Message in ${room.name}`} placeholder={root ? "Reply in thread" : `Message #${room.name}`} photos onSend={(body) => send({ ...body, thread, room: room.name })} onTyping={sendTyping} onError={setError} />
          : <p className="cm-chat__closed">{muted ? 'You have read-only access.' : room.locked ? 'Only the host can post here.' : 'Only the host and moderators can post here.'}</p>)}
      </div>
      <AnimatePresence>
        {active && (
          <motion.div
            key={active.id}
            className="cm-thread-wrap"
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ type: 'spring', visualDuration: 0.2, bounce: 0.08 }}
          >
            <Room root={active} muted={muted} room={room} owner={owner} slug={slug} revision={revision} typingTick={typingTick} onClose={() => setSelected(null)} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function ChannelForm({ slug, rooms, onDone }) {
  const [list, setList] = useState(rooms)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (i, patch) => setList(list.map((r, k) => (k === i ? { ...r, ...patch } : r)))
  const save = async (e) => {
    e.preventDefault()
    const lost = rooms.filter((r) => !list.some((l) => l.name.trim().toLowerCase() === r.name)).map((r) => `#${r.name}`)
    if (lost.length) {
      const ok = await confirmDialog({
        title: 'Remove channels?',
        message: `Everything written in ${lost.join(', ')} will be deleted.`,
        confirmLabel: 'Save & remove',
        danger: true,
      })
      if (!ok) return
    }
    setBusy(true)
    try {
      await api(`/rooms/${slug}`, { method: 'PUT', body: { rooms: list.map(({ name, category, locked, staff, voice }) => ({ name, category: category || '', locked, staff, voice })) } })
      onDone(true)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }
  return (
    <>
      <div className="cm-head"><h1>Channels</h1><button type="button" className="cm-act cm-head__end" onClick={() => onDone(false)} aria-label="Close"><X size={20} aria-hidden="true" /></button></div>
      <form className="cm-dash cm-form" onSubmit={save}>
        <p>Choose who can post or join voice. Everyone can read text channels. Moderators can also delete messages. Renaming or removing a channel deletes what was written in it.</p>
        <ul className="cm-chanlist">
          {list.map((r, i) => (
            <li key={i}>
              {r.voice ? <Volume2 size={19} /> : <Hash size={19} />}
              <input value={r.name} onChange={(e) => set(i, { name: e.target.value })} required minLength={2} maxLength={24} aria-label={`Name of channel ${i + 1}`} placeholder="channel-name" />
              <input value={r.category || ''} onChange={(e) => set(i, { category: e.target.value })} maxLength={24} className="cm-chanlist__cat" aria-label={`Category of ${r.name || 'channel'}`} placeholder={r.voice ? 'Voice' : r.locked ? 'Information' : 'Text'} />
              <Select
                compact
                aria-label={'Access for ' + r.name}
                value={r.locked ? 'host' : r.staff ? 'staff' : 'everyone'}
                options={[{ value: 'everyone', label: 'All members' }, { value: 'staff', label: 'Host + moderators' }, { value: 'host', label: 'Host only' }]}
                onChange={(e) => set(i, { locked: e.target.value === 'host', staff: e.target.value === 'staff' })}
              />
              {list.length > 1 && <button type="button" className="cm-act" onClick={() => setList(list.filter((_, k) => k !== i))} aria-label={`Remove ${r.name || 'channel'}`}><Trash2 size={18} aria-hidden="true" /></button>}
            </li>
          ))}
        </ul>
        {list.length < 12 && <div className="cm-add-channel">{[false, true].map(voice => <button key={String(voice)} type="button" className="btn btn--light btn--sm" onClick={() => setList([...list, { name: '', voice }])}><Plus size={17} /> Add {voice ? 'voice' : 'text'} channel</button>)}</div>}
        {error && <p className="cm-error" role="alert">{error}</p>}
        <button type="submit" className="btn btn--accent" disabled={busy}>{busy ? 'Saving' : 'Save channels'}</button>
      </form>
    </>
  )
}

export default function HubShell({ community: c, logo: Logo, room: roomName, onJoin, onChange, theme, onToggleTheme, children }) {
  const navigate = useContext(Navigate)
  const { user, messages, unread } = useSession()
  const [hall, setHall] = useState(null) // channels with news, and the people
  const [mine, setMine] = useState([])
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState('')
  const { slug } = c
  const inside = Boolean(user) && c.joined && (!c.status || c.status === 'approved')

  const [revision, setRevision] = useState(0)
  const [typingTick, setTypingTick] = useState(0)
  const [collapsed, setCollapsed] = useState({})
  const [savingRole, setSavingRole] = useState(false)
  const generation = useRef(0)
  const load = useCallback(() => {
    const ticket = ++generation.current
    if (!inside) return setHall(null)
    return api(`/rooms/${slug}`).then(res => {
      if (ticket !== generation.current) return
      setHall(res)
      setError('')
    }, err => {
      if (ticket !== generation.current) return
      if ([401,403,404].includes(err.status)) setHall(null)
      setError(err.message)
    })
  }, [inside, slug])
  usePolling(load, 20)
  useEffect(() => {
    if (!inside || !window.EventSource) return
    const stream = new EventSource('/api/rooms/' + slug + '/live')
    let timer
    stream.onmessage = () => {
      if (timer) return
      timer = setTimeout(() => {
        timer = null
        load()
        setRevision(n => n + 1)
      }, 100)
    }
    stream.addEventListener('typing', () => setTypingTick(n => n + 1))
    return () => {
      clearTimeout(timer)
      stream.close()
    }
  }, [inside, slug, load])

  const changeRole = async (handle, role) => {
    setSavingRole(true)
    try {
      await api('/rooms/' + slug + '/role', { method: 'PUT', body: { handle, role } })
      await load()
    } catch (err) {
      setError(err.message)
    } finally {
      setSavingRole(false)
    }
  }
  const me = user?.handle
  useEffect(() => {
    if (me) api('/me/communities').then((res) => setMine([...res.own.filter((x) => x.status === 'approved'), ...res.joined]), () => {})
  }, [me, c.joined])

  const rooms = hall?.rooms || c.rooms || []
  const room = rooms.find((r) => r.name === roomName)
  // On phones the channels are one row, which may be longer than the screen
  const channels = useRef(null)
  const members = useRef(null)
  const count = rooms.length
  useEffect(() => {
    const row = channels.current
    const here = row?.querySelector('[aria-current]')
    if (here && row.scrollWidth > row.clientWidth) row.scrollLeft = here.offsetLeft - (row.clientWidth - here.offsetWidth) / 2
  }, [roomName, count])
  const read = useCallback(() => setHall((h) => (h?.rooms.some((r) => r.name === roomName && r.news) ? { ...h, rooms: h.rooms.map((r) => (r.name === roomName ? { ...r, news: false } : r)) } : h)), [roomName])
  const rail = mine.some((x) => x.slug === slug) ? mine : [c, ...mine]
  const online = hall?.people.filter((p) => p.online) || []
  const offline = hall?.people.filter((p) => !p.online) || []
  const group = (title, list) => list.length > 0 && (
    <section><h2>{title}, {list.length}</h2><ul>{list.map((p) => (
      <li key={p.handle} className="cm-member-role"><Link to={`/u/${p.handle}`} className={`cm-crew__one ${p.online ? '' : 'is-off'}`}><span className="cm-dot"><Avatar user={p} size={32} /></span><span title={'@' + p.handle}>{p.name}</span>{p.owner && <span className="cm-status">Host</span>}</Link>
        {hall.mine && !p.owner
          ? <Select
            compact
            aria-label={'Role for ' + p.name}
            value={p.role}
            disabled={savingRole}
            options={[{ value: 'member', label: 'Member' }, { value: 'moderator', label: 'Moderator' }, { value: 'muted', label: 'Read only' }]}
            onChange={(e) => changeRole(p.handle, e.target.value)}
          />
          : !p.owner && p.role !== 'member' && <small>{p.role === 'moderator' ? 'Mod' : 'Read only'}</small>}
      </li>
    ))}</ul></section>
  )
  const close = () => setEditing(false)

  return (
    <div className="cm-hub" data-lenis-prevent>
      <nav className="cm-rail" aria-label="Your communities">
        <Link to="/feed" aria-label="Home" title="Home" className="cm-rail__btn"><House size={22} aria-hidden="true" />{unread > 0 && <b className="cm-badge" aria-label={`${unread} new notifications`}>{unread > 99 ? '99+' : unread}</b>}</Link>
        {user && <Link to="/messages" aria-label="Messages" title="Messages" className="cm-rail__btn"><MessageCircle size={22} aria-hidden="true" />{messages > 0 && <b className="cm-badge" aria-label={`${messages} new`}>{messages > 99 ? '99+' : messages}</b>}</Link>}
        <hr />
        {rail.map((x) => <Link key={x.slug} to={`/c/${x.slug}`} aria-label={x.name} title={x.name} aria-current={x.slug === slug ? 'true' : undefined} className="cm-rail__hub"><Logo of={x} size={48} /></Link>)}
        <Link to="/communities" aria-label="All communities" title="All communities" className="cm-rail__btn"><Plus size={22} aria-hidden="true" /></Link>
      </nav>

      <div className="cm-side">
        <p className="cm-side__name"><b>{c.name}</b>{c.mine && inside && <button type="button" className="cm-act" onClick={() => setEditing(true)} aria-label="Change channels" title="Change channels"><Settings size={18} aria-hidden="true" /></button>}</p>
        <QuickSearch shortcuts={[
          ...rooms.map(r => ({ title: (r.voice ? '' : '#') + r.name, note: c.name, path: '/c/' + slug + '/' + r.name, icon: r.voice ? Volume2 : Hash })),
          ...rail.map(x => ({ title: x.name, note: 'Community', path: '/c/' + x.slug, icon: House })),
        ]} />
        {hall && <button type="button" aria-label="Show members" className="cm-act crew-toggle" onClick={() => members.current.showModal()}><Users size={19} /></button>}
        <nav aria-label="Channels" ref={channels}>
          <Link to={`/c/${slug}`} onClick={close} aria-current={!roomName && !editing ? 'page' : undefined}><Info size={18} aria-hidden="true" /><span>About and events</span></Link>
          {(() => {
            const groups = []
            for (const r of rooms) {
              const cat = (r.category || '').trim() || (r.voice ? 'Voice' : r.locked ? 'Information' : 'Text')
              let g = groups.find(x => x.name === cat)
              if (!g) { g = { name: cat, items: [] }; groups.push(g) }
              g.items.push(r)
            }
            return groups.map(g => {
              const shut = Boolean(collapsed[g.name])
              return (
                <div key={g.name} className="cm-cat">
                  <button
                    type="button"
                    className="cm-cat__head"
                    aria-expanded={!shut}
                    onClick={() => setCollapsed(prev => ({ ...prev, [g.name]: !prev[g.name] }))}
                  >
                    <ChevronDown size={12} className={shut ? 'is-shut' : ''} aria-hidden="true" />
                    <span>{g.name}</span>
                  </button>
                  {!shut && g.items.map(r => {
                    const Icon = !inside ? Lock : r.voice ? Volume2 : r.locked ? Megaphone : Hash
                    return <Link key={r.name} to={`/c/${slug}/${r.name}`} onClick={close} aria-current={roomName === r.name && !editing ? 'page' : undefined} className={r.news ? 'is-new' : undefined}><Icon size={17} aria-hidden="true" /><span>{r.name}</span>{r.participants?.length > 0 && <small className="cm-count" title={r.participants.join(', ')}>{r.participants.length}/6</small>}{inside && (r.staff || (r.voice && r.locked)) && <Lock size={12} />}{r.news && <i role="img" aria-label="new messages" />}</Link>
                  })}
                </div>
              )
            })
          })()}
        </nav>
        {user && <div className="cm-side__me"><Link to={`/u/${user.handle}`} className="cm-person"><span className="cm-dot"><Avatar user={user} size={34} /></span><span><b>{user.name}</b><span className="cm-meta">@{user.handle}</span></span></Link><button type="button" className="cm-act" onClick={onToggleTheme} aria-label={theme === 'dark' ? 'Use light colours' : 'Use dark colours'}>{theme === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}</button></div>}
      </div>

      <div className="cm-hub__main">
        {error && <p className="cm-error" role="alert">{error}</p>}
        {editing ? <ChannelForm slug={slug} rooms={rooms} onDone={(saved) => {
          setEditing(false)
          if (!saved) return
          onChange()
          load()
          if (roomName) navigate(`/c/${slug}`)
        }} />
          : !roomName ? children
            : !inside ? <div className="cm-room__join"><Logo of={c} size={84} /><h1>Join {c.name}</h1><p>Join to access the community channels.</p><button type="button" className="btn btn--accent" onClick={onJoin}>Join community</button></div>
              : room?.voice && hall ? <VoiceChannel key={slug + room.name} slug={slug} room={room} />
              : room && hall ? <Room key={slug + room.name} revision={revision} typingTick={typingTick} muted={hall.role === 'muted'} slug={slug} room={room} owner={c.owner?.handle} onRead={read} />
                : hall && <p className="cm-empty">That channel is not here any more. <Link to={`/c/${slug}`} className="cm-textbtn">Back to {c.name}</Link></p>}
      </div>

      {hall && <dialog ref={members} className="crew-sheet" aria-label="Community members" onClick={e => {
        if (e.target === members.current || e.target.closest('a')) members.current.close()
      }}>
        <header><b>{c.name}</b><button aria-label="Close members" onClick={() => members.current.close()}><X size={20} /></button></header>
        {error && <p role="alert">{error}</p>}<div className="cm-crew">{group('Online', online)}{group('Offline', offline)}</div>
      </dialog>}
      {hall && <aside className="cm-crew" aria-label="Members">{group('Online', online)}{group('Offline', offline)}</aside>}
    </div>
  )
}
