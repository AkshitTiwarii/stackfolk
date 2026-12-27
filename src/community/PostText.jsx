/* eslint-disable react/prop-types */
import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import Link from './Link'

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

function CodeBlock({ raw }) {
  const inner = raw.replace(/^```/, '').replace(/```$/, '')
  const [, lang, code] = inner.match(/^([\w+#.-]{0,15})[ \t]*\n([\s\S]*)$/) || [null, '', inner]
  const text = code.replace(/^\n+|\s+$/g, '')
  if (!text) return null
  return (
    <figure className="cm-code">
      <figcaption><span>{lang || 'code'}</span><CopyButton text={text} label="Copy code" /></figcaption>
      <pre tabIndex={0}><code>{highlight(text)}</code></pre>
    </figure>
  )
}

// The same rules as tagShape and mentionShape in backend/api/community.go
const INLINE = /(`[^`\n]+`)|(https?:\/\/[^\s<>"]+)|(?<![\p{L}\p{N}_&/#])#([\p{L}\p{M}\p{N}_]{2,30})|(?<![\w@/.])@(\w{3,20})/giu

function inline(text) {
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
      const short = shown.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '')
      out.push(<a key={key} href={shown} target="_blank" rel="noopener noreferrer nofollow ugc">{short.length > 42 ? `${short.slice(0, 40)}…` : short}</a>)
    } else if (m[3]) out.push(<Link key={key} to={`/tag/${encodeURIComponent(m[3].toLowerCase())}`}>{shown}</Link>)
    else out.push(<Link key={key} to={`/u/${m[4].toLowerCase()}`}>{shown}</Link>)
  }
  return [...out, text.slice(last)]
}

export default function PostText({ text }) {
  return (
    <div className="cm-text">
      {text.split(/(```[\s\S]*?(?:```|$))/).map((part, i) => {
        if (part.startsWith('```')) return <CodeBlock key={i} raw={part} />
        const words = part.trim()
        return words && <p key={i}>{inline(words)}</p>
      })}
    </div>
  )
}
