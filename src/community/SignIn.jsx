/* eslint-disable react/prop-types */
import { useContext, useState } from 'react'
import { useSettings } from '../hooks/useContent'
import { refreshSession, setSession } from '../hooks/useSession'
import { api } from '../lib/api'
import Link, { Navigate } from './Link'
import { forgetAll } from './store'

/** Form values, the message for the field that is wrong, and sending. */
export function useForm(initial) {
  const [form, setForm] = useState(initial)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const bind = (name) => ({
    name,
    value: form[name],
    'aria-invalid': error?.field === name || undefined,
    onChange: (e) => {
      setForm((f) => ({ ...f, [name]: e.target.value }))
      setError(null)
    },
  })
  const send = (run) => async (e) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await run()
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }
  return { form, setForm, error, busy, bind, send }
}

export default function SignIn({ join, returnTo }) {
  const navigate = useContext(Navigate)
  const { mailto } = useSettings()
  const { form, error, busy, bind, send } = useForm({ name: '', handle: '', email: '', password: '', website: '' })

  const submit = send(async () => {
    const { user } = await api(join ? '/signup' : '/signin', { method: 'POST', body: form })
    forgetAll()
    setSession({ user, unread: 0, messages: 0 })
    refreshSession() // the numbers of new notifications and messages
    navigate(returnTo)
  })

  return (
    <div className="cm-sign">
      <div className="auth-art">
        <h2>Build something<br /><em>together.</em></h2>
        <img src="/home/builders.webp" alt="" />
      </div>
      <form onSubmit={submit} className="cm-form">
        <h1>{join ? 'Create your account' : 'Sign in'}</h1>
        {join && (
          <>
            <label>Name<input {...bind('name')} required minLength={2} maxLength={60} autoComplete="name" /></label>
            <label>Username
              <span className="cm-at"><input {...bind('handle')} required minLength={3} maxLength={20} pattern="[A-Za-z0-9_]+" title="Letters, numbers and underscores" autoCapitalize="none" autoComplete="username" spellCheck={false} /></span>
            </label>
          </>
        )}
        <label>Email<input {...bind('email')} type="email" required maxLength={254} autoComplete="email" /></label>
        <label>Password<input {...bind('password')} type="password" required minLength={join ? 8 : undefined} maxLength={200} autoComplete={join ? 'new-password' : 'current-password'} />
          {join && <small>At least 8 characters</small>}
        </label>
        <label className="cm-trap" aria-hidden="true">Website<input {...bind('website')} tabIndex={-1} autoComplete="off" /></label>
        {error && <p className="cm-error" role="alert">{error.message}</p>}
        <button type="submit" className="btn btn--accent" disabled={busy}>{busy ? 'One moment' : join ? 'Create account' : 'Sign in'}</button>
        <p className="cm-form__small">
          {join ? <>Already have an account? <Link to="/login">Sign in</Link></> : <>New here? <Link to="/join">Create an account</Link></>}
        </p>
        {join
          ? <p className="cm-form__small">Your email stays private. Your name, username and posts are public.</p>
          : <p className="cm-form__small">Forgot your password? <a href={mailto('I forgot my password')}>Write to us</a> and we will help.</p>}
      </form>
    </div>
  )
}
