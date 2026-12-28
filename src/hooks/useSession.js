import { useSyncExternalStore } from 'react'
import { api } from '../lib/api'

// Who is signed in. `user` is undefined until we know, and null for a visitor.
const UNKNOWN = { user: undefined, unread: 0, messages: 0 }
let session = UNKNOWN
let asked = false
const listeners = new Set()

export function setSession(changes) {
  session = { ...session, ...changes }
  listeners.forEach((l) => l())
}

export async function refreshSession() {
  try {
    setSession(await api('/me'))
  } catch {
    if (session.user === undefined) setSession({ user: null })
  }
}

function subscribe(listener) {
  listeners.add(listener)
  if (!asked) {
    asked = true
    refreshSession()
  }
  return () => listeners.delete(listener)
}

export const useSession = () => useSyncExternalStore(subscribe, () => session, () => UNKNOWN)
