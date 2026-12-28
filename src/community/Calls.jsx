/* eslint-disable react/prop-types */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Maximize2, Mic, MicOff, Minimize2, Phone, PhoneOff, Video, VideoOff } from 'lucide-react'
import { api } from '../lib/api'
import Avatar from './Avatar'
import { Calling } from './callContext'

// Voice and video calls. Sound and picture go straight between the two browsers (WebRTC);
// our server only passes on the two descriptions they need to find each other.

const RING = 45_000
const CONNECT = 25_000
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
const end = (id) => fetch(`/api/me/calls/${id}/end`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}', keepalive: true }).catch(() => {})

function whyNoMedia(err, video) {
  const what = video ? 'camera and microphone' : 'microphone'
  if (err.name === 'NotAllowedError') return `Allow Stackfolk to use your ${what} in the browser, then try again.`
  if (err.name === 'NotFoundError') return `We could not find a ${video ? 'camera or microphone' : 'microphone'} on this device.`
  if (err.name === 'NotReadableError') return `Another app is using your ${what}.`
  return err.message
}

// Waits until the browser knows its own addresses, so one description is enough
async function describe(pc, make) {
  await pc.setLocalDescription(await make())
  if (pc.iceGatheringState !== 'complete') {
    await Promise.race([sleep(3000), new Promise((done) => { pc.onicegatheringstatechange = () => pc.iceGatheringState === 'complete' && done() })])
  }
  return pc.localDescription.sdp
}

function useRinging(on, incoming) {
  useEffect(() => {
    if (!on) return
    let audio
    try {
      audio = new AudioContext()
    } catch {
      return
    }
    const beep = () => {
      if (audio.state !== 'running') return // browsers stay silent until the first click on the page
      ;(incoming ? [660, 880, 660, 880] : [440]).forEach((hz, i) => {
        const tone = audio.createOscillator()
        const volume = audio.createGain()
        const at = audio.currentTime + i * 0.18
        tone.frequency.value = hz
        volume.gain.setValueAtTime(0, at)
        volume.gain.linearRampToValueAtTime(incoming ? 0.12 : 0.05, at + 0.02)
        volume.gain.linearRampToValueAtTime(0, at + (incoming ? 0.16 : 0.9))
        tone.connect(volume).connect(audio.destination)
        tone.start(at)
        tone.stop(at + 1)
      })
    }
    beep()
    const timer = setInterval(beep, incoming ? 2000 : 3000)
    return () => {
      clearInterval(timer)
      audio.close()
    }
  }, [on, incoming])
}

function Clock({ since }) {
  const [now, setNow] = useState(since)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const s = Math.max(0, Math.floor((now - since) / 1000))
  return <span role="timer">{Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}</span>
}

const Stream = ({ stream, ...rest }) => <video ref={(el) => { if (el && el.srcObject !== stream) el.srcObject = stream }} autoPlay playsInline {...rest} />

