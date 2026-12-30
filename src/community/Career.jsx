/* eslint-disable react/prop-types */
import { Briefcase, Check, GraduationCap, Plus, Star, Trash2, Users } from 'lucide-react'
import { api } from '../lib/api'
import { ICONS } from '../lib/badges'
import Link from './Link'
import { forgetAll } from './store'

/* Study, work and badges: the parts of a profile that say what someone does. */

/** A badge from the shop. `small` ones stand next to a name. */
export function Medal({ badge, small }) {
  const Icon = ICONS[badge.icon]?.[1] || Star
  return (
    <span className={`cm-medal cm-medal--${badge.for || 'all'} ${small ? 'cm-medal--small' : ''}`} title={small ? badge.name : undefined}>
      <Icon size={small ? 12 : 34} strokeWidth={small ? 2.4 : 1.8} aria-hidden="true" />
      {small && <span className="sr-only">Badge: {badge.name}</span>}
    </span>
  )
}

/* ── Sign-up ── */

const WHO = [['student', GraduationCap, 'I study'], ['professional', Briefcase, 'I work'], ['community', Users, 'I run a community']]
const ASK = {
  student: [['School or college', 'NSUT Delhi'], ['What do you study?', 'B.Tech in Computer Science']],
  professional: [['Company', 'Where you work'], ['Job title', 'Backend engineer']],
  community: [['Name of the community', 'GDG New Delhi'], ['What do you do there?', 'Organiser']],
}

export function CareerFields({ form, setForm, bind, invalid }) {
  const ask = ASK[form.role]
  return (
    <>
      <fieldset className="cm-roles" aria-invalid={invalid === 'role' || undefined}>
        <legend>What describes you best?</legend>
        {WHO.map(([id, Icon, words]) => (
          <label key={id} className={form.role === id ? 'is-on' : undefined}>
            <input type="radio" name="role" value={id} required checked={form.role === id} onChange={() => setForm((f) => ({ ...f, role: id }))} className="sr-only" />
            <Icon size={24} aria-hidden="true" />{words}
          </label>
        ))}
      </fieldset>
      {ask && (
        <>
          <label>{ask[0][0]}<input {...bind('org')} required minLength={2} maxLength={80} placeholder={ask[0][1]} autoComplete="organization" /></label>
          <label>{ask[1][0]}<input {...bind('title')} required minLength={2} maxLength={80} placeholder={ask[1][1]} autoComplete={form.role === 'student' ? 'off' : 'organization-title'} /></label>
          {form.role === 'student' && <label>Year you finish<input {...bind('year')} type="number" inputMode="numeric" required min={1950} max={new Date().getFullYear() + 10} placeholder={`${new Date().getFullYear() + 2}`} /></label>}
        </>
      )}
    </>
  )
}

/* ── The profile form ── */

const EDIT = {
  experience: ['Experience', 'Job title or role', 'Company or community', 'What you do there', 'Add a job or role'],
  education: ['Education', 'Course', 'School or college', 'Activities, projects, results', 'Add a course'],
}
const BLANK = { title: '', org: '', from: '', to: '', text: '' }

export function EntriesEditor({ kind, list, onChange }) {
  const [heading, title, org, text, more] = EDIT[kind]
  const change = (i, key) => (e) => onChange(list.map((x, k) => (k === i ? { ...x, [key]: e.target.value } : x)))
  return (
    <fieldset className="cm-entries">
      <legend>{heading}</legend>
      {list.map((x, i) => (
        <div key={i} className="cm-entries__one">
          <div className="cm-form__row">
            <label>{title}<input value={x.title} onChange={change(i, 'title')} required maxLength={80} /></label>
            <label>{org}<input value={x.org} onChange={change(i, 'org')} required maxLength={80} /></label>
            <label>From (year)<input value={x.from || ''} onChange={change(i, 'from')} type="number" inputMode="numeric" min={1950} max={new Date().getFullYear() + 10} /></label>
            <label>To (year)<input value={x.to || ''} onChange={change(i, 'to')} type="number" inputMode="numeric" min={1950} max={new Date().getFullYear() + 10} placeholder="Empty if ongoing" /></label>
          </div>
          <label>{text}<textarea value={x.text} onChange={change(i, 'text')} rows={2} maxLength={500} /></label>
          <button type="button" className="cm-textbtn" onClick={() => onChange(list.filter((_, k) => k !== i))} aria-label={`Remove ${x.title || 'this line'} from ${heading.toLowerCase()}`}><Trash2 size={15} aria-hidden="true" /> Remove</button>
        </div>
      ))}
      {list.length < 10 && <button type="button" className="btn btn--light btn--sm" onClick={() => onChange([...list, BLANK])}><Plus size={16} aria-hidden="true" /> {more}</button>}
    </fieldset>
  )
}

