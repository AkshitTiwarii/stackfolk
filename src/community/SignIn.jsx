/* eslint-disable react/prop-types */
import { useContext, useState } from 'react'
import { useSettings } from '../hooks/useContent'
import { refreshSession, setSession } from '../hooks/useSession'
import { api } from '../lib/api'
import PlaceFields from '../components/PlaceFields'
import { CareerFields } from './Career'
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

const ACCOUNT = ['name', 'handle', 'email', 'password']

export default function SignIn({ join, returnTo }) {
  const navigate = useContext(Navigate)
  const { mailto } = useSettings()
  const { form, setForm, error, busy, bind, send } = useForm({ name: '', handle: '', email: '', password: '', website: '', role: '', org: '', title: '', year: '', country: '', city: '' })
  const [step, setStep] = useState(1) // signing up has two

  const submit = send(async () => {
    if (join && step === 1) return setStep(2)
    const { user } = await api(join ? '/signup' : '/signin', { method: 'POST', body: form }).catch((err) => {
      if (join && ACCOUNT.includes(err.field)) setStep(1) // that field is on the first page
      throw err
    })
    forgetAll()
    setSession({ user, unread: 0, messages: 0 })
    refreshSession() // the numbers of new notifications and messages
    navigate(returnTo)
  })

  return (
    <div className="cm-sign">
      <form onSubmit={submit} className="cm-form">
        <h1>{!join ? 'Sign in' : step === 1 ? 'Create your account' : 'What do you do?'}</h1>
        {join && <p>Step {step} of 2</p>}
        {join && step === 1 && (
          <>
            <label>Name<input {...bind('name')} required minLength={2} maxLength={60} autoComplete="name" /></label>
            <label>Username
              <span className="cm-at"><input {...bind('handle')} required minLength={3} maxLength={20} pattern="[A-Za-z0-9_]+" title="Letters, numbers and underscores" autoCapitalize="none" autoComplete="username" spellCheck={false} /></span>
            </label>
          </>
        )}
        {(!join || step === 1) && <><label>Email<input {...bind('email')} type="email" required maxLength={254} autoComplete="email" /></label>
        <label>Password<input {...bind('password')} type="password" required minLength={join ? 8 : undefined} maxLength={200} autoComplete={join ? 'new-password' : 'current-password'} />
          {join && <small>At least 8 characters</small>}
        </label></>}
        {join && step === 2 && (
          <>
            <CareerFields form={form} setForm={setForm} bind={bind} invalid={error?.field} />
            <div className="cm-form__row"><PlaceFields country={form.country} city={form.city} invalid={error?.field} idPrefix="join" onChange={(p) => setForm((f) => ({ ...f, ...p }))} /></div>
            <p className="cm-form__small">Country and city are optional. If you add them, they show on your profile and list you under Builders.</p>
          </>
        )}
        <label className="cm-trap" aria-hidden="true">Website<input {...bind('website')} tabIndex={-1} autoComplete="off" /></label>
        {error && <p className="cm-error" role="alert">{error.message}</p>}
        <button type="submit" className="btn btn--accent" disabled={busy}>{busy ? 'One moment' : !join ? 'Sign in' : step === 1 ? 'Next' : 'Create account'}</button>
        {step === 2 && <button type="button" className="cm-textbtn" onClick={() => setStep(1)}>Back</button>}
        <p className="cm-form__small">
          {join ? <>Already have an account? <Link to="/login">Sign in</Link></> : <>New here? <Link to="/join">Create an account</Link></>}
        </p>
        {join
          ? <p className="cm-form__small">Your email stays private. Your name, username, study or work and posts are public.</p>
          : <p className="cm-form__small">Forgot your password? <a href={mailto('I forgot my password')}>Write to us</a> and we will help.</p>}
      </form>
    </div>
  )
}
