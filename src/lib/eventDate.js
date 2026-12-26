// Event times are entered and shown in Indian time.
const ZONE = 'Asia/Kolkata'

const parts = (iso) =>
  Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: ZONE,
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
export function formatEventDate(startsAt, endsAt) {
  if (!startsAt) return ''
  const a = parts(startsAt)
  const b = endsAt ? parts(endsAt) : a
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

/** ISO time to the value of a datetime-local input, in Indian time. */
export function toInputValue(iso) {
  if (!iso) return ''
  return new Date(new Date(iso).getTime() + 5.5 * 3600_000).toISOString().slice(0, 16)
}

/** The reverse of toInputValue. */
export const fromInputValue = (value) => (value ? new Date(`${value}:00+05:30`).toISOString() : null)
