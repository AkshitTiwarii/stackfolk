/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react'
import { Headphones, Mic, MicOff, PhoneOff, Volume2 } from 'lucide-react'
import { api } from '../lib/api'

// Lightweight RMS energy meter for live speaking rings in voice channels.
function attachMeter(stream, onLevel) {
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx || !stream?.getAudioTracks?.().length) return () => {}
  let ctx
  let raf = 0
  try {
    ctx = new Ctx()
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    const src = ctx.createMediaStreamSource(stream)
    const analyser = ctx.createAnalyser()
    analyser.fftSize = 256
    src.connect(analyser)
    const data = new Uint8Array(analyser.frequencyBinCount)
    let last = 0
    const tick = (now) => {
      raf = requestAnimationFrame(tick)
      if (now - last < 90) return
      last = now
      analyser.getByteTimeDomainData(data)
      let sum = 0
      for (let i = 0; i < data.length; i++) {
        const v = (data[i] - 128) / 128
        sum += v * v
      }
      onLevel(Math.min(1, Math.sqrt(sum / data.length) * 4.5))
    }
    raf = requestAnimationFrame(tick)
  } catch {
    return () => {}
  }
  return () => {
    cancelAnimationFrame(raf)
    ctx?.close().catch(() => {})
    onLevel(0)
  }
}

// Exchange complete descriptions (including ICE candidates) via the channel
// mailbox. The lower session ID offers, so simultaneous joins cannot collide.
function gather(pc) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve()
  return new Promise(resolve => {
    const done = () => {
      clearTimeout(timer)
      pc.removeEventListener('icegatheringstatechange', check)
      resolve()
    }
    const check = () => { if (pc.iceGatheringState === 'complete') done() }
    const timer = setTimeout(done, 3500)
    pc.addEventListener('icegatheringstatechange', check)
  })
}

function connectPeer(call, id, onStatus, onLevel) {
  const pc = new RTCPeerConnection(call.config)
  const audio = new Audio()
  let busy = false
  let stopMeter = () => {}
  pc.ontrack = ({ streams }) => {
    audio.srcObject = streams[0]
    stopMeter()
    stopMeter = attachMeter(streams[0], onLevel)
    audio.play().catch(() => onStatus('Tap to hear'))
  }
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'connected') onStatus(audio.paused ? 'Tap to hear' : 'Connected')
    if (['failed', 'disconnected'].includes(pc.connectionState)) onStatus('Disconnected')
  }
  for (const track of call.stream.getTracks()) pc.addTrack(track, call.stream)

  return {
    async update(signal) {
      if (busy || pc.remoteDescription) return
      busy = true
      try {
        if (signal) await pc.setRemoteDescription(signal)
        if (pc.localDescription || (!signal && call.session > id)) return
        await pc.setLocalDescription()
        await gather(pc)
        if (pc.signalingState === 'closed') return
        const { type, sdp } = pc.localDescription
        await call.post('signal', { to: id, type, sdp })
      } catch (err) {
        if (err.status !== 410 && pc.signalingState !== 'closed') onStatus('Disconnected')
      } finally {
        busy = false
      }
    },
    play() { audio.play().then(() => onStatus('Connected'), () => onStatus('Tap to hear')) },
    close() {
      stopMeter()
      pc.onconnectionstatechange = null
      pc.ontrack = null
      pc.close()
      audio.pause()
      audio.srcObject = null
    },
  }
}

