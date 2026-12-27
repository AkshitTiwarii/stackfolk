// Events are entered and shown in the time of their city, and in Indian time when it is not known.
const HOME = 'Asia/Kolkata'

const parts = (iso, zone = HOME) =>
  Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: zone,
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(new Date(iso))
      .map((p) => [p.type, p.value]),
  )

const clock = ({ hour, minute }) => {
  const h = Number(hour)
  return `${h % 12 || 12}${minute === '00' ? '' : `:${minute}`} ${h < 12 ? 'AM' : 'PM'}`
}

/** "26 Dec 2026, 10 AM – 2 PM", "1 – 7 Jan 2027", or just the date for all-day events. */
export function formatEventDate(startsAt, endsAt, zone) {
  if (!startsAt) return ''
  const a = parts(startsAt, zone)
  const b = endsAt ? parts(endsAt, zone) : a
  const month = (p) => p.month.slice(0, 3)
  const full = (p) => `${p.day} ${month(p)} ${p.year}`

  if (full(a) === full(b)) {
    const allDay = a.hour === '00' && a.minute === '00' && (!endsAt || (b.hour === '23' && b.minute === '59'))
    if (allDay) return full(a)
    return endsAt ? `${full(a)}, ${clock(a)} – ${clock(b)}` : `${full(a)}, ${clock(a)}`
  }
  if (a.year !== b.year) return `${full(a)} – ${full(b)}`
  if (a.month !== b.month) return `${a.day} ${month(a)} – ${full(b)}`
  return `${a.day} – ${full(b)}`
}

// How far ahead of UTC a zone is at a moment, in milliseconds
function ahead(time, zone) {
  const p = parts(time, zone)
  const wall = Date.parse(`${p.day} ${p.month.slice(0, 3)} ${p.year} ${p.hour}:${p.minute} UTC`)
  return wall - Math.floor(time / 60_000) * 60_000
}

/** ISO time to the value of a datetime-local input, in the time of the event. */
export function toInputValue(iso, zone = HOME) {
  if (!iso) return ''
  const time = new Date(iso).getTime()
  return new Date(time + ahead(time, zone)).toISOString().slice(0, 16)
}

/** The reverse of toInputValue. */
export function fromInputValue(value, zone = HOME) {
  if (!value) return null
  const wall = Date.parse(`${value}:00Z`)
  const guess = wall - ahead(wall, zone)
  return new Date(wall - ahead(guess, zone)).toISOString() // again, in case the clocks change in between
}

/** The time of an event for the person looking, when their clock differs from the one at the event. */
export function yourTime(ev) {
  if (!ev.startsAt || ev.dateTba) return ''
  const mine = Intl.DateTimeFormat().resolvedOptions().timeZone
  const time = new Date(ev.startsAt).getTime()
  if (!mine || ahead(time, mine) === ahead(time, ev.timezone)) return ''
  const p = parts(time, mine)
  return `${p.day} ${p.month.slice(0, 3)}, ${clock(p)} your time`
}
