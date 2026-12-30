/* eslint-disable react/prop-types */
import { useEffect, useState } from 'react'
import { LocateFixed } from 'lucide-react'
import { citiesOf, countries, guessPlace, locate, savedPlace, savePlace } from '../lib/places'

/** The country and city someone looks at. Events and builders share the choice. */
export function usePlace() {
  const [place, setPlace] = useState(savedPlace)
  useEffect(() => {
    if (!savedPlace()) guessPlace().then((p) => setPlace((now) => now || p))
    const update = e => setPlace(e.detail)
    window.addEventListener('stackfolk-place', update)
    return () => window.removeEventListener('stackfolk-place', update)
  }, [])
  const choose = (next) => {
    setPlace(next)
    savePlace(next)
  }
  return [place, choose]
}

export default function WherePicker({ place, onChoose }) {
  const [error, setError] = useState('')
  const [locating, setLocating] = useState(false)
  const find = async () => {
    setError('')
    setLocating(true)
    try {
      onChoose(await locate())
    } catch (err) {
      setError(err.message)
    } finally {
      setLocating(false)
    }
  }
  const cities = citiesOf(place?.country)
  return (
    <>
      <div className="cm-where cm-form">
        <label>Country
          <select value={place?.country || ''} onChange={(e) => onChoose({ country: e.target.value, city: '' })}>
            {!place && <option value="">Finding you</option>}
            {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
        </label>
        <label>Your city
          <select value={place?.city || ''} disabled={!place} onChange={(e) => onChoose({ ...place, city: e.target.value })}>
            <option value="">Any city</option>
            {place?.city && !cities.some((c) => c.name === place.city) && <option value={place.city}>{place.city}</option>}
            {cities.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
          </select>
        </label>
        <button type="button" className="btn btn--light btn--sm" onClick={find} disabled={locating}><LocateFixed size={17} aria-hidden="true" /> {locating ? 'Finding you' : 'Use my location'}</button>
      </div>
      {error && <p className="cm-error" role="alert">{error}</p>}
    </>
  )
}
