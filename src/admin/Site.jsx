/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, ExternalLink, ImagePlus, Plus, Trash2 } from 'lucide-react'
import { defaults } from '../data/content'
import { api, uploadImage } from './api'
import { blank, SECTIONS } from './sections'

function ImageField({ id, value, onChange, onError }) {
  const fileRef = useRef(null)
  const [busy, setBusy] = useState(false)

  const upload = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    try {
      onChange(await uploadImage(file))
    } catch (err) {
      onError(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="adm-upload">
      {value && <img src={value} alt="" className="adm-thumb adm-thumb--lg" />}
      <button id={id} type="button" className="btn btn--light btn--sm" onClick={() => fileRef.current?.click()} disabled={busy}>
        <ImagePlus size={17} aria-hidden="true" /> {busy ? 'Uploading' : value ? 'Change' : 'Upload'}
      </button>
      {value && <button type="button" className="adm-quiet" onClick={() => onChange('')}>Remove</button>}
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} hidden aria-label="Choose a picture" />
    </div>
  )
}

function Field({ id, field, item, invalid, onChange, onError }) {
  const value = item[field.name]
  const common = { id, 'aria-invalid': invalid || undefined }

  if (field.type === 'check') {
    return <label className="adm-check"><input {...common} type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} /> {field.label}</label>
  }
  if (field.type === 'image') {
    return <div className="adm-field"><label htmlFor={id}>{field.label}</label><ImageField id={id} value={value} onChange={onChange} onError={onError} /></div>
  }
  const text = {
    ...common, maxLength: field.max, placeholder: field.placeholder, value: value ?? '', onChange: (e) => onChange(e.target.value),
  }
  return (
    <label className="adm-field">
      {field.label}
      {field.type === 'area' && <textarea {...text} rows={4} />}
      {field.type === 'lines' && <textarea {...text} rows={4} value={(value || []).join('\n')} onChange={(e) => onChange(e.target.value.split('\n'))} />}
      {field.type === 'select' && (
        <select {...common} value={value} onChange={(e) => onChange(e.target.value)}>
          {field.options.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
        </select>
      )}
      {!['area', 'lines', 'select'].includes(field.type) && <input {...text} type={field.type || 'text'} />}
      {field.help && <span className="adm-muted">{field.help}</span>}
    </label>
  )
}

let nextKey = 0
const keyed = (items) => items.map((item) => ({ key: nextKey++, item }))
const plain = (rows) => JSON.stringify(rows.map((r) => r.item))

