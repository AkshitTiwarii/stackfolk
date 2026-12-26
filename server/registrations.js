import crypto from 'node:crypto'
import { query, transaction } from './db.js'
import { HttpError } from './errors.js'
import { isOpen } from './events.js'

export const TRACKS = ['AI Agents', 'Web3', 'IoT', 'Cybersecurity', 'Open Innovation']
export const STATUSES = ['pending', 'confirmed', 'rejected', 'cancelled']
const PAGE_SIZE = 50

const text = (value, max) => String(value ?? '').trim().slice(0, max)

function readEmail(value) {
  const email = String(value ?? '').trim().toLowerCase()
  if (email.length > 254 || !/^[^\s@,;"<>]+@[^\s@,;"<>]+\.[^\s@,;"<>]+$/.test(email)) {
    throw new HttpError(400, 'Please enter a valid email address.', 'email')
  }
  return email
}

function readLink(value) {
  const link = text(value, 300)
  if (link && !/^https?:\/\/[^\s]+$/i.test(link)) {
    throw new HttpError(400, 'The link has to start with http:// or https://', 'link')
  }
  return link
}

// No letters or digits that are easy to mix up when read out at a door
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const newCode = () => `SF-${Array.from({ length: 6 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('')}`

/** Save one registration. The event row is locked, so the last seat can only be given away once. */
async function register(slug, person, { allowHidden = false } = {}) {
  return transaction(async (q) => {
    const { rows } = await q('select * from events where slug = $1 for update', [slug])
    const event = rows[0]
    if (!event || (!event.published && !allowHidden)) throw new HttpError(404, 'We could not find that event.')
    const count = await q(
      `select count(*)::int as taken from registrations where event_id = $1 and status in ('confirmed', 'pending')`,
      [event.id],
    )
    event.taken = count.rows[0].taken

    const already = await q('select 1 from registrations where event_id = $1 and email = $2', [event.id, person.email])
    if (already.rows.length) throw new HttpError(409, 'This email is already registered for this event.', 'email')
    if (!isOpen(event)) {
      const full = event.registration === 'form' && event.capacity && event.taken >= event.capacity
      throw new HttpError(409, full ? 'All seats for this event are taken.' : 'Registration for this event is closed.')
    }

    const saved = await q(
      `insert into registrations (event_id, code, name, email, phone, organisation, link, note, answers, status)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning code, name, status, created_at`,
      [
        event.id, newCode(), person.name, person.email, person.phone, person.organisation, person.link, person.note,
        JSON.stringify(person.answers || {}), event.needs_approval ? 'pending' : 'confirmed',
      ],
    )
    return { ...saved.rows[0], event, seatsLeft: event.capacity ? event.capacity - event.taken - 1 : null }
  })
}

export async function registerForEvent(slug, body) {
  const name = text(body.name, 200)
  if (name.length < 2 || name.length > 80) throw new HttpError(400, 'Please enter your full name.', 'name')
  const email = readEmail(body.email)
  const phone = text(body.phone, 40)
  if (phone && !/^\+?[\d\s()-]{7,20}$/.test(phone)) throw new HttpError(400, 'That phone number does not look right.', 'phone')
  const saved = await register(slug, {
    name,
    email,
    phone,
    organisation: text(body.organisation, 120),
    link: readLink(body.link),
    note: text(body.note, 600),
  })
  return { code: saved.code, name: saved.name, status: saved.status }
}

/* ── Zero-Hack keeps its own form and page ── */

export async function applyToZeroHack(body) {
  const name = text(body.name, 200)
  if (name.length < 2 || name.length > 80) throw new HttpError(400, 'Please enter your full name (2 to 80 characters).')
  const email = readEmail(body.email)
  const track = text(body.track, 40)
  if (!TRACKS.includes(track)) throw new HttpError(400, 'Please select one of the five tracks.')
  const role = text(body.role, 60) || 'Developer'
  const saved = await register(
    'zerohack',
    {
      name,
      email,
      phone: '',
      organisation: '',
      link: readLink(body.githubUrl),
      note: text(body.ideaPitch, 600),
      answers: { Track: track, Role: role, ...(text(body.teamName, 60) && { Team: text(body.teamName, 60) }) },
    },
    { allowHidden: true },
  )
  return {
    id: saved.code,
    name: saved.name,
    track,
    role,
    status: saved.status,
    createdAt: saved.created_at,
    seatsRemaining: saved.seatsLeft,
  }
}

export async function zeroHackSummary() {
  const { rows } = await query(
    `select e.title, e.capacity, r.answers->>'Track' as track, count(r.id)::int as n
     from events e left join registrations r on r.event_id = e.id and r.status in ('confirmed', 'pending')
     where e.slug = 'zerohack' group by e.id, r.answers->>'Track'`,
  )
  if (!rows.length) throw new HttpError(404, 'We could not find that event.')
  const registeredCount = rows.reduce((sum, r) => sum + r.n, 0)
  const maxSeats = rows[0].capacity || 250
  return {
    event: rows[0].title,
    maxSeats,
    registeredCount,
    seatsRemaining: Math.max(0, maxSeats - registeredCount),
    tracks: TRACKS.map((name) => ({ name, count: rows.find((r) => r.track === name)?.n || 0 })),
  }
}

export async function subscribe(body) {
  const email = readEmail(body.email)
  // Same answer either way, so nobody can use this form to find out who is on the list.
  await query('insert into subscribers (email) values ($1) on conflict do nothing', [email])
}

/* ── Dashboard ── */

function filters({ event, status, q }) {
  const where = []
  const params = []
  const add = (sql, value) => {
    params.push(value)
    where.push(sql.replaceAll('?', `$${params.length}`))
  }
  if (event) add('r.event_id = ?::uuid', event)
  if (STATUSES.includes(status)) add('r.status = ?', status)
  if (q) {
    const like = `%${text(q, 100).replace(/[\\%_]/g, '\\$&')}%`
    add('(r.name ilike ? or r.email ilike ? or r.code ilike ? or r.organisation ilike ? or r.phone ilike ?)', like)
  }
  return { sql: where.length ? `where ${where.join(' and ')}` : '', params }
}

const shape = (r) => ({
  id: r.id,
  eventId: r.event_id,
  event: r.event_title,
  code: r.code,
  name: r.name,
  email: r.email,
  phone: r.phone,
  organisation: r.organisation,
  link: r.link,
  note: r.note,
  answers: r.answers,
  status: r.status,
  checkedInAt: r.checked_in_at,
  createdAt: r.created_at,
})

const SELECT = 'select r.*, e.title as event_title from registrations r join events e on e.id = r.event_id'

export async function listRegistrations(params) {
  const f = filters(params)
  const page = Math.max(1, Number.parseInt(params.page, 10) || 1)
  const [list, count] = await Promise.all([
    query(`${SELECT} ${f.sql} order by r.created_at desc, r.id limit ${PAGE_SIZE} offset ${(page - 1) * PAGE_SIZE}`, f.params),
    query(`select count(*)::int as n from registrations r ${f.sql}`, f.params),
  ])
  return { registrations: list.rows.map(shape), total: count.rows[0].n, page, pages: Math.max(1, Math.ceil(count.rows[0].n / PAGE_SIZE)) }
}

export async function updateRegistration(id, body) {
  const sets = []
  const params = [id]
  if (body.status !== undefined) {
    if (!STATUSES.includes(body.status)) throw new HttpError(400, 'That status is not valid.')
    params.push(body.status)
    sets.push(`status = $${params.length}`)
  }
  if (body.checkedIn !== undefined) sets.push(`checked_in_at = ${body.checkedIn ? 'coalesce(checked_in_at, now())' : 'null'}`)
  if (!sets.length) throw new HttpError(400, 'Nothing to change.')
  const done = await query(`update registrations set ${sets.join(', ')} where id = $1 returning id`, params)
  if (!done.rows.length) throw new HttpError(404, 'That registration no longer exists.')
  const { rows } = await query(`${SELECT} where r.id = $1`, [id])
  return shape(rows[0])
}

export async function deleteRegistration(id) {
  const { rows } = await query('delete from registrations where id = $1 returning id', [id])
  if (!rows.length) throw new HttpError(404, 'That registration no longer exists.')
}

export async function dashboardTotals() {
  const { rows } = await query(
    `select
      (select count(*)::int from registrations) as registrations,
      (select count(*)::int from registrations where created_at > now() - interval '7 days') as week,
      (select count(*)::int from registrations where status = 'pending') as pending,
      (select count(*)::int from subscribers) as subscribers`,
  )
  return rows[0]
}

export async function listSubscribers() {
  const { rows } = await query('select email, created_at as "createdAt" from subscribers order by created_at desc')
  return rows
}

/* ── CSV ── */

// A cell that starts like a formula would run when the file is opened in Excel or Sheets.
const cell = (value) => {
  let s = value instanceof Date ? value.toISOString() : String(value ?? '')
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return `"${s.replaceAll('"', '""')}"`
}
const csv = (rows) => `\uFEFF${rows.map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`

export async function registrationsCsv(params) {
  const f = filters(params)
  const { rows } = await query(`${SELECT} ${f.sql} order by r.created_at`, f.params)
  const extra = [...new Set(rows.flatMap((r) => Object.keys(r.answers || {})))]
  return csv([
    ['Code', 'Event', 'Name', 'Email', 'Phone', 'College or company', 'Link', 'Note', ...extra, 'Status', 'Checked in', 'Registered'],
    ...rows.map((r) => [
      r.code, r.event_title, r.name, r.email, r.phone, r.organisation, r.link, r.note,
      ...extra.map((k) => r.answers?.[k]), r.status, r.checked_in_at, r.created_at,
    ]),
  ])
}

export async function subscribersCsv() {
  return csv([['Email', 'Joined'], ...(await listSubscribers()).map((s) => [s.email, s.createdAt])])
}
