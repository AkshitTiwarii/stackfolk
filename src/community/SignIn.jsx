/* eslint-disable react/prop-types */
import { useContext, useState } from 'react'
import { BadgeCheck, CalendarDays, Gift, MapPin } from 'lucide-react'
import { useSettings } from '../hooks/useContent'
import { refreshSession, setSession } from '../hooks/useSession'
import { api } from '../lib/api'
import PlaceFields from '../components/PlaceFields'
import { CareerFields } from './Career'
import GoogleButton from './Google'
import { InterestPicker } from './Interests'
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
  return { form, setForm, error, setError, busy, bind, send }
}

const ACCOUNT = ['name', 'handle', 'email', 'password']

/** A first idea for a username, from someone's name. */
const suggestHandle = (name) => name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 20)

/** The form, with a word about Stackfolk next to it on wide screens. */
function Frame({ children }) {
  return (
    <div className="cm-auth">
      <div className="auth-fields">{children}</div>
      <aside className="cm-auth__side" aria-label="About Stackfolk">
        <img src="/home/builders.webp" alt="" width="768" height="1024" />
        <div>
          <h2>Meet the people who build near you.</h2>
          <ul>
            <li><MapPin size={19} aria-hidden="true" />Find developers, students and founders in your city</li>
            <li><CalendarDays size={19} aria-hidden="true" />Join events, or host your own community</li>
            <li><Gift size={19} aria-hidden="true" />Earn coins at events and spend them in the shop</li>
          </ul>
        </div>
      </aside>
    </div>
  )
}