export default function VoiceChannel({ slug, room }) {
  const current = useRef(null)
  const [phase, setPhase] = useState('idle')
  const [members, setMembers] = useState([])
  const [muted, setMuted] = useState(false)
  const [myLevel, setMyLevel] = useState(0)
  const [error, setError] = useState('')
  const canJoin = room.canWrite

  function leave(message = '') {
    const call = current.current
    current.current = null
    clearTimeout(call?.timer)
    clearTimeout(call?.watchdog)
    call?.stopSelfMeter?.()
    call?.stream?.getTracks().forEach(t => t.stop())
    call?.peers.forEach(peer => peer.close())
    call?.release?.()
    setMembers([])
    setMyLevel(0)
    setPhase('idle')
    setError(message)
  }

  useEffect(() => {
    const stop = () => leave()
    window.addEventListener('pagehide', stop)
    return () => {
      window.removeEventListener('pagehide', stop)
      stop()
    }
  }, [])

  useEffect(() => {
    if (!canJoin && current.current) leave('You no longer have access to voice.')
  }, [canJoin])

  async function join() {
    if (current.current) return
    if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection || !crypto.randomUUID) {
      setError('Voice needs an up-to-date browser on HTTPS or localhost.')
      return
    }
    setError('')
    setPhase('joining')
    setMuted(false)
    const path = '/rooms/' + slug + '/voice'
    const call = { peers: new Map(), session: crypto.randomUUID(), muted: false }
    current.current = call
    const active = () => current.current === call
    const request = action => ({ room: room.name, session: call.session, action, muted: call.muted })
    call.post = (action, body) => api(path, { method: 'POST', body: { ...request(action), ...body } })
    const release = () => fetch('/api' + path, {
      method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request('leave')),
    }).catch(() => {})

    const sync = async action => {
      try {
        const { peers } = await call.post(action)
        if (!active()) {
          if (action === 'join') release()
          return
        }
        call.release = release
        clearTimeout(call.watchdog)
        call.watchdog = setTimeout(() => { if (active()) leave('Voice timed out. Please rejoin.') }, 14000)
        setPhase('joined')
        for (const [id, peer] of call.peers) {
          if (!peers.some(p => p.session === id)) {
            peer.close()
            call.peers.delete(id)
          }
        }
        const show = () => {
          if (active()) setMembers([...call.peers.values()].map(p => ({ ...p.member, status: p.status, level: p.level || 0 })))
        }
        for (const member of peers) {
          const id = member.session
          if (!call.peers.has(id)) {
            const peer = connectPeer(
              call,
              id,
              status => { peer.status = status; show() },
              level => { peer.level = level; show() },
            )
            call.peers.set(id, peer)
          }
          const peer = call.peers.get(id)
          peer.member = member
          peer.update(member.signal)
        }
        show()
        call.timer = setTimeout(() => sync('sync'), 1500)
      } catch (err) {
        if (active()) leave(err.message)
      }
    }

    try {
      call.config = await api('/me/ice')
      if (!active()) return
      call.stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!active()) {
        call.stream.getTracks().forEach(t => t.stop())
        return
      }
      call.stream.getAudioTracks()[0].onended = () => { if (active()) leave('Microphone disconnected.') }
      call.stopSelfMeter = attachMeter(call.stream, (lvl) => {
        if (active()) setMyLevel(call.muted ? 0 : lvl)
      })
      await sync('join')
    } catch (err) {
      if (active()) leave(err.name === 'NotAllowedError' ? 'Allow microphone access to join voice.' : err.message)
    }
  }

  function toggle() {
    const call = current.current
    call.muted = !call.muted
    call.stream.getAudioTracks().forEach(t => { t.enabled = !call.muted })
    if (call.muted) setMyLevel(0)
    setMuted(call.muted)
  }

  const bars = (lvl) => (
    <span className="cm-meter" aria-hidden="true">
      <i style={{ transform: `scaleY(${Math.max(0.22, Math.min(1, lvl * 1.4))})` }} />
      <i style={{ transform: `scaleY(${Math.max(0.22, Math.min(1, lvl * 1.8))})` }} />
      <i style={{ transform: `scaleY(${Math.max(0.22, Math.min(1, lvl * 1.2))})` }} />
    </span>
  )

  return (
    <div className="cm-room">
      <div className="cm-head"><Volume2 size={20} /><h1>{room.name}</h1></div>
      <div className="cm-voice">
        <div className={`cm-voice__icon ${phase === 'joined' && myLevel > 0.16 && !muted ? 'is-speaking' : ''}`}><Headphones size={38} /></div>
        <h2>{phase === 'joined' ? 'In voice' : 'Voice lounge'}</h2>
        <p>{canJoin ? 'Up to six people. Leaving this channel disconnects your mic.' : 'Your role does not have access to this voice channel.'}</p>
        {phase === 'idle' && !!room.participants?.length && <p>In voice now · {room.participants.join(', ')}</p>}
        {phase === 'joined' && <ul>
          <li className={!muted && myLevel > 0.16 ? 'is-speaking' : undefined}>
            {muted ? <MicOff /> : <Mic />}
            <span>You</span>
            {!muted && bars(myLevel)}
            <small>{muted ? 'Muted' : myLevel > 0.16 ? 'Speaking' : 'Mic on'}</small>
          </li>
          {members.map(p => {
            const talking = !p.muted && (p.level || 0) > 0.16
            return (
              <li key={p.session} className={talking ? 'is-speaking' : undefined}>
                {p.muted ? <MicOff /> : <Mic />}
                <span>{p.name}</span>
                {!p.muted && p.status === 'Connected' && bars(p.level || 0)}
                {p.status === 'Tap to hear' ? <button onClick={() => current.current.peers.get(p.session)?.play()}>Tap to hear</button>
                  : <small>{talking ? 'Speaking' : p.status || 'Connecting…'}</small>}
              </li>
            )
          })}
        </ul>}
        {members.some(p => p.status === 'Disconnected') && <p>Audio disconnected. Leave and rejoin to retry.</p>}
        {error && <p className="cm-error" role="alert">{error}</p>}
        <div className="cm-voice__actions">
          {phase === 'idle' && canJoin && <button className="btn btn--accent" onClick={join}><Mic size={17} /> Join voice</button>}
          {phase === 'joined' && <button className="btn btn--light" onClick={toggle}>{muted ? <MicOff size={17} /> : <Mic size={17} />}{muted ? 'Unmute' : 'Mute'}</button>}
          {phase !== 'idle' && <button className="btn btn--accent" onClick={() => leave()}><PhoneOff size={17} />{phase === 'joining' ? 'Cancel' : 'Leave voice'}</button>}
        </div>
      </div>
    </div>
  )
}
