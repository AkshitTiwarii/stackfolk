/* eslint-disable react/prop-types */
import { useEffect, useState } from 'react'
import { Check, Copy, ExternalLink, GitCompare, Layers, Terminal, Video } from 'lucide-react'
import { api } from '../lib/api'
import Link from './Link'
import Tick, { officialTier } from './Tick'

const KEYWORDS = new Set(
  ('as async await break case catch class const continue def default defer del do elif else enum except export extends false finally fn for from func ' +
  'function go if impl implements import in interface is lambda let map match mod mut new nil none None not null or package pass private pub public raise range return ' +
  'select self SELECT FROM WHERE INSERT UPDATE static struct super switch this throw trait true True False try type typeof undefined use var void while with yield').split(' '),
)
const CODE = /(\/\/.*|(?:^|(?<=\s))#(?!include|define|\[).*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|(\b\d[\w.]*\b)|([A-Za-z_$][\w$]*)/gm

function highlight(code) {
  const out = []
  let last = 0
  for (const m of code.matchAll(CODE)) {
    const kind = m[1] ? 'comment' : m[2] ? 'string' : m[3] ? 'number' : KEYWORDS.has(m[4]) ? 'key' : code[m.index + m[0].length] === '(' ? 'call' : ''
    if (!kind) continue
    out.push(code.slice(last, m.index), <span key={m.index} className={`cm-code__${kind}`}>{m[0]}</span>)
    last = m.index + m[0].length
  }
  return [...out, code.slice(last)]
}

export function CopyButton({ text, label }) {
  const [done, setDone] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setDone(true)
      setTimeout(() => setDone(false), 1500)
    } catch {
      // The browser did not allow it. The text can still be selected by hand.
    }
  }
  return (
    <button type="button" className="cm-copy" onClick={copy} aria-label={label}>
      {done ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}{done ? 'Copied' : 'Copy'}
    </button>
  )
}

function DiffBlock({ text }) {
  const lines = text.split('\n')
  return (
    <figure className="cm-code cm-code--diff">
      <figcaption>
        <span className="cm-code__label"><GitCompare size={13} aria-hidden="true" /> diff</span>
        <CopyButton text={text} label="Copy diff" />
      </figcaption>
      <pre tabIndex={0}>
        <code>
          {lines.map((line, i) => {
            const cls = line.startsWith('+') && !line.startsWith('+++')
              ? 'is-add'
              : line.startsWith('-') && !line.startsWith('---')
                ? 'is-del'
                : line.startsWith('@@')
                  ? 'is-hunk'
                  : ''
            return <span key={i} className={`cm-diffline ${cls}`}>{line || ' '}</span>
          })}
        </code>
      </pre>
    </figure>
  )
}

function TerminalBlock({ text }) {
  const lines = text.split('\n')
  return (
    <figure className="cm-code cm-code--term">
      <figcaption>
        <span className="cm-term__chrome">
          <i aria-hidden="true" /><i aria-hidden="true" /><i aria-hidden="true" />
          <Terminal size={12} aria-hidden="true" /> terminal
        </span>
        <CopyButton text={text} label="Copy command output" />
      </figcaption>
      <pre tabIndex={0}>
        <code>
          {lines.map((line, i) => {
            const isCmd = line.startsWith('$ ') || line.startsWith('> ')
            return <span key={i} className={isCmd ? 'cm-term__cmd' : undefined}>{line}{i < lines.length - 1 ? '\n' : ''}</span>
          })}
        </code>
      </pre>
    </figure>
  )
}