export default function SignIn({ join, returnTo }) {
  const navigate = useContext(Navigate)
  const { mailto } = useSettings()
  const { form, setForm, error, setError, busy, bind, send } = useForm({ name: '', handle: '', email: '', password: '', website: '', role: '', org: '', title: '', year: '', country: '', city: '', interests: [], usePhoto: true })
  const [step, setStep] = useState(1) // signing up has two

  // After Google: what is still needed ('details' or 'password'), with Google's token
  const [google, setGoogle] = useState(null)

  const enter = (user) => {
    forgetAll()
    setSession({ user, unread: 0, messages: 0 })
    refreshSession() // the numbers of new notifications and messages
    navigate(returnTo)
  }
  const askGoogle = async (credential, more) => {
    const answer = await api('/google', { method: 'POST', body: { credential, ...more } }).catch((err) => {
      if (err.field === 'credential') setGoogle(null) // back to the button
      throw err
    })
    if (answer.user) return enter(answer.user)
    setGoogle({ credential, next: answer.next, email: answer.email, name: answer.name, picture: answer.picture })
    setForm((f) => ({ ...f, password: '', ...(answer.next === 'details' && { name: f.name || answer.name, handle: f.handle || suggestHandle(answer.name) }) }))
  }
  const onGoogle = (credential) => send(() => askGoogle(credential))({ preventDefault() {} })
  const startOver = () => {
    setGoogle(null)
    setError(null)
  }

  const submit = send(async () => {
    if (google) {
      const { password, email, ...details } = form // eslint-disable-line no-unused-vars
      return askGoogle(google.credential, google.next === 'password' ? { password } : details)
    }
    if (join && step === 1) {
      setStep(2)
      window.scrollTo({ top: 0, behavior: 'instant' })
      return
    }
    const { user } = await api(join ? '/signup' : '/signin', { method: 'POST', body: form }).catch((err) => {
      if (join && ACCOUNT.includes(err.field)) setStep(1) // that field is on the first page
      throw err
    })
    enter(user)
  })

  const smallPrint = <p className="cm-form__small">Your email stays private. Your name, username, study or work and posts are public.</p>
  const who = (
    <>
      <label>Name<input {...bind('name')} required minLength={2} maxLength={60} autoComplete="name" /></label>
      <label>Username
        <span className="cm-at"><input {...bind('handle')} required minLength={3} maxLength={20} pattern="[A-Za-z0-9_]+" title="Letters, numbers and underscores" autoCapitalize="none" autoComplete="username" spellCheck={false} /></span>
      </label>
    </>
  )
  const career = (
    <>
      <CareerFields form={form} setForm={setForm} bind={bind} invalid={error?.field} />
      <div className="cm-form__row"><PlaceFields country={form.country} city={form.city} invalid={error?.field} idPrefix="join" onChange={(p) => setForm((f) => ({ ...f, ...p }))} /></div>
      <p className="cm-form__small">Country and city are optional. If you add them, they show on your profile and list you under Builders.</p>
      <InterestPicker value={form.interests} onChange={(interests) => setForm((f) => ({ ...f, interests }))} />
    </>
  )

  if (google) {
    const fresh = google.next === 'details'
    return (
      <Frame>
        <form onSubmit={submit} className="cm-form" key={google.next}>
          <h1>{fresh ? 'Complete your profile' : 'Connect Google'}</h1>
          <p>{fresh ? 'One last step, then you are in.' : 'You already have a Stackfolk account with this email. Enter its password once, and from then on you can use Google.'}</p>
          <div className="cm-from">
            {google.picture && <img src={google.picture} alt="" width="44" height="44" referrerPolicy="no-referrer" onError={(e) => { e.target.hidden = true }} />}
            <span>{google.name && <b>{google.name}</b>}<span>{google.email}</span></span>
            <small><BadgeCheck size={16} aria-hidden="true" />From Google</small>
          </div>
          {fresh && google.picture && <label className="cm-check"><input type="checkbox" checked={form.usePhoto} onChange={(e) => setForm((f) => ({ ...f, usePhoto: e.target.checked }))} /> Use my Google photo on my profile</label>}
          {fresh ? <>{who}{career}</> : (
            <>
              <input type="email" value={google.email} readOnly hidden autoComplete="username" />
              <label>Password<input {...bind('password')} type="password" required maxLength={200} autoComplete="current-password" autoFocus /></label>
            </>
          )}
          {error && <p className="cm-error" role="alert">{error.message}</p>}
          <button type="submit" className="btn btn--accent" disabled={busy}>{busy ? 'One moment' : fresh ? 'Create account' : 'Connect and sign in'}</button>
          <button type="button" className="cm-textbtn" onClick={startOver}>Use another account</button>
          {fresh ? smallPrint : <p className="cm-form__small">Forgot your password? <a href={mailto('I forgot my password')}>Write to us</a> and we will help.</p>}
        </form>
      </Frame>
    )
  }

  return (
    <Frame>
      <form onSubmit={submit} className="cm-form">
        <h1>{!join ? 'Welcome back' : step === 1 ? 'Create your account' : 'What do you do?'}</h1>
        {join && <div className="signup-steps" aria-label="Sign-up progress"><span aria-current={step === 1 ? "step" : undefined}>01 Account</span><span aria-current={step === 2 ? "step" : undefined}>02 Your profile</span></div>}
        {(!join || step === 1) && <GoogleButton onCredential={onGoogle} after={<p className="cm-or">or with your email</p>} />}
        {join && step === 1 && who}
        {(!join || step === 1) && <><label>Email<input {...bind('email')} type="email" required maxLength={254} autoComplete="email" /></label>
        <label>Password<input {...bind('password')} type="password" required minLength={join ? 8 : undefined} maxLength={200} autoComplete={join ? 'new-password' : 'current-password'} />
          {join && <small>At least 8 characters</small>}
        </label></>}
        {join && step === 2 && career}
        <label className="cm-trap" aria-hidden="true">Website<input {...bind('website')} tabIndex={-1} autoComplete="off" /></label>
        {error && <p className="cm-error" role="alert">{error.message}</p>}
        <button type="submit" className="btn btn--accent" disabled={busy}>{busy ? 'One moment' : !join ? 'Sign in' : step === 1 ? 'Next' : 'Create account'}</button>
        {step === 2 && <button type="button" className="cm-textbtn" onClick={() => setStep(1)}>Back</button>}
        <p className="cm-form__small">
          {join ? <>Already have an account? <Link to="/login">Sign in</Link></> : <>New here? <Link to="/join">Create an account</Link></>}
        </p>
        {join
          ? smallPrint
          : <p className="cm-form__small">Forgot your password? <a href={mailto('I forgot my password')}>Write to us</a> and we will help.</p>}
      </form>
    </Frame>
  )
}
