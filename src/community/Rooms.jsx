/* eslint-disable react/prop-types */
import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { Flag, Hash, House, Info, Lock, Megaphone, MessageCircle, Moon, Plus, Settings, Sun, Trash2, X } from 'lucide-react'
import { useSession } from '../hooks/useSession'
import { api } from '../lib/api'
import Avatar from './Avatar'
import { day, MessageForm, Photo, time, usePolling, useThread, useWallpaper, withLinks } from './ChatParts'
import Link, { Navigate } from './Link'

// A community as a place to talk: communities on the left, then channels, the conversation and who is here

function Line({ m, joined, owner, onDelete, onReport, onLoad }) {
  const at = new Date(m.at)
  return (
    <article className={`cm-line ${joined ? 'is-joined' : ''}`}>
      {joined ? <time dateTime={m.at}>{time.format(at)}</time> : <Link to={`/u/${m.author.handle}`} tabIndex={-1} aria-hidden="true"><Avatar user={m.author} size={40} /></Link>}
      <div className="cm-line__body">
        {!joined && <p className="cm-line__who"><Link to={`/u/${m.author.handle}`}>{m.author.name}</Link>{owner === m.author.handle && <span className="cm-status">Host</span>}<time className="cm-meta" dateTime={m.at}>{time.format(at)}</time></p>}
        {m.text && <p className="cm-line__text">{withLinks(m.text)}</p>}
        {m.photo && <Photo id={m.photo} from={m.author.name} onLoad={onLoad} />}
      </div>
      <span className="cm-line__acts">
        {!m.mine && <button type="button" onClick={onReport} aria-label={`Report this message from ${m.author.name}`} title="Report"><Flag size={16} aria-hidden="true" /></button>}
        {m.canDelete && <button type="button" onClick={onDelete} aria-label="Delete this message" title="Delete"><Trash2 size={16} aria-hidden="true" /></button>}
      </span>
    </article>
  )
}