/* ── On the profile ── */

const years = (x, kind) => {
  if (x.from) return x.from === x.to ? `${x.from}` : `${x.from} – ${x.to || 'now'}`
  return x.to ? `${kind === 'education' ? 'Class of' : 'Until'} ${x.to}` : ''
}

export function Entries({ kind, list }) {
  if (!list?.length) return null
  const Icon = kind === 'education' ? GraduationCap : Briefcase
  return (
    <section className="cm-found">
      <h2>{EDIT[kind][0]}</h2>
      <ul className="cm-career">
        {list.map((x, i) => (
          <li key={i}>
            <span className="cm-career__mark"><Icon size={21} aria-hidden="true" /></span>
            <div><h3>{kind === 'education' ? x.org : x.title}</h3><p>{kind === 'education' ? x.title : x.org}</p>{years(x, kind) && <p className="cm-muted">{years(x, kind)}</p>}{x.text && <p className="cm-career__text">{x.text}</p>}</div>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The badges someone has. On their own profile a click puts one next to their name. */
export function Badges({ member, onChange, onError }) {
  const list = member.badges || []
  if (!list.length) return null
  const wear = async (id) => {
    try {
      const { user } = await api('/me/badge', { method: 'PUT', body: { id } })
      forgetAll() // posts show the badge too
      onChange({ badge: user.badge })
    } catch (err) {
      onError(err.message)
    }
  }
  return (
    <section className="cm-found">
      <h2>Badges ({list.length})</h2>
      {member.mine && <p className="cm-muted">Choose the one next to your name. <Link to="/shop" className="cm-textbtn">Get more</Link></p>}
      <ul className="cm-medals">
        {list.map((b) => {
          const on = member.badge?.id === b.id
          const inside = <><Medal badge={b} /><b>{b.name}</b></>
          return <li key={b.id}>{member.mine ? <button type="button" aria-pressed={on} onClick={() => wear(on ? '' : b.id)}>{inside}<small>{on ? <><Check size={13} aria-hidden="true" /> Next to your name</> : 'Show next to name'}</small></button> : <div>{inside}</div>}</li>
        })}
      </ul>
    </section>
  )
}

/** What is still missing on the member's own profile. */
export function Missing({ member: m }) {
  const parts = [
    ['a picture', m.avatar], ['a cover', m.cover], ['what you do', m.role], ['a headline', m.headline], ['a text about you', m.bio],
    ['your study or work', m.experience?.length || m.education?.length], ['your skills', m.stack.length], ['your city', m.city],
  ]
  const open = parts.filter(([, has]) => !has).map(([name]) => name)
  if (!open.length) return null
  const done = parts.length - open.length
  return (
    <section className="cm-found cm-missing" aria-label="Complete your profile">
      <p><b>Your profile is {Math.round((done / parts.length) * 100)}% complete</b></p>
      <div className="cm-bar" aria-hidden="true"><span style={{ width: `${(done / parts.length) * 100}%` }} /></div>
      <p className="cm-muted">Still missing: {open.join(', ')}.</p>
      <Link to="/me/profile" className="btn btn--dark btn--sm">Complete your profile</Link>
    </section>
  )
}
