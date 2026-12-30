/* eslint-disable react/prop-types */
import { useCallback, useContext, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { ImagePlus, MapPin, CalendarDays } from 'lucide-react'
import { eventPlace } from '../data/events'
import { setSession } from '../hooks/useSession'
import { api, fitImage, shrinkImage } from '../lib/api'
import { ROLES } from '../lib/badges'
import { countryName } from '../lib/places'
import PlaceFields from '../components/PlaceFields'
import Avatar from './Avatar'
import { EntriesEditor } from './Career'
import { confirmDialog } from './Dialog'
import { MyCommunities } from './Hub'
import Link, { Navigate } from './Link'
import { Head } from './Pages'
import { CopyButton } from './PostText'
import { ProjectEditor } from './Project'
import { MyRewards } from './Rewards'
import Select from './Select'
import { useForm } from './SignIn'
import GoogleButton from './Google'
import { InterestPicker } from './Interests'
import Streak, { useActivity } from './Streak'
import { forgetAll } from './store'

const STATUS = { confirmed: 'Confirmed', pending: 'Waiting for approval', rejected: 'Not accepted', cancelled: 'Cancelled' }

function Pass({ reg, onChanged }) {
  const [error, setError] = useState('')
  const active = !reg.over && !reg.checkedIn && (reg.status === 'confirmed' || reg.status === 'pending')
  const cancel = async () => {
    const ok = await confirmDialog({
      title: 'Cancel registration?',
      message: `Your seat for ${reg.event} goes to someone else.`,
      confirmLabel: 'Cancel seat',
      danger: true,
    })
    if (!ok) return
    try {
      await api(`/me/registrations/${reg.id}/cancel`, { method: 'POST' })
      toast.success('Registration cancelled')
      onChanged()
    } catch (err) {
      setError(err.message)
    }
  }
  return (
    <li className={`cm-pass ${active ? '' : 'is-off'}`}>
      <div className="cm-pass__info">
        <h3>{reg.page ? <Link to={reg.page}>{reg.event}</Link> : reg.event}</h3>
        <p>{reg.date && <span><CalendarDays size={15} aria-hidden="true" />{reg.date}</span>}{eventPlace(reg, true) && <span><MapPin size={15} aria-hidden="true" />{eventPlace(reg, true)}</span>}</p>
        <p><span className={`cm-status cm-status--${reg.checkedIn ? 'in' : reg.status}`}>{reg.checkedIn ? 'Attended' : reg.over && reg.status === 'confirmed' ? 'No check-in' : STATUS[reg.status]}</span>
          {active && <button type="button" className="cm-textbtn" onClick={cancel}>Cancel registration</button>}</p>
        {reg.onlineRound && active && reg.status === 'confirmed' && <p>{reg.selected ? <b className="cm-plus">You are selected for the venue. See you there.</b> : 'The online round comes first. The team marks who is selected for the venue.'}</p>}
        {reg.status === 'confirmed' && <ProjectEditor reg={reg} onSaved={onChanged} />}
        {error && <p className="cm-error" role="alert">{error}</p>}
      </div>
      <div className="cm-pass__code"><small>Entry code</small><strong>{reg.code}</strong><CopyButton text={reg.code} label="Copy entry code" /></div>
    </li>
  )
}

/** How many events someone went to, and where. */
function Attended({ list }) {
  const went = list.filter((r) => r.checkedIn)
  const cities = new Set(went.filter((r) => r.city).map((r) => `${r.city} ${r.country}`))
  const lands = [...new Set(went.map((r) => r.country).filter(Boolean))]
  return (
    <section className="cm-panel" aria-label="Attendance">
      <dl className="cm-numbers">
        <div><dt>{went.length === 1 ? 'event attended' : 'events attended'}</dt><dd>{went.length}</dd></div>
        <div><dt>{cities.size === 1 ? 'city' : 'cities'}</dt><dd>{cities.size}</dd></div>
        <div><dt>{lands.length === 1 ? 'country' : 'countries'}</dt><dd>{lands.length}</dd></div>
      </dl>
      <p className="cm-muted cm-numbers__note">{lands.length ? lands.map(countryName).join(', ') : 'An event counts when you scan the QR code there, or the organisers check you in with your entry code.'}</p>
    </section>
  )
}

const live = (r) => !r.over && !r.checkedIn && (r.status === 'confirmed' || r.status === 'pending')
const SECTIONS = [
  ['Coming up', live],
  ['Attended', (r) => r.checkedIn],
  ['Other registrations', (r) => !live(r) && !r.checkedIn],
]

function Registrations({ user }) {
  const [list, setList] = useState(null)
  const [failed, setFailed] = useState('')
  const [added, setAdded] = useState(false)
  const { setForm, form, error, busy, bind, send } = useForm({ code: '', email: user.email })

  const load = useCallback(() => api('/me/registrations').then((res) => setList(res.registrations), (err) => setFailed(err.message)), [])
  useEffect(() => { load() }, [load])

  const claim = send(async () => {
    await api('/me/registrations', { method: 'POST', body: form })
    setForm((f) => ({ ...f, code: '' }))
    setAdded(true)
    await load()
  })

  return (
    <>
      {failed && <p className="cm-error" role="alert">{failed}</p>}
      {list?.length === 0 && <p className="cm-empty">You have no registrations yet. <Link to="/nearby" className="cm-textbtn">Find an event</Link></p>}
      {list?.length > 0 && <Attended list={list} />}
      {SECTIONS.map(([title, fits]) => {
        const group = (list || []).filter(fits)
        return group.length > 0 && <section key={title} className="cm-sub"><h2>{title}</h2><ul className="cm-passes">{group.map((r) => <Pass key={r.id} reg={r} onChanged={load} />)}</ul></section>
      })}
      <form className="cm-panel cm-form" onSubmit={claim}>
        <h2>Add an earlier registration</h2>
        <p>Did you register before you signed in here? Add it with its code and the email you used.</p>
        <div className="cm-form__row">
          <label>Entry code<input {...bind('code')} required maxLength={20} placeholder="SF-XXXXXX" autoComplete="off" spellCheck={false} /></label>
          <label>Email<input {...bind('email')} type="email" required maxLength={254} /></label>
        </div>
        {error && <p className="cm-error" role="alert">{error.message}</p>}
        {added && !error && <p role="status">Added.</p>}
        <button type="submit" className="btn btn--dark btn--sm" disabled={busy}>Add</button>
      </form>
    </>
  )
}

function ProfileForm({ user }) {
  const { form, setForm, error, busy, bind, send } = useForm({ name: user.name, handle: user.handle, bio: user.bio, stack: user.stack.join(', '), link: user.link, showEvents: user.showEvents, city: user.city || '', country: user.country || '',
    role: user.role || '', headline: user.headline || '', experience: user.experience || [], education: user.education || [], interests: user.interests || [] })
  const [saved, setSaved] = useState(false)
  const [picture, setPicture] = useState('') // error message

  const save = send(async () => {
    setSaved(false)
    const res = await api('/me', { method: 'PUT', body: { ...form, stack: form.stack.split(',') } })
    forgetAll()
    setSession(res)
    setSaved(true)
  })

  const upload = (path, shrink) => async (file) => {
    setPicture('')
    try {
      const res = await api(path, { method: 'PUT', body: { data: file ? await shrink(file) : '' } })
      forgetAll()
      setSession(res)
    } catch (err) {
      setPicture(err.message)
    }
  }
  const setAvatar = upload('/me/avatar', (file) => shrinkImage(file, 256, true))
  const setCover = upload('/me/cover', (file) => fitImage(file, 400 * 1024))
  const edit = (key) => (value) => { setSaved(false); setForm((f) => ({ ...f, [key]: value })) }

  return (
    <form className="cm-panel cm-form" onSubmit={save} onChange={() => setSaved(false)}>
      <div className="cm-cover" style={user.cover ? { backgroundImage: `url(${user.cover})` } : undefined} />
      <div className="cm-picture">
        <label className="btn btn--light btn--sm">
          <ImagePlus size={17} aria-hidden="true" /> {user.cover ? 'Change cover' : 'Add cover'}
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => { if (e.target.files[0]) setCover(e.target.files[0]); e.target.value = '' }} />
        </label>
        {user.cover && <button type="button" className="cm-textbtn" onClick={() => setCover(null)}>Remove cover</button>}
      </div>
      <div className="cm-picture">
        <Avatar user={user} size={72} />
        <label className="btn btn--light btn--sm">
          <ImagePlus size={17} aria-hidden="true" /> {user.avatar ? 'Change picture' : 'Add picture'}
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => { if (e.target.files[0]) setAvatar(e.target.files[0]); e.target.value = '' }} />
        </label>
        {user.avatar && <button type="button" className="cm-textbtn" onClick={() => setAvatar(null)}>Remove</button>}
      </div>
      {picture && <p className="cm-error" role="alert">{picture}</p>}
      <div className="cm-form__row">
        <label>Name<input {...bind('name')} required minLength={2} maxLength={60} autoComplete="name" /></label>
        <label>Username<span className="cm-at"><input {...bind('handle')} required minLength={3} maxLength={20} pattern="[A-Za-z0-9_]+" title="Letters, numbers and underscores" autoCapitalize="none" spellCheck={false} /></span></label>
      </div>
      <label>What describes you best?
        <Select
          name="role"
          value={form.role}
          placeholder="Choose one"
          aria-invalid={error?.field === 'role' || undefined}
          options={[{ value: '', label: 'Choose one' }, ...Object.entries(ROLES).map(([id, label]) => ({ value: id, label }))]}
          onChange={(e) => { setSaved(false); setForm((f) => ({ ...f, role: e.target.value })) }}
        />
      </label>
      <label>Headline<input {...bind('headline')} maxLength={180} placeholder="Backend engineer at Acme, building with Go" /></label>
      <label>About you<textarea {...bind('bio')} rows={4} maxLength={1000} placeholder="What you build, study or work on" /></label>
      <EntriesEditor kind="experience" list={form.experience} onChange={edit('experience')} />
      <EntriesEditor kind="education" list={form.education} onChange={edit('education')} />
      <label>Your skills<input {...bind('stack')} maxLength={300} placeholder="Go, React, ESP32" /><small>Separate with commas</small></label>
      <InterestPicker value={form.interests} onChange={edit('interests')} />
      <label>Link<input {...bind('link')} type="url" maxLength={300} placeholder="https://github.com/you" /></label>
      <div className="cm-form__row"><PlaceFields country={form.country} city={form.city} invalid={error?.field} idPrefix="me" onChange={(p) => { setSaved(false); setForm((f) => ({ ...f, ...p })) }} /></div>
      <p>Your city shows on your profile and lists you under Builders. Leave it empty to stay out.</p>
      <label className="cm-check"><input type="checkbox" checked={form.showEvents} onChange={(e) => setForm((f) => ({ ...f, showEvents: e.target.checked }))} /> Show the events I attended on my profile</label>
      {error && <p className="cm-error" role="alert">{error.message}</p>}
      <div className="cm-form__end">
        <button type="submit" className="btn btn--dark btn--sm" disabled={busy}>{busy ? 'Saving' : 'Save changes'}</button>
        {saved && <span role="status">Saved. <Link to={`/u/${user.handle}`}>See your profile</Link></span>}
      </div>
    </form>
  )
}