function Room({ slug, room, owner, onRead }) {
  const [notice, setNotice] = useState('')
  const [wall, wallPicker] = useWallpaper()
  const { data, error, setError, box, onScroll, toEnd, older, send, remove } = useThread(`/rooms/${slug}/messages?room=${room.name}`, 4, onRead)
  const messages = data?.messages
  const run = async (work) => {
    try {
      await work()
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }
  const drop = (m) => window.confirm('Delete this message for everyone?') && run(async () => {
    await api(`/room-messages/${m.id}`, { method: 'DELETE' })
    remove(m.id)
  })
  const report = (m) => {
    const reason = window.prompt(`Report this message from ${m.author.name} to the Stackfolk team? What is wrong?`)
    if (reason === null) return
    run(async () => {
      await api(`/room-messages/${m.id}/report`, { method: 'POST', body: { reason } })
      setNotice('Thank you. The team will look at it.')
    })
  }
  return (
    <div className="cm-room">
      <div className="cm-head">{room.locked ? <Megaphone size={20} aria-hidden="true" /> : <Hash size={20} aria-hidden="true" />}<h1>{room.name}</h1><span className="cm-head__end">{wallPicker}</span></div>
      {notice && <p className="cm-note" role="status">{notice}</p>}
      <div className="cm-wall" data-wall={wall}>
        <div className="cm-chat__box cm-room__box" ref={box} tabIndex={0} role="log" aria-label={`Messages in ${room.name}`} onScroll={onScroll}>
          {data?.more && <button type="button" className="cm-chat__chip" onClick={older}>Show older messages</button>}
          {data && !data.more && <div className="cm-room__start"><span><Hash size={30} aria-hidden="true" /></span><h2>Welcome to #{room.name}</h2><p>{messages.length ? 'This is where it started.' : data.canWrite ? 'Nobody has written here yet. Go first.' : 'Nothing here yet.'}</p></div>}
          {messages?.map((m, i) => {
            const before = messages[i - 1]
            const newDay = !before || day.format(new Date(before.at)) !== day.format(new Date(m.at))
            const joined = !newDay && before.author.handle === m.author.handle && new Date(m.at) - new Date(before.at) < 300_000
            return [newDay && <p key={`${m.id}-day`} className="cm-room__day"><span>{day.format(new Date(m.at))}</span></p>, <Line key={m.id} m={m} joined={joined} owner={owner} onDelete={() => drop(m)} onReport={() => report(m)} onLoad={toEnd} />]
          })}
        </div>
        {error && <p className="cm-error" role="alert">{error}</p>}
        {data && (data.canWrite
          ? <MessageForm label={`Message in ${room.name}`} placeholder={`Message #${room.name}`} photos onSend={(body) => send({ ...body, room: room.name })} onError={setError} />
          : <p className="cm-chat__closed">Only the host writes in this channel.</p>)}
      </div>
    </div>
  )
}

function ChannelForm({ slug, rooms, onDone }) {
  const [list, setList] = useState(() => rooms.map((r) => ({ name: r.name, locked: r.locked, saved: r.name })))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (i, patch) => setList(list.map((r, k) => (k === i ? { ...r, ...patch } : r)))
  const save = async (e) => {
    e.preventDefault()
    const lost = rooms.filter((r) => !list.some((l) => l.name.trim().toLowerCase() === r.name)).map((r) => `#${r.name}`)
    if (lost.length && !window.confirm(`Everything written in ${lost.join(', ')} will be deleted. Go on?`)) return
    setBusy(true)
    try {
      await api(`/rooms/${slug}`, { method: 'PUT', body: { rooms: list.map(({ name, locked }) => ({ name, locked })) } })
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
        <p>Everyone who joined can write in a channel, unless only you may. Renaming or removing a channel deletes what was written in it.</p>
        <ul className="cm-chanlist">
          {list.map((r, i) => (
            <li key={i}>
              <input value={r.name} onChange={(e) => set(i, { name: e.target.value })} required minLength={2} maxLength={24} aria-label={`Name of channel ${i + 1}`} />
              <label className="cm-check"><input type="checkbox" checked={r.locked} onChange={(e) => set(i, { locked: e.target.checked })} /> Only I write</label>
              {list.length > 1 && <button type="button" className="cm-act" onClick={() => setList(list.filter((_, k) => k !== i))} aria-label={`Remove ${r.name || 'channel'}`}><Trash2 size={18} aria-hidden="true" /></button>}
            </li>
          ))}
        </ul>
        {list.length < 12 && <button type="button" className="btn btn--light btn--sm" onClick={() => setList([...list, { name: '', locked: false }])}><Plus size={17} aria-hidden="true" /> Add channel</button>}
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

  const load = useCallback(() => {
    if (!inside) return setHall(null)
    api(`/rooms/${slug}`).then((res) => { setHall(res); setError('') }, (err) => setError(err.message))
  }, [inside, slug])
  usePolling(load, 20)
  const me = user?.handle
  useEffect(() => {
    if (me) api('/me/communities').then((res) => setMine([...res.own.filter((x) => x.status === 'approved'), ...res.joined]), () => {})
  }, [me, c.joined])

  const rooms = hall?.rooms || c.rooms || []
  const room = rooms.find((r) => r.name === roomName)
  // On phones the channels are one row, which may be longer than the screen
  const channels = useRef(null)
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
      <li key={p.handle}><Link to={`/u/${p.handle}`} className={`cm-crew__one ${p.online ? '' : 'is-off'}`}><span className="cm-dot"><Avatar user={p} size={32} /></span><span>{p.name}</span>{p.owner && <span className="cm-status">Host</span>}</Link></li>
    ))}</ul></section>
  )
  const close = () => setEditing(false)

  return (
    <div className="cm-hub">
      <nav className="cm-rail" aria-label="Your communities">
        <Link to="/feed" aria-label="Home" title="Home" className="cm-rail__btn"><House size={22} aria-hidden="true" />{unread > 0 && <b className="cm-badge" aria-label={`${unread} new notifications`}>{unread > 99 ? '99+' : unread}</b>}</Link>
        {user && <Link to="/messages" aria-label="Messages" title="Messages" className="cm-rail__btn"><MessageCircle size={22} aria-hidden="true" />{messages > 0 && <b className="cm-badge" aria-label={`${messages} new`}>{messages > 99 ? '99+' : messages}</b>}</Link>}
        <hr />
        {rail.map((x) => <Link key={x.slug} to={`/c/${x.slug}`} aria-label={x.name} title={x.name} aria-current={x.slug === slug ? 'true' : undefined} className="cm-rail__hub"><Logo of={x} size={48} /></Link>)}
        <Link to="/communities" aria-label="All communities" title="All communities" className="cm-rail__btn"><Plus size={22} aria-hidden="true" /></Link>
      </nav>

      <div className="cm-side">
        <p className="cm-side__name"><b>{c.name}</b>{c.mine && inside && <button type="button" className="cm-act" onClick={() => setEditing(true)} aria-label="Change channels" title="Change channels"><Settings size={18} aria-hidden="true" /></button>}</p>
        <nav aria-label="Channels" ref={channels}>
          <Link to={`/c/${slug}`} onClick={close} aria-current={!roomName && !editing ? 'page' : undefined}><Info size={18} aria-hidden="true" /><span>About and events</span></Link>
          {rooms.map((r) => {
            const Icon = !inside ? Lock : r.locked ? Megaphone : Hash
            return <Link key={r.name} to={`/c/${slug}/${r.name}`} onClick={close} aria-current={roomName === r.name && !editing ? 'page' : undefined} className={r.news ? 'is-new' : undefined}><Icon size={18} aria-hidden="true" /><span>{r.name}</span>{r.news && <i role="img" aria-label="new messages" />}</Link>
          })}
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
            : !inside ? <div className="cm-room__join"><Logo of={c} size={84} /><h1>Join {c.name}</h1><p>People who joined can read and write in #{roomName}.</p><button type="button" className="btn btn--accent" onClick={onJoin}>Join community</button></div>
              : room ? <Room key={room.name} slug={slug} room={room} owner={c.owner?.handle} onRead={read} />
                : hall && <p className="cm-empty">That channel is not here any more. <Link to={`/c/${slug}`} className="cm-textbtn">Back to {c.name}</Link></p>}
      </div>

      {hall && <aside className="cm-crew" aria-label="Members">{group('Online', online)}{group('Offline', offline)}</aside>}
    </div>
  )
}
