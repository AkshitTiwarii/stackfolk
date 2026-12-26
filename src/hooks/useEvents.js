import { useEffect, useState } from 'react'
import { events as launchEvents } from '../data/events'

/** The live event list. Starts with the built-in one, and keeps it if the API cannot be reached. */
export function useEvents() {
  const [list, setList] = useState(launchEvents)

  useEffect(() => {
    const abort = new AbortController()
    fetch('/api/events', { signal: abort.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => Array.isArray(data?.events) && setList(data.events))
      .catch(() => {})
    return () => abort.abort()
  }, [])

  return list
}