/** Proof that it is really them: their password, or Google for members who have none. */
function Confirm({ form, label, user }) {
  if (user.hasPassword) return <label>{label}<input {...form.bind('password')} type="password" required autoComplete="current-password" /></label>
  if (form.form.credential) return <p role="status">Google confirmed it is you.</p>
  return (
    <div>
      <p>You sign in with Google, so first confirm it is you.</p>
      <GoogleButton onCredential={(credential) => form.setForm((f) => ({ ...f, credential }))} />
    </div>
  )
}

function Account({ user }) {
  const navigate = useContext(Navigate)
  const password = useForm({ password: '', next: '', credential: '' })
  const removal = useForm({ password: '', credential: '' })
  const [changed, setChanged] = useState(false)

  const askAgain = (form) => (err) => {
    if (err.field === 'credential') form.setForm((f) => ({ ...f, credential: '' }))
    throw err
  }
  const unconfirmed = (form) => !user.hasPassword && !form.form.credential

  const change = password.send(async () => {
    setChanged(false)
    await api('/me/password', { method: 'POST', body: password.form }).catch(askAgain(password))
    password.setForm({ password: '', next: '', credential: '' })
    setSession({ user: { ...user, hasPassword: true } })
    setChanged(true)
  })
  const remove = removal.send(async () => {
    const ok = await confirmDialog({
      title: 'Delete your account?',
      message: 'This removes your account and everything you posted. This cannot be undone.',
      confirmLabel: 'Delete account',
      danger: true,
    })
    if (!ok) return
    await api('/me/delete', { method: 'POST', body: removal.form }).catch(askAgain(removal))
    forgetAll()
    setSession({ user: null, unread: 0 })
    toast.success('Account deleted')
    navigate('/feed')
  })

  return (
    <>
      <form className="cm-panel cm-form" onSubmit={change}>
        <h2>{user.hasPassword ? 'Change password' : 'Add a password'}</h2>
        <p>You are signed in as {user.email}. Your other devices will be signed out.</p>
        <input type="email" value={user.email} readOnly hidden autoComplete="username" />
        <div className={user.hasPassword ? 'cm-form__row' : 'cm-form'}>
          <Confirm form={password} label="Current password" user={user} />
          <label>New password<input {...password.bind('next')} type="password" required minLength={8} maxLength={200} autoComplete="new-password" /></label>
        </div>
        {password.error && <p className="cm-error" role="alert">{password.error.message}</p>}
        {changed && !password.error && <p role="status">Your new password is saved.</p>}
        <button type="submit" className="btn btn--dark btn--sm" disabled={password.busy || unconfirmed(password)}>{user.hasPassword ? 'Change password' : 'Add password'}</button>
      </form>
      <form className="cm-panel cm-form" onSubmit={remove}>
        <h2>Delete account</h2>
        <p>This removes your profile, posts, likes, followers, messages, vouchers and coins. Event registrations stay with the event team, so keep your entry codes.</p>
        <Confirm form={removal} label="Your password" user={user} />
        {removal.error && <p className="cm-error" role="alert">{removal.error.message}</p>}
        <button type="submit" className="btn btn--light btn--sm cm-danger" disabled={removal.busy || unconfirmed(removal)}>Delete my account</button>
      </form>
    </>
  )
}

