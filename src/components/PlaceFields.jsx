/* eslint-disable react/prop-types */
import { citiesOf, countries } from '../lib/places'
import Select from '../community/Select'

/** Country and city. Any city can be typed; the known ones are suggested. */
export default function PlaceFields({ country, city, onChange, invalid, className, idPrefix = 'place', required }) {
  return (
    <>
      <label className={className}>Country
        <Select
          id={`${idPrefix}-country`}
          value={country}
          placeholder="Choose a country"
          aria-invalid={invalid === 'country' || undefined}
          options={[{ value: '', label: 'Choose a country' }, ...countries.map((c) => ({ value: c.code, label: c.name }))]}
          onChange={(e) => onChange({ country: e.target.value, city: '' })}
        />
        {required && <input className="sr-only" tabIndex={-1} value={country} required onChange={() => {}} aria-hidden="true" />}
      </label>
      <label className={className}>City
        <input id={`${idPrefix}-city`} value={city} maxLength={60} list={`${idPrefix}-cities`} disabled={!country} aria-invalid={invalid === 'city' || undefined} onChange={(e) => onChange({ country, city: e.target.value })} />
        <datalist id={`${idPrefix}-cities`}>{citiesOf(country).map((c) => <option key={c.name} value={c.name} />)}</datalist>
      </label>
    </>
  )
}