function SectionEditor({ section, stored }) {
  const [rows, setRows] = useState(() => keyed(stored?.items || defaults[section.id]))
  const [saved, setSaved] = useState(() => plain(rows))
  const [version, setVersion] = useState(stored?.version || 0)
  const [open, setOpen] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const dirty = plain(rows) !== saved

  // Ask before unsaved changes are lost, whichever link or button is used to leave
  useEffect(() => {
    if (!dirty) return
    const onUnload = (e) => e.preventDefault()
    const onClick = (e) => {
      const link = e.target.closest?.('a[href^="#"]')
      if (link && !window.confirm('Leave without saving your changes?')) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
    window.addEventListener('beforeunload', onUnload)
    document.addEventListener('click', onClick, true)
    return () => {
      window.removeEventListener('beforeunload', onUnload)
      document.removeEventListener('click', onClick, true)
    }
  }, [dirty])

  const change = (next) => {
    setRows(next)
    setError(null)
    setNotice('')
  }
  const setValue = (key, name, value) => {
    // Written as an update, because an upload can finish after other edits
    setRows((now) => now.map((r) => (r.key === key ? { ...r, item: { ...r.item, [name]: value } } : r)))
    setError(null)
    setNotice('')
  }
  const move = (i, by) => {
    const next = [...rows]
    next.splice(i + by, 0, ...next.splice(i, 1))
    change(next)
  }
  const add = () => {
    const [row] = keyed([blank(section)])
    change(section.addFirst ? [row, ...rows] : [...rows, row])
    setOpen(row.key)
    requestAnimationFrame(() => document.getElementById(`site-${row.key}-${section.fields[0].name}`)?.focus())
  }
  const remove = (i) => {
    const name = rows[i].item[section.title]
    if (!name || window.confirm(`Remove “${name}”?`)) change(rows.filter((_, n) => n !== i))
  }

  const save = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await api(`/content/${section.id}`, { method: 'PUT', body: { items: rows.map((r) => r.item), version } })
      const next = rows.map((r, i) => ({ key: r.key, item: res.items[i] }))
      setRows(next)
      setSaved(plain(next))
      setVersion(res.version)
      setNotice('Saved. The site shows it within a minute or so.')
    } catch (err) {
      const [i, name] = (err.field || '').split('.')
      const key = rows[i]?.key
      setError({ message: err.message, key, name })
      if (key !== undefined) {
        setOpen(key)
        requestAnimationFrame(() => document.getElementById(`site-${key}-${name}`)?.focus())
      }
    } finally {
      setBusy(false)
    }
  }

  const fields = ({ key, item }) => (
    <div className="adm-item__fields">
      {section.fields.filter((f) => !f.when || item[f.when]).map((f) => (
        <Field
          key={f.name}
          id={`site-${key}-${f.name}`}
          field={f}
          item={item}
          invalid={error?.key === key && error.name === f.name}
          onChange={(value) => setValue(key, f.name, value)}
          onError={(err) => setError({ message: err.message })}
        />
      ))}
    </div>
  )

  return (
    <form onSubmit={save} noValidate>
      <div className="adm-head">
        <div>
          <h1>{section.label}</h1>
          <p className="adm-muted">{section.help}</p>
        </div>
        <a href={section.where} target="_blank" rel="noopener noreferrer" className="adm-quiet"><ExternalLink size={16} aria-hidden="true" /> See it on the site</a>
      </div>

      {section.single ? <div className="adm-item">{fields(rows[0])}</div> : (
        <>
          {!rows.length && <p className="adm-empty">{section.empty || 'Nothing here. The site hides this until you add something.'}</p>}
          <ol className="adm-items">
            {rows.map((row, i) => {
              const { key, item } = row
              const name = item[section.title] || `New ${section.one}`
              const isOpen = open === key
              return (
                <li key={key} className="adm-item">
                  <div className="adm-item__row">
                    <button type="button" className="adm-item__open" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : key)}>
                      {section.image && (item[section.image]
                        ? <img src={item[section.image]} alt="" className="adm-thumb" loading="lazy" />
                        : <span className="adm-thumb" />)}
                      <span className="adm-item__name"><span className="adm-strong">{name}</span>{section.note && <span className="adm-muted">{item[section.note]}</span>}</span>
                      <ChevronDown size={18} aria-hidden="true" />
                    </button>
                    <button type="button" className="adm-icon adm-icon--move" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${name} up`}><ArrowUp size={17} aria-hidden="true" /></button>
                    <button type="button" className="adm-icon adm-icon--move" disabled={i === rows.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${name} down`}><ArrowDown size={17} aria-hidden="true" /></button>
                    <button type="button" className="adm-icon" onClick={() => remove(i)} aria-label={`Remove ${name}`}><Trash2 size={17} aria-hidden="true" /></button>
                  </div>
                  {isOpen && fields(row)}
                </li>
              )
            })}
          </ol>
        </>
      )}

      <div className="adm-savebar">
        {!section.single && <button type="button" className="btn btn--light btn--sm" onClick={add}><Plus size={17} aria-hidden="true" /> Add {section.one}</button>}
        <p className={error ? 'adm-error' : 'adm-muted'} role="status">{error?.message || notice || (dirty ? 'You have unsaved changes.' : '')}</p>
        <button type="submit" className="btn btn--accent btn--sm" disabled={busy || !dirty}>{busy ? 'Saving' : 'Save changes'}</button>
      </div>
    </form>
  )
}

export default function Site({ sectionId }) {
  const [loaded, setLoaded] = useState(null)
  const [error, setError] = useState('')
  const section = SECTIONS.find((s) => s.id === sectionId) || SECTIONS[0]

  // Load again for each part, so it opens with what is saved now
  useEffect(() => {
    let stale = false
    setError('')
    api('/content').then(
      (res) => !stale && setLoaded({ id: section.id, stored: res.content[section.id] }),
      (err) => !stale && setError(err.message),
    )
    return () => { stale = true }
  }, [section.id])

  return (
    <div className="adm-site">
      <nav className="adm-side" aria-label="Parts of the site">
        {SECTIONS.map((s) => <a key={s.id} href={`#site/${s.id}`} aria-current={s === section ? 'page' : undefined}>{s.label}</a>)}
      </nav>
      <div>
        {error && <p className="adm-error" role="alert">{error}</p>}
        {loaded?.id === section.id && <SectionEditor key={section.id} section={section} stored={loaded.stored} />}
      </div>
    </div>
  )
}
