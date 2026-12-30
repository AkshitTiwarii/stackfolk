import { useSyncExternalStore } from 'react'
import { api } from '../lib/api'

// Who is signed in. Persisted locally so builders stay signed in across reloads
// and visiting /login or /join redirects straight to /feed.
const KEY = 'stackfolk-session'
const UNKNOWN = { user: undefined, unread: 0, messages: 0 }

function readSaved() {
  if (typeof window === 'undefined') return UNKNOWN
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return UNKNOWN
    const parsed = JSON.parse(raw)
    if (parsed?.user && typeof parsed.user.handle === 'string') {
      return { user: parsed.user, unread: Number(parsed.unread) || 0, messages: Number(parsed.messages) || 0 }
    }
  } catch {
    // Ignore storage parse/access errors
  }
  return UNKNOWN
}

function writeSaved(next) {
  if (typeof window === 'undefined') return
  try {
    if (next.user) localStorage.setItem(KEY, JSON.stringify({ user: next.user, unread: next.unread || 0, messages: next.messages || 0 }))
    else if (next.user === null) localStorage.removeItem(KEY)
  } catch {
    // Ignore quota/privacy errors
  }
}

let session = readSaved()
let asked = false
const listeners = new Set()

const emit = () => listeners.forEach((l) => l())

export function setSession(changes) {
  session = { ...session, ...changes }
  writeSaved(session)
  emit()
}

export function clearSession() {
  session = { user: null, unread: 0, messages: 0 }
  writeSaved(session)
  emit()
}

export async function refreshSession() {
  try {
    const data = await api('/me')
    // Server is authoritative when it answers 200
    setSession({ user: data.user ?? null, unread: Number(data.unread) || 0, messages: Number(data.messages) || 0 })
  } catch {
    // Preserve cached user on transient offline/network failures
    if (session.user === undefined) {
      session = { user: null, unread: 0, messages: 0 }
      emit()
    }
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return
    session = e.newValue ? readSaved() : { user: null, unread: 0, messages: 0 }
    emit()
  })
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
