/* eslint-disable react/prop-types */
import { useEffect, useState } from 'react'
import { FolderGit2 } from 'lucide-react'
import { api } from '../lib/api'
import { Head } from './Pages'
import PostCard from './PostCard'
import { keep, useStore } from './store'

/** Live Build Log: vertical timeline of every WIP screenshot, diff, bug fix, and release for a project. */
export default function ProjectLog({ handle, slug }) {
  useStore()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    setError('')
    api(`/projects/${handle}?slug=${encodeURIComponent(slug)}`).then(
      (res) => {
        if (!alive) return
        keep(res.entries || [])
        setData(res)
      },
      (err) => alive && setError(err.message),
    )
    return () => { alive = false }
  }, [handle, slug])

  return (
    <div className="cm-buildlog">
      <Head title={data?.name || slug} back={`/u/${handle}`} />
      <div className="cm-buildlog__meta">
        <FolderGit2 size={16} aria-hidden="true" />
        <span>Live build log by <b>@{handle}</b></span>
        {data && <span className="cm-meta">{data.entries.length} {data.entries.length === 1 ? 'entry' : 'entries'}</span>}
      </div>
      {error && <p className="cm-error" role="alert">{error}</p>}
      {data && !data.entries.length && <p className="cm-empty">No updates attached to this project yet.</p>}
      {data?.entries.length > 0 && (
        <ol className="cm-buildlog__list">
          {data.entries.map((p) => (
            <li key={p.id}>
              <span className="cm-buildlog__dot" aria-hidden="true" />
              <PostCard post={p} inThread />
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