function CodeBlock({ raw }) {
  const inner = raw.replace(/^```/, '').replace(/```$/, '')
  const [, lang, code] = inner.match(/^([\w+#.-]{0,15})[ \t]*\n([\s\S]*)$/) || [null, '', inner]
  const text = code.replace(/^\n+|\s+$/g, '')
  if (!text) return null
  const low = lang.toLowerCase()
  if (low === 'diff' || low === 'patch') return <DiffBlock text={text} />
  if (['terminal', 'term', 'sh', 'shell', 'console', 'output'].includes(low)) return <TerminalBlock text={text} />
  return (
    <figure className="cm-code">
      <figcaption><span>{lang || 'code'}</span><CopyButton text={text} label="Copy code" /></figcaption>
      <pre tabIndex={0}><code>{highlight(text)}</code></pre>
    </figure>
  )
}

export function detectEmbed(url) {
  try {
    const u = new URL(url)
    const host = u.hostname.replace(/^www\./, '')
    if (host === 'figma.com' && /^\/(file|design|proto)\//.test(u.pathname)) {
      return {
        kind: 'figma',
        title: 'Figma Design',
        sub: decodeURIComponent(u.pathname.split('/')[3] || 'Interactive frame').replace(/-/g, ' '),
        url,
        embedUrl: `https://www.figma.com/embed?embed_host=stackfolk&url=${encodeURIComponent(url)}`,
      }
    }
    if (host === 'loom.com' && u.pathname.startsWith('/share/')) {
      const id = u.pathname.split('/share/')[1]?.split('/')[0]
      if (id) {
        return {
          kind: 'loom',
          title: 'Loom Demo Video',
          sub: 'Click to watch inline',
          url,
          embedUrl: `https://www.loom.com/embed/${encodeURIComponent(id)}`,
        }
      }
    }
    if (host === 'gist.github.com' && u.pathname.split('/').filter(Boolean).length >= 2) {
      return {
        kind: 'gist',
        title: 'GitHub Gist',
        sub: u.pathname.replace(/^\//, ''),
        url,
        embedUrl: null,
      }
    }
  } catch {
    return null
  }
  return null
}

function RichEmbedCard({ embed }) {
  const [loaded, setLoaded] = useState(false)
  const Icon = embed.kind === 'figma' ? Layers : embed.kind === 'loom' ? Video : ExternalLink
  return (
    <div className={`cm-embed cm-embed--${embed.kind}`} onClick={(e) => e.stopPropagation()}>
      <div className="cm-embed__bar">
        <Icon size={15} aria-hidden="true" />
        <div className="cm-embed__meta">
          <b>{embed.title}</b>
          <span className="cm-meta">{embed.sub}</span>
        </div>
        {embed.embedUrl && !loaded && (
          <button type="button" className="btn btn--light btn--sm" onClick={() => setLoaded(true)}>
            Preview
          </button>
        )}
        <a href={embed.url} target="_blank" rel="noopener noreferrer nofollow ugc" className="cm-act" aria-label={`Open ${embed.title}`}>
          <ExternalLink size={15} aria-hidden="true" />
        </a>
      </div>
      {loaded && embed.embedUrl && (
        <div className="cm-embed__frame">
          <iframe
            src={embed.embedUrl}
            title={embed.title}
            loading="lazy"
            sandbox="allow-scripts allow-same-origin allow-popups allow-presentation"
            allowFullScreen
          />
        </div>
      )}
    </div>
  )
}

const previewMem = new Map()

export function LinkPreviewCard({ url, initial = null }) {
  const [data, setData] = useState(() => initial || previewMem.get(url) || null)
  const [imgFailed, setImgFailed] = useState(false)

  useEffect(() => {
    setImgFailed(false)
    if (initial) {
      previewMem.set(url, initial)
      setData(initial)
      return
    }
    if (previewMem.has(url)) {
      setData(previewMem.get(url))
      return
    }
    let alive = true
    api(`/link-preview?url=${encodeURIComponent(url)}`).then(
      (res) => {
        const p = res?.preview || null
        if (p) previewMem.set(url, p) // never permanently pin failures/nulls
        if (alive) setData(p)
      },
      () => {},
    )
    return () => { alive = false }
  }, [url, initial])

  if (!data || (!data.title && !data.image)) return null
  const showImg = Boolean(data.image && !imgFailed)
  return (
    <a
      href={data.url || url}
      target="_blank"
      rel="noopener noreferrer nofollow ugc"
      className={`cm-linkcard ${showImg ? 'has-image' : ''}`}
      onClick={(e) => e.stopPropagation()}
    >
      {showImg && (
        <div className="cm-linkcard__media">
          <img src={data.image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setImgFailed(true)} />
          <span className="cm-linkcard__domain">{data.domain}</span>
        </div>
      )}
      <div className="cm-linkcard__body">
        {!showImg && <span className="cm-linkcard__site">{data.site || data.domain}</span>}
        {data.title && <b>{data.title}</b>}
        {data.description && <p>{data.description}</p>}
      </div>
    </a>
  )
}

// The same rules as tagShape and mentionShape in backend/api/community.go
const INLINE = /(`[^`\n]+`)|(https?:\/\/[^\s<>"]+)|(?<![\p{L}\p{N}_&/#])#([\p{L}\p{M}\p{N}_]{2,30})|(?<![\w@/.])@(\w{3,20})/giu

function inline(text, embeds, plainUrls) {
  const out = []
  let last = 0
  for (const m of text.matchAll(INLINE)) {
    let shown = m[0]
    if (m[2]) shown = shown.replace(/[.,;:!?)\]}'*]+$/, '')
    out.push(text.slice(last, m.index))
    last = m.index + shown.length
    const key = m.index
    if (m[1]) out.push(<code key={key} className="cm-inline">{shown.slice(1, -1)}</code>)
    else if (m[2]) {
      const emb = detectEmbed(shown)
      if (emb && embeds.length < 2 && !embeds.some((e) => e.url === emb.url)) embeds.push(emb)
      else if (!emb && !plainUrls.includes(shown)) plainUrls.push(shown)
      const short = shown.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '')
      out.push(<a key={key} href={shown} target="_blank" rel="noopener noreferrer nofollow ugc">{short.length > 42 ? `${short.slice(0, 40)}…` : short}</a>)
    } else if (m[3]) out.push(<Link key={key} to={`/tag/${encodeURIComponent(m[3].toLowerCase())}`}>{shown}</Link>)
    else {
      const handle = m[4].toLowerCase()
      const official = Boolean(officialTier(handle))
      out.push(
        <Link key={key} to={`/u/${handle}`} className={official ? 'cm-mention cm-mention--official' : 'cm-mention'}>
          {shown}
          {official && <Tick user={handle} size={12} affiliated={false} />}
        </Link>,
      )
    }
  }
  return [...out, text.slice(last)]
}

export default function PostText({ text, preview = null, skipPreview = false }) {
  const embeds = []
  const plainUrls = []
  return (
    <div className="cm-text">
      {text.split(/(```[\s\S]*?(?:```|$))/).map((part, i) => {
        if (part.startsWith('```')) return <CodeBlock key={i} raw={part} />
        const words = part.trim()
        return words && <p key={i}>{inline(words, embeds, plainUrls)}</p>
      })}
      {embeds.map((e) => <RichEmbedCard key={e.url} embed={e} />)}
      {!skipPreview && !embeds.length && (preview?.url || plainUrls[0]) && (
        <LinkPreviewCard url={preview?.url || plainUrls[0]} initial={preview} />
      )}
    </div>
  )
}
