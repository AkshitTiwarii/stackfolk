/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react'
import { Code, ImagePlus, X } from 'lucide-react'
import { useSession } from '../hooks/useSession'
import { api, fitImage } from '../lib/api'
import Avatar from './Avatar'
import Link from './Link'
import { KINDS } from './PostCard'
import { addPost } from './store'

const MAX = 600
const MAX_PHOTO = 350 * 1024
const HINTS = {
  '': 'What are you building?',
  shipped: 'What did you ship? Add a link so people can try it.',
  question: 'What are you stuck on? Paste the code if it helps.',
  team: 'What are you building, and who do you need?',
}

export default function Composer({ replyTo = '', wantsFocus, onPosted }) {
  const { user } = useSession()
  const [text, setText] = useState('')
  const [kind, setKind] = useState('')
  const [photo, setPhoto] = useState(null) // { data, url }
  const [alt, setAlt] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const box = useRef(null)
  const left = MAX - text.trim().length
  const ready = (text.trim() || photo) && left >= 0
  const signedIn = Boolean(user)

  // The Post button in the menu brings people here to write
  useEffect(() => {
    if (!signedIn || !wantsFocus?.current) return
    wantsFocus.current = false
    box.current?.focus()
  }, [signedIn, wantsFocus])

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url) }, [photo])

  if (user === undefined) return null
  if (!user) {
    return (
      <div className="cm-join">
        <p>{replyTo ? 'Join to reply.' : 'Join to post, reply and follow other builders.'}</p>
        <Link to="/join" className="btn btn--accent btn--sm">Create account</Link>
        <Link to="/login" className="btn btn--light btn--sm">Sign in</Link>
      </div>
    )
  }

  const submit = async (e) => {
    e?.preventDefault()
    if (busy || !ready) return
    setBusy(true)
    setError('')
    try {
      const { post } = await api('/posts', { method: 'POST', body: { text, kind, replyTo, photo: photo?.data, photoAlt: alt } })
      addPost(post)
      setText('')
      setKind('')
      setPhoto(null)
      setAlt('')
      onPosted?.(post)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const addPhoto = async (file) => {
    if (!file) return
    setError('')
    try {
      setPhoto({ data: await fitImage(file, MAX_PHOTO), url: URL.createObjectURL(file) })
    } catch (err) {
      setError(err.message)
    }
  }
  const onPaste = (e) => {
    const file = [...e.clipboardData.files].find((f) => f.type.startsWith('image/'))
    if (!file) return
    e.preventDefault()
    addPhoto(file)
  }

  // Puts the selected text, or an empty line, between code marks
  const addCode = () => {
    const { selectionStart: from, selectionEnd: to } = box.current
    const before = text.slice(0, from)
    const open = `${before && !before.endsWith('\n') ? '\n' : ''}\`\`\`\n`
    setText(`${before}${open}${text.slice(from, to)}\n\`\`\`\n${text.slice(to)}`)
    const at = from + open.length
    requestAnimationFrame(() => {
      box.current.focus()
      box.current.setSelectionRange(at, at + to - from)
    })
  }

  return (
    <form className="cm-composer" onSubmit={submit}>
      <Avatar user={user} />
      <div className="cm-composer__in">
        <textarea
          ref={box}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onPaste={onPaste}
          onKeyDown={(e) => e.key === 'Enter' && (e.ctrlKey || e.metaKey) && submit()}
          placeholder={replyTo ? 'Write a reply' : HINTS[kind]}
          aria-label={replyTo ? 'Your reply' : 'Your post'}
          rows={Math.min(14, Math.max(replyTo ? 2 : 3, text.split('\n').length))}
        />
        {photo && (
          <div className="cm-attached">
            <img src={photo.url} alt="" />
            <button type="button" onClick={() => setPhoto(null)} aria-label="Remove photo"><X size={17} aria-hidden="true" /></button>
            <input value={alt} onChange={(e) => setAlt(e.target.value)} maxLength={200} placeholder="Describe the photo for people who cannot see it" aria-label="Photo description" />
          </div>
        )}
        {error && <p className="cm-error" role="alert">{error}</p>}
        <div className="cm-composer__bar">
          <label className="cm-act" title="Add photo">
            <ImagePlus size={19} aria-hidden="true" /><span className="sr-only">Add photo</span>
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => { addPhoto(e.target.files[0]); e.target.value = '' }} />
          </label>
          <button type="button" className="cm-act" onClick={addCode} aria-label="Add code" title="Add code"><Code size={18} aria-hidden="true" /></button>
          {!replyTo && Object.entries(KINDS).map(([id, label]) => (
            <button key={id} type="button" className={`cm-kind cm-kind--${id} cm-kind--pick`} aria-pressed={kind === id} onClick={() => setKind(kind === id ? '' : id)}>{label}</button>
          ))}
          <span className={`cm-count ${left < 0 ? 'is-over' : ''}`}>{left < 100 ? left : ''}</span>
          <button type="submit" className="btn btn--accent btn--sm" disabled={busy || !ready}>{busy ? 'Posting' : replyTo ? 'Reply' : 'Post'}</button>
        </div>
      </div>
    </form>
  )
}
