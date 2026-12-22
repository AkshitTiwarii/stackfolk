import { useEffect, useState } from 'react'

// Returns the phase of an event ('upcoming' | 'live' | 'ended') and the time left
// until the next milestone (kickoff while upcoming, close while live).
export function useCountdown(startsAt, endsAt) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  const start = new Date(startsAt).getTime()
  const end = new Date(endsAt).getTime()
  const phase = now < start ? 'upcoming' : now <= end ? 'live' : 'ended'
  const target = phase === 'upcoming' ? start : end
  const diff = Math.max(0, target - now)

  return {
    phase,
    days: Math.floor(diff / 86400000),
    hours: Math.floor(diff / 3600000) % 24,
    minutes: Math.floor(diff / 60000) % 60,
    seconds: Math.floor(diff / 1000) % 60,
  }
}
