/* eslint-disable react/prop-types */
import { citiesOf, countries } from '../lib/places'

/** Country and city. Any city can be typed; the known ones are suggested. */
export default function PlaceFields({ country, city, onChange, invalid, className, idPrefix = 'place', required }) {
  return (
    <>
      <label className={className}>Country
        <select id={`${idPrefix}-country`} value={country} required={required} aria-invalid={invalid === 'country' || undefined} onChange={(e) => onChange({ country: e.target.value, city: '' })}>
          <option value="">Choose a country</option>
          {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
        </select>
      </label>
      <label className={className}>City
        <input id={`${idPrefix}-city`} value={city} maxLength={60} list={`${idPrefix}-cities`} disabled={!country} aria-invalid={invalid === 'city' || undefined} onChange={(e) => onChange({ country, city: e.target.value })} />
        <datalist id={`${idPrefix}-cities`}>{citiesOf(country).map((c) => <option key={c.name} value={c.name} />)}</datalist>
      </label>
    </>
  )
}