function StreakPanel({ user, onActivityChanged }) {
  const [activity, reloadActivity] = useActivity(user.handle)
  const syncBoth = () => {
    reloadActivity()
    onActivityChanged?.()
  }
  return <section className="cm-panel cm-streak" aria-label="Streak"><Streak data={activity} badges onReload={syncBoth} /></section>
}

const TABS = [['', 'My events'], ['rewards', 'Rewards'], ['communities', 'Communities'], ['streak', 'Streak'], ['profile', 'Profile'], ['account', 'Account']]

export default function Dashboard({ user, tab, onActivityChanged }) {
  return (
    <>
      <Head title="Dashboard"><Link to={`/u/${user.handle}`} className="cm-textbtn cm-head__end">Your profile</Link></Head>
      <nav className="cm-tabs" aria-label="Dashboard">
        {TABS.map(([id, label]) => <Link key={id} to={id ? `/me/${id}` : '/me'} aria-current={tab === id ? 'page' : undefined}>{label}</Link>)}
      </nav>
      <div className="cm-dash">
        {tab === '' && <Registrations user={user} />}
        {tab === 'rewards' && <MyRewards />}
        {tab === 'communities' && <MyCommunities />}
        {tab === 'streak' && <StreakPanel user={user} onActivityChanged={onActivityChanged} />}
        {tab === 'profile' && <ProfileForm user={user} />}
        {tab === 'account' && <Account user={user} />}
      </div>
    </>
  )
}
