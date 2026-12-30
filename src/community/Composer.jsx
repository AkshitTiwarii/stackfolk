/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { toast } from 'sonner'
import { CheckCircle2, Code, FolderGit2, GitBranch, GitCompare, Globe, Hash, ImagePlus, Layers, Plus, ShieldCheck, Star, Tag, Terminal, UserPlus, Users, Video, X } from 'lucide-react'
import { useSession } from '../hooks/useSession'
import { api, fitImage } from '../lib/api'
import Avatar from './Avatar'
import Link from './Link'
import { MentionPopover, PeopleTagPicker, useMentionTrigger } from './MentionBox'
import { KINDS } from './PostCard'
import { detectEmbed, LinkPreviewCard } from './PostText'
import Select from './Select'
import { addPost } from './store'

const MAX = 600
const MAX_PHOTO = 350 * 1024
const SNAP = { type: 'spring', visualDuration: 0.2, bounce: 0.15 }
const HINTS = {
  '': 'What are you building?',
  shipped: 'What did you ship? Paste a PR, commit, npm package, or demo URL.',
  question: 'What are you stuck on? Add a snippet, bounty, or 15m pairing toggle.',
  team: 'What are you building, and who do you need on the squad?',
}
const ROLE_CHIPS = ['Flutter', 'Backend', 'Design', 'Frontend', 'AI / ML', 'Web3', 'DevOps', 'Product']
const STACK_PRESETS = ['Flutter', 'React', 'Go', 'Python', 'TypeScript', 'MongoDB', 'Next.js', 'Tailwind']
const TAG_PRESETS = ['buildinpublic', 'webdev', 'ai', 'flutter', 'go', 'react', 'opensource', 'appstorm']
const BOUNTIES = [0, 25, 50, 100]

