/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api'

// Google's own button. It hands over a token that says who someone is; the server checks it.
const handlers = new Map() // several buttons can be on one page, and Google takes one callback for all
let count = 0
let ready = null

function load() {
  ready ??= (async () => {
    const { clientId } = await api('/google')
    if (!clientId) return null // not set up on this server
    await new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://accounts.google.com/gsi/client?hl=en'
      script.async = true
      script.onload = resolve
      script.onerror = () => {
        script.remove()
        reject(new Error('Google sign-in could not load.'))
      }
      document.head.append(script)
    })
    const google = window.google.accounts.id
    google.initialize({ client_id: clientId, callback: ({ credential, state }) => handlers.get(state)?.(credential) })
    return google
  })().catch((err) => {
    ready = null // try again the next time a button shows
    throw err
  })
  return ready
}

/** Shows nothing when the server has no Google client. `after` is shown together with the button. */
export default function GoogleButton({ onCredential, text = 'continue_with', after = null }) {
  const box = useRef(null)
  const latest = useRef(onCredential)
  const [state, setState] = useState('loading') // loading, on, off, failed
  useEffect(() => { latest.current = onCredential })

  useEffect(() => {
    const id = `google-${++count}`
    let gone = false
    handlers.set(id, (credential) => latest.current(credential))
    load().then((google) => {
      if (gone) return
      setState(google ? 'on' : 'off')
      if (!google) return
      box.current.replaceChildren()
      google.renderButton(box.current, {
        type: 'standard', size: 'large', shape: 'rectangular', logo_alignment: 'center', text, state: id,
        theme: document.documentElement.getAttribute('data-theme') === 'dark' ? 'filled_black' : 'outline',
        width: Math.min(400, Math.max(200, Math.floor(box.current.clientWidth))),
      })
    }, () => !gone && setState('failed'))
    return () => {
      gone = true
      handlers.delete(id)
    }
  }, [text])

  if (state === 'off') return null
  return (
    <>
      <div ref={box} className={`cm-google ${state === 'loading' ? 'is-loading' : ''}`} />
      {state === 'failed' && <p className="cm-form__small">Google sign-in could not load. Check your connection or ad blocker, then reload the page.</p>}
      {after}
    </>
  )
}
