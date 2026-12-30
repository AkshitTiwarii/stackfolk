// The countries and cities events can be in. The API uses the same file.
import data from '../../backend/api/cities.json'

export const countries = [...data.countries].sort((a, b) => a.name.localeCompare(b.name))
export const countryName = (code) => data.countries.find((c) => c.code === code)?.name || code
export const cities = data.cities
export const citiesOf = (country) => data.cities.filter((c) => c.country === country)
export const findCity = (name, country) =>
  data.cities.find((c) => c.name.toLowerCase() === (name || '').toLowerCase() && (!country || c.country === country))

/** The time zone of an event. Keep it in step with zoneOf in backend/api/places.go. */
export const zoneOf = (city, country) =>
  (city && findCity(city, country)?.tz) || data.countries.find((c) => c.code === country)?.tz || 'Asia/Kolkata'

const rad = (deg) => (deg * Math.PI) / 180
/** Kilometres between two points. */
export function distance(a, b) {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}
export const nearestCity = (point) => data.cities.reduce((best, c) => (distance(point, c) < distance(point, best) ? c : best))

// Names that networks still use for these cities
const OLD = { Bangalore: 'Bengaluru', Gurgaon: 'Gurugram', Mysore: 'Mysuru', Mangalore: 'Mangaluru', Trivandrum: 'Thiruvananthapuram', Cochin: 'Kochi', Calicut: 'Kozhikode', Allahabad: 'Prayagraj', Pondicherry: 'Puducherry', Vizag: 'Visakhapatnam' }

const KEY = 'stackfolk-place'

/** What the visitor chose before, or null. */
export function savedPlace() {
  try {
    const p = JSON.parse(localStorage.getItem(KEY))
    return data.countries.some((c) => c.code === p?.country) ? { country: p.country, city: p.city || '' } : null
  } catch {
    return null
  }
}

export function savePlace(place) {
  window.dispatchEvent(new CustomEvent('stackfolk-place', { detail: place }))
  try {
    localStorage.setItem(KEY, JSON.stringify(place))
  } catch {
    // The choice then lasts until the page is closed
  }
}

/** A rough guess: from the network when the server knows it, otherwise from the clock of the device. */
export async function guessPlace() {
  const res = await fetch('/api/where').then((r) => r.json()).catch(() => ({}))
  if (data.countries.some((c) => c.code === res.country)) {
    return { country: res.country, city: findCity(OLD[res.city] || res.city, res.country)?.name || '' }
  }
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone?.replace('Calcutta', 'Kolkata')
  const country = data.countries.find((c) => c.tz === zone)?.code || data.cities.find((c) => c.tz === zone)?.country
  return { country: country || 'IN', city: '' }
}

/** Asks the browser for the position. It is turned into a city here and never sent anywhere. */
export const locate = () => new Promise((resolve, reject) => {
  const no = (message) => () => reject(new Error(message))
  if (!navigator.geolocation) return no('This browser cannot share a location. Choose your city below.')()
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      const c = nearestCity({ lat: coords.latitude, lon: coords.longitude })
      resolve({ country: c.country, city: c.name })
    },
    no('We could not get your location. Allow it in the browser, or choose your city below.'),
    { timeout: 10_000, maximumAge: 3_600_000 },
  )
})
