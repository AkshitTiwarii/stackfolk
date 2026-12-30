/* eslint-disable react/prop-types */
import { useState } from 'react'
import { ExternalLink, Hammer } from 'lucide-react'
import BrandIcon from '../components/BrandIcon'
import { api } from '../lib/api'
import { confirmDialog } from './Dialog'
import { useForm } from './SignIn'

const EMPTY = { title: '', text: '', team: '', repo: '', demo: '' }

/** What someone built at an event. */
export function ProjectView({ project: p }) {
  return (
    <div className="cm-project">
      <p><Hammer size={15} aria-hidden="true" /><b>{p.title}</b></p>
      {p.text && <p className="cm-project__text">{p.text}</p>}
      {p.team && <p>With {p.team}</p>}
      {(p.repo || p.demo) && (
        <p>
          {p.repo && <a href={p.repo} target="_blank" rel="noopener noreferrer nofollow ugc">{/github\.com/.test(p.repo) && <BrandIcon name="github" size={14} />}Code</a>}
          {p.demo && <a href={p.demo} target="_blank" rel="noopener noreferrer nofollow ugc"><ExternalLink size={14} aria-hidden="true" />Demo</a>}
        </p>
      )}
    </div>
  )
}

export function ProjectEditor({ reg, onSaved }) {
  const [open, setOpen] = useState(false)
  const { form, setForm, error, busy, bind, send } = useForm({ ...EMPTY, ...reg.project })
  const put = async (body) => {
    await api(`/me/registrations/${reg.id}/project`, { method: 'PUT', body })
    setOpen(false)
    onSaved()
  }
  const save = send(() => put(form))
  const remove = send(async () => {
    const ok = await confirmDialog({
      title: `Remove “${reg.project.title}”?`,
      message: 'This clears the project attached to your registration.',
      confirmLabel: 'Remove',
      danger: true,
    })
    if (!ok) return
    await put(EMPTY)
    setForm(EMPTY)
  })
  if (!open) {
    return (
      <>
        {reg.project && <ProjectView project={reg.project} />}
        <button type="button" className="cm-textbtn" onClick={() => setOpen(true)}>{reg.project ? 'Edit project' : 'Add what you built'}</button>
      </>
    )
  }
  return (
    <form className="cm-form cm-project__form" onSubmit={save}>
      <label>Project<input {...bind('title')} required minLength={2} maxLength={100} /></label>
      <label>What it does<textarea {...bind('text')} rows={3} maxLength={1000} /></label>
      <label>Team<input {...bind('team')} maxLength={200} placeholder="Names of your teammates" /></label>
      <label>Code<input {...bind('repo')} type="url" maxLength={300} placeholder="https://github.com/" /></label>
      <label>Demo<input {...bind('demo')} type="url" maxLength={300} placeholder="https://" /></label>
      {error && <p className="cm-error" role="alert">{error.message}</p>}
      <div className="cm-form__end">
        <button type="submit" className="btn btn--dark btn--sm" disabled={busy}>{busy ? 'Saving' : 'Save project'}</button>
        <button type="button" className="cm-textbtn" onClick={() => setOpen(false)}>Cancel</button>
        {reg.project && <button type="button" className="cm-textbtn" onClick={remove}>Remove</button>}
      </div>
    </form>
  )
}
