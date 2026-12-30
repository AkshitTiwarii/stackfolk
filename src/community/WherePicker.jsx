/* eslint-disable react/prop-types */
import { useEffect, useState } from 'react'
import { LocateFixed } from 'lucide-react'
import { citiesOf, countries, guessPlace, locate, savedPlace, savePlace } from '../lib/places'
import Select from './Select'

/** The country and city someone looks at. Events and builders share the choice. */
export function usePlace() {
  const [place, setPlace] = useState(savedPlace)
  useEffect(() => {
    if (!savedPlace()) guessPlace().then((p) => setPlace((now) => now || p))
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
          <Select
            value={place?.country || ''}
            placeholder={!place ? 'Finding you' : 'Choose a country'}
            options={countries.map((c) => ({ value: c.code, label: c.name }))}
            onChange={(e) => onChoose({ country: e.target.value, city: '' })}
          />
        </label>
        <label>Your city
          <Select
            value={place?.city || ''}
            disabled={!place}
            placeholder="Any city"
            options={[
              { value: '', label: 'Any city' },
              ...(place?.city && !cities.some((c) => c.name === place.city) ? [{ value: place.city, label: place.city }] : []),
              ...cities.map((c) => ({ value: c.name, label: c.name })),
            ]}
            onChange={(e) => onChoose({ ...place, city: e.target.value })}
          />
        </label>
        <button type="button" className="btn btn--light btn--sm" onClick={find} disabled={locating}><LocateFixed size={17} aria-hidden="true" /> {locating ? 'Finding you' : 'Use my location'}</button>
      </div>
      {error && <p className="cm-error" role="alert">{error}</p>}
    </>
  )
}
