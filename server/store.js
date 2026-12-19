import fs from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

export const DB_PATH = path.join(__dirname, 'data', 'db.json')
export const MAX_SEATS = 250
export const VALID_TRACKS = [
  'AI Agents',
  'Web3',
  'IoT',
  'Cybersecurity',
  'Open Innovation',
]

const DEFAULT_DB = {
  applications: [],
  newsletter: [],
}

let writeQueue = Promise.resolve()

async function ensureDbFile() {
  await fs.mkdir(path.dirname(DB_PATH), { recursive: true })
  try {
    await fs.access(DB_PATH)
  } catch {
    await fs.writeFile(DB_PATH, JSON.stringify(DEFAULT_DB, null, 2), 'utf8')
  }
}

async function readDb() {
  await ensureDbFile()
  const raw = await fs.readFile(DB_PATH, 'utf8')
  try {
    const parsed = JSON.parse(raw)
    return {
      applications: Array.isArray(parsed.applications) ? parsed.applications : [],
      newsletter: Array.isArray(parsed.newsletter) ? parsed.newsletter : [],
    }
  } catch {
    return { ...DEFAULT_DB }
  }
}

function enqueueWrite(mutator) {
  const task = writeQueue.then(async () => {
    const db = await readDb()
    const result = await mutator(db)
    await fs.writeFile(DB_PATH, JSON.stringify(db, null, 2), 'utf8')
    return result
  })
  writeQueue = task.catch(() => {})
  return task
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase()
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

function buildTrackCounts(applications) {
  const counts = Object.fromEntries(VALID_TRACKS.map((track) => [track, 0]))
  for (const app of applications) {
    if (Object.hasOwn(counts, app.track)) {
      counts[app.track] += 1
    }
  }
  return counts
}

export async function getEventSummary() {
  const db = await readDb()
  const registeredCount = db.applications.length
  return {
    event: 'ZeroHack #1',
    organizer: 'StackFolk',
    date: '10 JAN',
    time: '09:00 to 17:00',
    format: '8-Hour High-Intensity Build Sprint',
    maxSeats: MAX_SEATS,
    registeredCount,
    seatsRemaining: Math.max(0, MAX_SEATS - registeredCount),
    applicationsOpen: registeredCount < MAX_SEATS,
    tracks: VALID_TRACKS.map((name) => ({
      name,
      count: buildTrackCounts(db.applications)[name],
    })),
    newsletterCount: db.newsletter.length,
  }
}

export async function getRecentBuilders(limit = 8) {
  const db = await readDb()
  const recent = db.applications
    .slice(-limit)
    .reverse()
    .map(({ id, name, track, role, teamName, createdAt }) => ({
      id,
      name,
      track,
      role,
      teamName: teamName || null,
      createdAt,
    }))

  return {
    total: db.applications.length,
    trackCounts: buildTrackCounts(db.applications),
    recent,
  }
}

export function createApplication(payload) {
  const name = String(payload?.name || '').trim()
  const email = normalizeEmail(payload?.email)
  const track = String(payload?.track || '').trim()
  const role = String(payload?.role || 'Developer').trim()
  const githubUrl = String(payload?.githubUrl || '').trim()
  const teamName = String(payload?.teamName || '').trim()
  const ideaPitch = String(payload?.ideaPitch || '').trim()

  if (name.length < 2 || name.length > 80) {
    return Promise.resolve({
      error: { status: 400, message: 'Please enter your full name (2 to 80 characters).' },
    })
  }
  if (!isValidEmail(email)) {
    return Promise.resolve({
      error: { status: 400, message: 'Please enter a valid email address.' },
    })
  }
  if (!VALID_TRACKS.includes(track)) {
    return Promise.resolve({
      error: { status: 400, message: 'Please select one of the 5 official ZeroHack tracks.' },
    })
  }
  if (githubUrl && !/^https?:\/\/.+/i.test(githubUrl)) {
    return Promise.resolve({
      error: { status: 400, message: 'GitHub / portfolio link must start with http:// or https://' },
    })
  }

  return enqueueWrite((db) => {
    if (db.applications.length >= MAX_SEATS) {
      return {
        error: { status: 409, message: `All ${MAX_SEATS} builder seats for ZeroHack #1 are filled.` },
      }
    }

    const exists = db.applications.some((item) => item.email === email)
    if (exists) {
      return {
        error: { status: 409, message: 'An application with this email already exists.' },
      }
    }

    const record = {
      id: `ZH1-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      name,
      email,
      track,
      role: role.slice(0, 60) || 'Developer',
      githubUrl: githubUrl.slice(0, 200),
      teamName: teamName.slice(0, 60),
      ideaPitch: ideaPitch.slice(0, 500),
      status: 'confirmed',
      createdAt: new Date().toISOString(),
    }

    db.applications.push(record)

    return {
      data: {
        id: record.id,
        name: record.name,
        track: record.track,
        role: record.role,
        status: record.status,
        createdAt: record.createdAt,
        seatsRemaining: Math.max(0, MAX_SEATS - db.applications.length),
      },
    }
  })
}

export function subscribeNewsletter(payload) {
  const email = normalizeEmail(payload?.email)
  if (!isValidEmail(email)) {
    return Promise.resolve({
      error: { status: 400, message: 'Please enter a valid email address.' },
    })
  }

  return enqueueWrite((db) => {
    const exists = db.newsletter.some((item) => item.email === email)
    if (exists) {
      return {
        error: { status: 409, message: 'This email is already subscribed to the StackFolk signal.' },
      }
    }

    const subscriber = {
      id: `SIG-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      email,
      createdAt: new Date().toISOString(),
    }

    db.newsletter.push(subscriber)

    return {
      data: {
        id: subscriber.id,
        subscribedAt: subscriber.createdAt,
        totalSubscribers: db.newsletter.length,
      },
    }
  })
}