export default function Composer({ replyTo = '', wantsFocus, draftSignal, defaultKind = '', eventSlug = '', onPosted }) {
  const { user } = useSession()
  const [text, setText] = useState('')
  const [kind, setKind] = useState(defaultKind)
  const [photo, setPhoto] = useState(null) // { data, url }
  const [alt, setAlt] = useState('')
  const [demoUrl, setDemoUrl] = useState('')
  const [repoUrl, setRepoUrl] = useState('')
  const [proofPreview, setProofPreview] = useState(null)
  const [repoPreview, setRepoPreview] = useState(null)
  const [repoLoading, setRepoLoading] = useState(false)
  const [techStack, setTechStack] = useState([])
  const [stackInput, setStackInput] = useState('')
  const [roles, setRoles] = useState([])
  const [timeline, setTimeline] = useState('')
  const [project, setProject] = useState('')
  const [bounty, setBounty] = useState(0)
  const [pairOffer, setPairOffer] = useState(false)
  const [scopedEvent, setScopedEvent] = useState(eventSlug)
  const [embedOpen, setEmbedOpen] = useState(false)
  const [postTags, setPostTags] = useState([])
  const [tagInput, setTagInput] = useState('')
  const [collaborators, setCollaborators] = useState([])
  const [taggedPeople, setTaggedPeople] = useState([])
  const [metaOpen, setMetaOpen] = useState('') // '' | 'tags' | 'collab' | 'people'
  const [liveUrl, setLiveUrl] = useState('')
  const [dismissedUrl, setDismissedUrl] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const box = useRef(null)
  const embedRef = useRef(null)
  const mention = useMentionTrigger(text, setText, box)
  const left = MAX - text.trim().length
  const ready = (text.trim() || photo) && left >= 0
  const signedIn = Boolean(user)

  useEffect(() => {
    if (!signedIn || !wantsFocus?.current) return
    wantsFocus.current = false
    box.current?.focus()
  }, [signedIn, wantsFocus])

  useEffect(() => {
    if (!draftSignal?.id) return
    if (draftSignal.kind !== undefined) setKind(draftSignal.kind)
    if (draftSignal.text !== undefined) setText(draftSignal.text)
    if (draftSignal.repoUrl !== undefined) setRepoUrl(draftSignal.repoUrl)
    if (draftSignal.roles) setRoles(draftSignal.roles)
    if (draftSignal.eventSlug !== undefined) setScopedEvent(draftSignal.eventSlug)
    requestAnimationFrame(() => box.current?.focus())
  }, [draftSignal])

  // Live X-style link preview right inside the composer
  useEffect(() => {
    if (replyTo || photo || (kind === 'shipped' && repoUrl.trim())) {
      setLiveUrl('')
      return
    }
    const clean = text.replace(/```[\s\S]*?(?:```|$)/g, ' ')
    const match = clean.match(/https?:\/\/[^\s<>"]+/)
    const url = match ? match[0].replace(/[.,;:!?)\]}'*]+$/, '') : ''
    if (!url || url === dismissedUrl || detectEmbed(url)) {
      setLiveUrl('')
      return
    }
    const t = setTimeout(() => setLiveUrl(url), 420)
    return () => clearTimeout(t)
  }, [text, replyTo, photo, kind, repoUrl, dismissedUrl])

  // Auto-verify GitHub PR, commit, npm release, or repo URL
  useEffect(() => {
    const raw = repoUrl.trim()
    if (kind !== 'shipped' || !/^https?:\/\/(www\.)?(github\.com|npmjs\.com)\//i.test(raw)) {
      setRepoPreview(null)
      setProofPreview(null)
      return
    }
    let alive = true
    const t = setTimeout(async () => {
      setRepoLoading(true)
      try {
        const res = await api(`/ship-proof?url=${encodeURIComponent(raw)}`)
        if (alive && res?.proof) {
          setProofPreview(res.proof)
          if (res.proof.kind === 'repo') setRepoPreview(res.proof)
          else setRepoPreview(null)
        }
      } catch {
        if (alive) { setProofPreview(null); setRepoPreview(null) }
      } finally {
        if (alive) setRepoLoading(false)
      }
    }, 450)
    return () => { alive = false; clearTimeout(t) }
  }, [repoUrl, kind])

  useEffect(() => {
    if (!embedOpen) return
    const close = (e) => {
      if (e.type === 'keydown' ? e.key === 'Escape' : !embedRef.current?.contains(e.target)) setEmbedOpen(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [embedOpen])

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

  const toggleStack = (name) => {
    const clean = name.trim().slice(0, 24)
    if (!clean) return
    setTechStack((prev) =>
      prev.some((x) => x.toLowerCase() === clean.toLowerCase())
        ? prev.filter((x) => x.toLowerCase() !== clean.toLowerCase())
        : prev.length < 6 ? [...prev, clean] : prev,
    )
  }

  const toggleRole = (role) => {
    setRoles((prev) => (prev.includes(role) ? prev.filter((r) => r !== role) : prev.length < 6 ? [...prev, role] : prev))
  }

  const togglePostTag = (raw) => {
    const clean = raw.trim().replace(/^#+/, '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 30)
    if (clean.length < 2) return
    setPostTags((prev) => (prev.includes(clean) ? prev.filter((x) => x !== clean) : prev.length < 8 ? [...prev, clean] : prev))
  }

  const submit = async (e) => {
    e?.preventDefault()
    if (busy || !ready) return
    setBusy(true)
    setError('')
    try {
      const body = { text, kind, replyTo, photo: photo?.data, photoAlt: alt }
      if (!replyTo && scopedEvent) body.eventSlug = scopedEvent
      if (!replyTo && project.trim()) body.project = project.trim()
      if (!replyTo && postTags.length) body.postTags = postTags
      if (!replyTo && collaborators.length) body.collaborators = collaborators
      if (!replyTo && taggedPeople.length) body.tagged = taggedPeople
      if (!replyTo && kind === 'shipped') {
        if (demoUrl.trim()) body.demoUrl = demoUrl.trim()
        if (repoUrl.trim()) {
          if (/\/(pull|commit)\//i.test(repoUrl) || /npmjs\.com/i.test(repoUrl)) body.proofUrl = repoUrl.trim()
          else body.repoUrl = repoUrl.trim()
        }
        if (techStack.length) body.techStack = techStack
      }
      if (!replyTo && kind === 'team') {
        if (roles.length) body.roles = roles
        if (timeline.trim()) body.timeline = timeline.trim()
      }
      if (!replyTo && kind === 'question') {
        if (bounty > 0) body.bounty = bounty
        if (pairOffer) body.pairOffer = true
      }
      const { post } = await api('/posts', { method: 'POST', body })
      addPost(post)
      setText('')
      setKind(defaultKind)
      setPhoto(null)
      setAlt('')
      setDemoUrl('')
      setRepoUrl('')
      setRepoPreview(null)
      setProofPreview(null)
      setTechStack([])
      setStackInput('')
      setRoles([])
      setTimeline('')
      setProject('')
      setBounty(0)
      setPairOffer(false)
      setPostTags([])
      setTagInput('')
      setCollaborators([])
      setTaggedPeople([])
      setMetaOpen('')
      setLiveUrl('')
      setDismissedUrl('')
      toast.success(replyTo ? 'Reply posted' : 'Post published')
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

  const insertSnippet = (lang, starter) => {
    setEmbedOpen(false)
    const { selectionStart: from, selectionEnd: to } = box.current
    const before = text.slice(0, from)
    const selected = text.slice(from, to) || starter
    const open = `${before && !before.endsWith('\n') ? '\n' : ''}\`\`\`${lang}\n`
    setText(`${before}${open}${selected}\n\`\`\`\n${text.slice(to)}`)
    const at = from + open.length
    requestAnimationFrame(() => {
      box.current.focus()
      box.current.setSelectionRange(at, at + selected.length)
    })
  }

  const insertPlaceholder = (hintUrl) => {
    setEmbedOpen(false)
    const prefix = text && !text.endsWith(' ') && !text.endsWith('\n') ? '\n' : ''
    setText(`${text}${prefix}${hintUrl}`)
    requestAnimationFrame(() => box.current.focus())
  }

  return (
    <motion.form layout transition={SNAP} className="cm-composer" onSubmit={submit}>
      <Avatar user={user} />
      <div className="cm-composer__in">
        {scopedEvent && !replyTo && (
          <div className="cm-composer__scope">
            <span>Posting to <b>#{scopedEvent}</b> hub</span>
            {!eventSlug && <button type="button" onClick={() => setScopedEvent('')} aria-label="Remove event hub"><X size={13} /></button>}
          </div>
        )}
        <div className="cm-mentionanchor">
          <textarea
            ref={box}
            value={text}
            onChange={(e) => { setText(e.target.value); mention.inspect(e.target.value, e.target.selectionStart) }}
            onClick={(e) => mention.inspect(e.target.value, e.target.selectionStart)}
            onPaste={onPaste}
            onKeyDown={(e) => {
              if (mention.onKeyDown(e)) return
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit()
            }}
            placeholder={replyTo ? 'Write a reply (use @ to mention)' : HINTS[kind]}
            aria-label={replyTo ? 'Your reply' : 'Your post'}
            rows={Math.min(14, Math.max(replyTo ? 2 : 3, text.split('\n').length))}
          />
          <MentionPopover mention={mention} />
        </div>

        <AnimatePresence initial={false}>
          {!replyTo && kind === 'shipped' && (
            <motion.div
              key="tpl-shipped"
              initial={{ opacity: 0, scale: 0.98, y: -4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: -4 }}
              transition={SNAP}
              className="cm-tpl"
              aria-label="Shipped proof details"
            >
              <div className="cm-tpl__grid">
                <label className="cm-tpl__field">
                  <Globe size={14} aria-hidden="true" />
                  <input type="url" value={demoUrl} onChange={(e) => setDemoUrl(e.target.value)} placeholder="Live demo URL" />
                </label>
                <label className="cm-tpl__field">
                  <GitBranch size={14} aria-hidden="true" />
                  <input type="url" value={repoUrl} onChange={(e) => setRepoUrl(e.target.value)} placeholder="GitHub PR, commit, repo, or npm URL" />
                </label>
              </div>
              {repoLoading && <p className="cm-meta">Verifying proof…</p>}
              {proofPreview && (
                <div className="cm-proof cm-proof--preview">
                  <ShieldCheck size={14} aria-hidden="true" />
                  <b>{proofPreview.repo}</b>
                  <span className="cm-proof__label">{proofPreview.label}</span>
                  {(proofPreview.additions > 0 || proofPreview.deletions > 0) && (
                    <span className="cm-proof__diff">
                      <em className="is-add">+{proofPreview.additions}</em>
                      <em className="is-del">-{proofPreview.deletions}</em>
                    </span>
                  )}
                  {proofPreview.status && <span className="cm-meta">{proofPreview.status}</span>}
                </div>
              )}
              {!proofPreview && repoPreview && (
                <div className="cm-repo cm-repo--preview">
                  <GitBranch size={14} aria-hidden="true" />
                  <b>{repoPreview.repo}</b>
                  <span className="cm-repo__stars"><Star size={12} aria-hidden="true" /> {repoPreview.label}</span>
                </div>
              )}
              <div className="cm-tpl__stack">
                <div className="cm-tpl__chips">
                  {techStack.map((s) => (
                    <button key={s} type="button" className="cm-chip is-on" onClick={() => toggleStack(s)}>
                      {s} <X size={12} aria-hidden="true" />
                    </button>
                  ))}
                  {techStack.length < 6 && (
                    <span className="cm-stackadd">
                      <input
                        value={stackInput}
                        onChange={(e) => setStackInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ',') {
                            e.preventDefault()
                            toggleStack(stackInput)
                            setStackInput('')
                          }
                        }}
                        placeholder="Add tech (Enter)"
                        aria-label="Add tech stack tag"
                      />
                      {stackInput.trim() && (
                        <button type="button" onClick={() => { toggleStack(stackInput); setStackInput('') }} aria-label="Add tag"><Plus size={13} /></button>
                      )}
                    </span>
                  )}
                </div>
                <div className="cm-tpl__presets">
                  {STACK_PRESETS.filter((s) => !techStack.includes(s)).slice(0, 5).map((s) => (
                    <button key={s} type="button" className="cm-chip" onClick={() => toggleStack(s)}>+ {s}</button>
                  ))}
                </div>
              </div>
              <label className="cm-tpl__field">
                <FolderGit2 size={14} aria-hidden="true" />
                <input value={project} onChange={(e) => setProject(e.target.value)} maxLength={40} placeholder="Attach to build log (e.g. ZeroCarbon)" />
              </label>
            </motion.div>
          )}

          {!replyTo && kind === 'team' && (
            <motion.div
              key="tpl-team"
              initial={{ opacity: 0, scale: 0.98, y: -4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: -4 }}
              transition={SNAP}
              className="cm-tpl"
              aria-label="Squad requirements"
            >
              <div className="cm-tpl__chips">
                {ROLE_CHIPS.map((role) => (
                  <button key={role} type="button" className={`cm-chip ${roles.includes(role) ? 'is-on' : ''}`} aria-pressed={roles.includes(role)} onClick={() => toggleRole(role)}>
                    {role}
                  </button>
                ))}
              </div>
              <div className="cm-tpl__grid">
                <label className="cm-tpl__field">
                  <input value={timeline} onChange={(e) => setTimeline(e.target.value)} maxLength={40} placeholder="Timeline (e.g. Jan 1–7)" />
                </label>
                {!eventSlug && (
                  <div className="cm-tpl__select">
                    <Select
                      compact
                      value={scopedEvent}
                      aria-label="Link event"
                      placeholder="Any event"
                      options={[{ value: '', label: 'Any event' }, { value: 'appstorm', label: 'AppStorm (Jan 1–7)' }]}
                      onChange={(e) => setScopedEvent(e.target.value)}
                    />
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {!replyTo && kind === 'question' && (
            <motion.div
              key="tpl-question"
              initial={{ opacity: 0, scale: 0.98, y: -4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: -4 }}
              transition={SNAP}
              className="cm-tpl"
              aria-label="Question bounty options"
            >
              <div className="cm-tpl__chips">
                <span className="cm-meta">XP bounty:</span>
                {BOUNTIES.map((amt) => (
                  <button key={amt} type="button" className={`cm-chip ${bounty === amt ? 'is-on' : ''}`} aria-pressed={bounty === amt} onClick={() => setBounty(amt)}>
                    {amt === 0 ? 'Default (25)' : `${amt} XP`}
                  </button>
                ))}
                <button type="button" className={`cm-chip ${pairOffer ? 'is-on' : ''}`} aria-pressed={pairOffer} onClick={() => setPairOffer((v) => !v)}>
                  Pair for 15m
                </button>
              </div>
              <p className="cm-tpl__tip">
                <CheckCircle2 size={14} aria-hidden="true" />
                Marking a reply as <b>Solved</b> pins it and awards the solver a verified <b>Debugger</b> badge.
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {!replyTo && (postTags.length > 0 || collaborators.length > 0 || taggedPeople.length > 0) && (
          <div className="cm-compose-summary">
            {collaborators.map((h) => (
              <button key={`c-${h}`} type="button" className="cm-chip is-on" onClick={() => setCollaborators((v) => v.filter((x) => x !== h))}>
                <Users size={11} aria-hidden="true" /> with @{h} <X size={11} aria-hidden="true" />
              </button>
            ))}
            {taggedPeople.map((h) => (
              <button key={`t-${h}`} type="button" className="cm-chip is-on" onClick={() => setTaggedPeople((v) => v.filter((x) => x !== h))}>
                <Tag size={11} aria-hidden="true" /> @{h} <X size={11} aria-hidden="true" />
              </button>
            ))}
            {postTags.map((t) => (
              <button key={`g-${t}`} type="button" className="cm-chip" onClick={() => togglePostTag(t)}>
                #{t} <X size={11} aria-hidden="true" />
              </button>
            ))}
          </div>
        )}

        <AnimatePresence initial={false}>
          {!replyTo && metaOpen === 'tags' && (
            <motion.div key="meta-tags" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={SNAP} className="cm-tpl">
              <div className="cm-tpl__chips">
                {postTags.length < 8 && (
                  <span className="cm-stackadd">
                    <input
                      autoFocus
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ',') {
                          e.preventDefault()
                          togglePostTag(tagInput)
                          setTagInput('')
                        }
                      }}
                      placeholder="Add post tag (Enter)"
                      aria-label="Add post tag"
                    />
                    {tagInput.trim() && (
                      <button type="button" onClick={() => { togglePostTag(tagInput); setTagInput('') }} aria-label="Add tag"><Plus size={13} /></button>
                    )}
                  </span>
                )}
              </div>
              <div className="cm-tpl__presets">
                {TAG_PRESETS.filter((t) => !postTags.includes(t)).map((t) => (
                  <button key={t} type="button" className="cm-chip" onClick={() => togglePostTag(t)}>#{t}</button>
                ))}
              </div>
            </motion.div>
          )}
          {!replyTo && metaOpen === 'collab' && (
            <motion.div key="meta-collab" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={SNAP} className="cm-tpl">
              <span className="cm-meta">Add co-authors / collaborators (appears on their profile too)</span>
              <PeopleTagPicker label="Add collaborator" placeholder="Search @handle or @stackfolk…" value={collaborators} onChange={setCollaborators} max={5} excludeHandle={user?.handle} />
            </motion.div>
          )}
          {!replyTo && metaOpen === 'people' && (
            <motion.div key="meta-people" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={SNAP} className="cm-tpl">
              <span className="cm-meta">Tag people or @stackfolk in this post</span>
              <PeopleTagPicker label="Tag people" placeholder="Search @handle or @stackfolk…" value={taggedPeople} onChange={setTaggedPeople} max={8} excludeHandle={user?.handle} />
            </motion.div>
          )}
        </AnimatePresence>

        {!replyTo && liveUrl && !photo && (
          <div className="cm-composer__preview">
            <LinkPreviewCard url={liveUrl} />
            <button type="button" className="cm-preview__x" onClick={() => setDismissedUrl(liveUrl)} aria-label="Remove preview"><X size={14} aria-hidden="true" /></button>
          </div>
        )}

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
          <div className="cm-menu" ref={embedRef}>
            <button type="button" className="cm-act" onClick={() => setEmbedOpen((v) => !v)} aria-expanded={embedOpen} aria-label="Insert code or embed" title="Rich developer embeds">
              <Code size={18} aria-hidden="true" />
            </button>
            {embedOpen && (
              <div className="cm-menu__list cm-embedmenu">
                <button type="button" onClick={() => insertSnippet('', '// code here')}><Code size={15} /> Code block</button>
                <button type="button" onClick={() => insertSnippet('diff', '- const oldVal = 1\n+ const newVal = 2')}><GitCompare size={15} /> Before / after diff</button>
                <button type="button" onClick={() => insertSnippet('terminal', '$ npm run build\n✓ built in 1.2s')}><Terminal size={15} /> Terminal output</button>
                <button type="button" onClick={() => insertPlaceholder('https://www.figma.com/design/')}><Layers size={15} /> Figma link</button>
                <button type="button" onClick={() => insertPlaceholder('https://www.loom.com/share/')}><Video size={15} /> Loom video</button>
                <button type="button" onClick={() => insertPlaceholder('https://gist.github.com/')}><GitBranch size={15} /> GitHub Gist</button>
              </div>
            )}
          </div>
          {!replyTo && (
            <>
              <button type="button" className={`cm-act ${metaOpen === 'tags' || postTags.length ? 'is-active' : ''}`} title="Add post tags" aria-label="Add post tags" aria-pressed={metaOpen === 'tags'} onClick={() => setMetaOpen((v) => (v === 'tags' ? '' : 'tags'))}>
                <Hash size={17} aria-hidden="true" />
              </button>
              <button type="button" className={`cm-act ${metaOpen === 'collab' || collaborators.length ? 'is-active' : ''}`} title="Add collaborator" aria-label="Add collaborator" aria-pressed={metaOpen === 'collab'} onClick={() => setMetaOpen((v) => (v === 'collab' ? '' : 'collab'))}>
                <UserPlus size={17} aria-hidden="true" />
              </button>
              <button type="button" className={`cm-act ${metaOpen === 'people' || taggedPeople.length ? 'is-active' : ''}`} title="Tag people" aria-label="Tag people" aria-pressed={metaOpen === 'people'} onClick={() => setMetaOpen((v) => (v === 'people' ? '' : 'people'))}>
                <Tag size={16} aria-hidden="true" />
              </button>
            </>
          )}
          {!replyTo && Object.entries(KINDS).map(([id, label]) => (
            <button key={id} type="button" className={`cm-kind cm-kind--${id} cm-kind--pick`} aria-pressed={kind === id} onClick={() => setKind(kind === id ? '' : id)}>{label}</button>
          ))}
          <span className={`cm-count ${left < 0 ? 'is-over' : ''}`}>{left < 100 ? left : ''}</span>
          <motion.button whileTap={{ scale: 0.97 }} type="submit" className="btn btn--accent btn--sm cm-postbtn" disabled={busy || !ready}>{busy ? 'Posting' : replyTo ? 'Reply' : 'Post'}</motion.button>
        </div>
      </div>
    </motion.form>
  )
}