export default function Calls({ user, children }) {
  // phase: incoming, calling, connecting, live or over
  const [call, setCall] = useState(null)
  const [small, setSmall] = useState(false)
  const live = useRef(null) // what has to be closed: { id, pc, local, phase }
  const me = user?.handle

  const update = useCallback((mine, changes) => {
    if (live.current !== mine) return false
    if (changes.phase) mine.phase = changes.phase
    setCall((c) => ({ ...c, ...changes }))
    return true
  }, [])

  const finish = useCallback((mine, message) => {
    if (live.current !== mine) return
    live.current = null
    mine.local?.getTracks().forEach((t) => t.stop())
    mine.pc?.close()
    if (mine.id) end(mine.id)
    if (message) setCall((c) => ({ person: c.person, video: false, phase: 'over', message }))
    else setCall(null)
  }, [])

  // Camera, microphone and the connection. Returns null when the call was ended meanwhile.
  const connect = useCallback(async (mine, video) => {
    if (!navigator.mediaDevices || !window.RTCPeerConnection) throw new Error('This browser cannot make calls.')
    const [local, { iceServers }] = await Promise.all([
      navigator.mediaDevices.getUserMedia({ audio: true, video: video && { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' } })
        .catch((err) => { throw new Error(whyNoMedia(err, video)) }),
      api('/me/ice'),
    ])
    if (live.current !== mine) {
      local.getTracks().forEach((t) => t.stop())
      return null
    }
    const pc = new RTCPeerConnection({ iceServers })
    Object.assign(mine, { local, pc })
    local.getTracks().forEach((t) => pc.addTrack(t, local))
    const remote = new MediaStream()
    pc.ontrack = (e) => {
      remote.addTrack(e.track)
      update(mine, { remote })
    }
    // Closes at once when the other side hangs up
    const line = pc.createDataChannel('line', { negotiated: true, id: 0 })
    line.onclose = () => finish(mine, 'The call has ended.')
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') update(mine, { phase: 'live', since: Date.now() })
      if (pc.connectionState === 'failed') finish(mine, 'The two networks could not be connected. Try again on another Wi-Fi or on mobile data.')
    }
    update(mine, { local })
    return pc
  }, [finish, update])

  // Ends a call that never gets through, or that the other side left without telling us
  const watch = useCallback(async (mine) => {
    const started = Date.now()
    while (live.current === mine) {
      await sleep(mine.phase === 'live' ? 8000 : 1500)
      if (live.current !== mine) return
      if (mine.phase === 'connecting' && Date.now() - (mine.answered || started) > CONNECT) return finish(mine, 'The two networks could not be connected. Try again on another Wi-Fi or on mobile data.')
      if (mine.phase === 'calling' && Date.now() - started > RING) return finish(mine, `${mine.name} did not answer.`)
      const res = await api(`/me/calls/${mine.id}`).catch((err) => (err.status === 404 ? { status: 'ended' } : null))
      if (!res || live.current !== mine) continue
      if (res.status === 'ended') {
        mine.id = ''
        return finish(mine, mine.phase === 'incoming' ? '' : mine.phase === 'calling' ? `${mine.name} did not answer.` : 'The call has ended.')
      }
      if (mine.phase === 'incoming' && res.status === 'live') { // answered on another device
        mine.id = ''
        return finish(mine)
      }
      if (mine.phase === 'calling' && res.answer) {
        mine.answered = Date.now()
        update(mine, { phase: 'connecting' })
        try {
          await mine.pc.setRemoteDescription({ type: 'answer', sdp: res.answer })
        } catch {
          return finish(mine, 'The call could not be set up. Please try again.')
        }
      }
    }
  }, [finish, update])

  const start = useCallback(async (person, video) => {
    if (live.current) return
    const mine = { id: '', phase: 'calling', name: person.name }
    live.current = mine
    setSmall(false)
    setCall({ person, video, phase: 'calling' })
    try {
      const pc = await connect(mine, video)
      if (!pc) return
      const offer = await describe(pc, () => pc.createOffer())
      if (live.current !== mine) return
      const { id } = await api(`/me/calls/${person.handle}`, { method: 'POST', body: { offer, video } })
      if (live.current !== mine) return end(id)
      mine.id = id
      watch(mine)
    } catch (err) {
      finish(mine, err.message)
    }
  }, [connect, finish, watch])

  const accept = async () => {
    const mine = live.current
    if (!mine || mine.phase !== 'incoming') return
    mine.answered = Date.now() + 15_000 // time to allow the microphone
    update(mine, { phase: 'connecting' })
    try {
      const [pc, { offer }] = await Promise.all([connect(mine, call.video), api(`/me/calls/${mine.id}`)])
      if (!pc) return
      if (!offer) throw new Error('That call is over.')
      await pc.setRemoteDescription({ type: 'offer', sdp: offer })
      const answer = await describe(pc, () => pc.createAnswer())
      if (live.current !== mine) return
      await api(`/me/calls/${mine.id}/answer`, { method: 'POST', body: { answer } })
      mine.answered = Date.now()
    } catch (err) {
      finish(mine, err.message)
    }
  }

  // Is somebody calling?
  useEffect(() => {
    if (!me) return
    let turn = 0
    const look = async () => {
      if (live.current || (document.hidden && ++turn % 3)) return
      const res = await api('/me/calls').catch(() => null)
      if (!res?.call || live.current) return
      const mine = { id: res.call.id, phase: 'incoming', name: res.call.person.name }
      live.current = mine
      setSmall(false)
      setCall({ person: res.call.person, video: res.call.video, phase: 'incoming' })
      watch(mine)
    }
    look()
    const timer = setInterval(look, 7000)
    return () => clearInterval(timer)
  }, [me, watch])

  // Signing out or leaving the site hangs up
  useEffect(() => {
    const leave = () => live.current && finish(live.current)
    if (!me) leave()
    window.addEventListener('pagehide', leave)
    return () => window.removeEventListener('pagehide', leave)
  }, [me, finish])
  useEffect(() => () => { if (live.current) finish(live.current) }, [finish])

  const over = call?.phase === 'over'
  useEffect(() => {
    if (!over) return
    const timer = setTimeout(() => setCall((c) => (c?.phase === 'over' ? null : c)), 7000)
    return () => clearTimeout(timer)
  }, [over])

  useRinging(call?.phase === 'incoming' || call?.phase === 'calling', call?.phase === 'incoming')

  const toggle = (kind) => {
    const off = !call[kind]
    call.local.getTracks().filter((t) => t.kind === (kind === 'muted' ? 'audio' : 'video')).forEach((t) => { t.enabled = !off })
    setCall({ ...call, [kind]: off })
  }
  const value = useMemo(() => ({ start, busy: Boolean(call && call.phase !== 'over') }), [start, call])

  const pictures = call?.video && (call.phase === 'live' || call.phase === 'connecting' || call.phase === 'calling')
  return (
    <Calling.Provider value={value}>
      {children}
      {call && (
        <section className={`cm-call is-${call.phase} ${pictures ? 'cm-call--video' : ''} ${small ? 'is-small' : ''}`} role={call.phase === 'incoming' ? 'alertdialog' : 'region'} aria-label={`Call with ${call.person.name}`}>
          {call.remote && <Stream stream={call.remote} className="cm-call__them" hidden={!pictures} />}
          {pictures && call.local && <Stream stream={call.local} className="cm-call__me" muted hidden={call.noCamera} />}
          <div className="cm-call__who">
            <span className="cm-call__face"><Avatar user={call.person} size={pictures ? 44 : 84} /></span>
            <span><b>{call.person.name}</b><span role="status" className="cm-call__state">
              {call.phase === 'incoming' && (call.video ? 'Incoming video call' : 'Incoming call')}
              {call.phase === 'calling' && 'Calling'}
              {call.phase === 'connecting' && 'Connecting'}
              {over && call.message}
            </span>{call.phase === 'live' && <span className="cm-call__state"><Clock since={call.since} /></span>}</span>
          </div>
          <div className="cm-call__acts">
            {call.phase === 'incoming' && <button type="button" className="cm-call__btn cm-call__btn--yes" onClick={accept} aria-label="Answer"><Phone size={22} aria-hidden="true" /></button>}
            {call.local && <button type="button" className="cm-call__btn" aria-pressed={Boolean(call.muted)} onClick={() => toggle('muted')} aria-label={call.muted ? 'Turn the microphone on' : 'Turn the microphone off'}>{call.muted ? <MicOff size={21} aria-hidden="true" /> : <Mic size={21} aria-hidden="true" />}</button>}
            {call.local && call.video && <button type="button" className="cm-call__btn" aria-pressed={Boolean(call.noCamera)} onClick={() => toggle('noCamera')} aria-label={call.noCamera ? 'Turn the camera on' : 'Turn the camera off'}>{call.noCamera ? <VideoOff size={21} aria-hidden="true" /> : <Video size={21} aria-hidden="true" />}</button>}
            {pictures && <button type="button" className="cm-call__btn" onClick={() => setSmall(!small)} aria-label={small ? 'Make the call larger' : 'Make the call smaller'}>{small ? <Maximize2 size={19} aria-hidden="true" /> : <Minimize2 size={19} aria-hidden="true" />}</button>}
            {over
              ? <button type="button" className="btn btn--light btn--sm" onClick={() => setCall(null)}>Close</button>
              : <button type="button" className="cm-call__btn cm-call__btn--no" onClick={() => live.current && finish(live.current)} aria-label={call.phase === 'incoming' ? 'Do not answer' : 'Hang up'}><PhoneOff size={22} aria-hidden="true" /></button>}
          </div>
        </section>
      )}
    </Calling.Provider>
  )
}
