import { query } from './db.js'
import { HttpError } from './errors.js'
import { formatEventDate } from '../src/lib/eventDate.js'

const COVERS = ['web3', 'sec', 'ai', 'iot', 'open']

const text = (value, max) => String(value ?? '').trim().slice(0, max)
const iso = (d) => (d ? new Date(d).toISOString() : null)

// Seats are held by everyone who is confirmed or waiting for approval.
const WITH_COUNTS = `
  select e.*, coalesce(r.taken, 0)::int as taken, coalesce(r.pending, 0)::int as pending,
    coalesce(r.total, 0)::int as total, coalesce(r.checked_in, 0)::int as checked_in
  from events e
  left join (
    select event_id, count(*) as total,
      count(*) filter (where status in ('confirmed', 'pending')) as taken,
      count(*) filter (where status = 'pending') as pending,
      count(checked_in_at) as checked_in
    from registrations group by event_id
  ) r on r.event_id = e.id`

const ORDER = `
  order by (e.date_tba or coalesce(e.ends_at >= now(), false)) desc,
    case when e.ends_at >= now() then e.starts_at end asc nulls last,
    e.starts_at desc nulls last, e.created_at desc`

const hasEnded = (e) => !e.date_tba && (!e.ends_at || new Date(e.ends_at) < new Date())

export const isOpen = (e) =>
  e.registration === 'form' && !hasEnded(e) && (!e.capacity || e.taken < e.capacity)

function shape(e) {
  return {
    id: e.slug,
    slug: e.slug,
    title: e.title,
    kind: e.kind,
    host: e.host,
    tagline: e.tagline,
    description: e.description,
    startsAt: iso(e.starts_at),
    endsAt: iso(e.ends_at),
    dateTba: e.date_tba,
    date: e.date_tba ? 'Date to be announced' : formatEventDate(e.starts_at, e.ends_at),
    place: e.place,
    stat: e.stat,
    image: e.image,
    imagePos: e.image_pos,
    alt: e.image_alt || e.title,
    cover: e.cover,
    page: e.page,
    registration: e.registration,
    registerUrl: e.registration === 'link' ? e.register_url : '',
    featured: e.featured,
  }
}

const publicEvent = (e) => ({
  ...shape(e),
  registrationOpen: isOpen(e),
  needsApproval: e.needs_approval,
  capacity: e.capacity,
  seatsLeft: e.capacity ? Math.max(0, e.capacity - e.taken) : null,
})

const adminEvent = (e) => ({
  ...shape(e),
  id: e.id,
  alt: e.image_alt,
  registerUrl: e.register_url,
  capacity: e.capacity,
  needsApproval: e.needs_approval,
  published: e.published,
  taken: e.taken,
  pending: e.pending,
  total: e.total,
  checkedIn: e.checked_in,
})

export async function listPublicEvents() {
  const { rows } = await query(`${WITH_COUNTS} where e.published ${ORDER}`)
  return rows.map(publicEvent)
}

export async function getPublicEvent(slug) {
  const { rows } = await query(`${WITH_COUNTS} where e.published and e.slug = $1`, [slug])
  if (!rows[0]) throw new HttpError(404, 'We could not find that event.')
  return publicEvent(rows[0])
}

export async function listAdminEvents() {
  const { rows } = await query(`${WITH_COUNTS} ${ORDER}`)
  return rows.map(adminEvent)
}

async function getAdminEvent(id) {
  const { rows } = await query(`${WITH_COUNTS} where e.id = $1`, [id])
  if (!rows[0]) throw new HttpError(404, 'That event no longer exists.')
  return adminEvent(rows[0])
}

function httpsUrl(value, message, field) {
  try {
    const url = new URL(value)
    if (url.protocol === 'https:') return url.href
  } catch {
    // Falls through to the error below
  }
  throw new HttpError(400, message, field)
}

function date(value, field) {
  if (!value) return null
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) throw new HttpError(400, 'That date is not valid.', field)
  return d.toISOString()
}

const slugify = (value) =>
  text(value, 80).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

/** Check what the dashboard sent and turn it into column values. */
function readEvent(body) {
  const ev = {
    title: text(body.title, 100),
    slug: slugify(body.slug || body.title),
    kind: text(body.kind, 40) || 'Hackathon',
    host: text(body.host, 80) || 'Stackfolk',
    tagline: text(body.tagline, 240),
    description: text(body.description, 6000),
    date_tba: Boolean(body.dateTba),
    starts_at: date(body.startsAt, 'startsAt'),
    ends_at: date(body.endsAt, 'endsAt'),
    place: text(body.place, 120),
    stat: text(body.stat, 60),
    image: text(body.image, 500),
    image_pos: /^\d{1,3}% \d{1,3}%$/.test(body.imagePos || '') ? body.imagePos : '50% 50%',
    image_alt: text(body.alt, 240),
    cover: COVERS.includes(body.cover) ? body.cover : COVERS[0],
    page: text(body.page, 120),
    registration: ['form', 'link', 'closed'].includes(body.registration) ? body.registration : 'closed',
    register_url: text(body.registerUrl, 500),
    capacity: null,
    needs_approval: Boolean(body.needsApproval),
    featured: Boolean(body.featured),
    published: Boolean(body.published),
  }

  if (ev.title.length < 2) throw new HttpError(400, 'Give the event a name.', 'title')
  if (!ev.slug) throw new HttpError(400, 'The link needs at least one letter or number.', 'slug')
  if (ev.date_tba) {
    ev.starts_at = null
    ev.ends_at = null
  } else {
    if (!ev.starts_at) throw new HttpError(400, 'Add a start time, or mark the date as not announced yet.', 'startsAt')
    if (!ev.ends_at) throw new HttpError(400, 'Add an end time. It decides when the event moves to Past.', 'endsAt')
    if (ev.ends_at <= ev.starts_at) throw new HttpError(400, 'The end has to be after the start.', 'endsAt')
  }
  if (ev.image && !/^\/(?!\/)/.test(ev.image)) {
    ev.image = httpsUrl(ev.image, 'The picture link has to start with https://', 'image')
  }
  if (ev.page && !/^\/(?!\/)[\w\-/]*$/.test(ev.page)) {
    throw new HttpError(400, 'A page on this site starts with /, for example /appstorm.', 'page')
  }
  if (ev.registration === 'link') {
    ev.register_url = httpsUrl(ev.register_url, 'Add the full registration link, starting with https://', 'registerUrl')
  }
  if (body.capacity !== null && body.capacity !== undefined && body.capacity !== '') {
    const n = Number(body.capacity)
    if (!Number.isInteger(n) || n < 1 || n > 100000) throw new HttpError(400, 'Seats has to be a whole number above 0.', 'capacity')
    ev.capacity = n
  }
  if (ev.featured && !ev.image) throw new HttpError(400, 'A featured event needs a picture.', 'image')
  return ev
}

const slugTaken = (err) => {
  if (err?.code === '23505') throw new HttpError(409, 'Another event already uses this link.', 'slug')
  throw err
}

export async function createEvent(body) {
  const ev = readEvent(body)
  const cols = Object.keys(ev)
  const { rows } = await query(
    `insert into events (${cols.join(', ')}) values (${cols.map((_, i) => `$${i + 1}`).join(', ')}) returning id`,
    Object.values(ev),
  ).catch(slugTaken)
  return getAdminEvent(rows[0].id)
}

export async function updateEvent(id, body) {
  const before = await getAdminEvent(id)
  // Past events added at launch may have no dates. Let them be edited without inventing one.
  const undated = !before.startsAt && !before.dateTba && !body.startsAt && !body.endsAt && !body.dateTba
  const ev = readEvent(undated ? { ...body, dateTba: true } : body)
  if (undated) ev.date_tba = false
  if (before.slug === 'zerohack') ev.slug = before.slug // its page looks the event up by this name
  const cols = Object.keys(ev)
  await query(
    `update events set ${cols.map((c, i) => `${c} = $${i + 2}`).join(', ')}, updated_at = now() where id = $1`,
    [id, ...Object.values(ev)],
  ).catch(slugTaken)
  return getAdminEvent(id)
}

export async function deleteEvent(id) {
  const ev = await getAdminEvent(id)
  if (ev.slug === 'zerohack') throw new HttpError(409, 'The Zero-Hack page uses this event for its form. Hide it instead.')
  await query('delete from events where id = $1', [id]).catch((err) => {
    if (err?.code === '23503' || err?.code === '23001') {
      throw new HttpError(409, 'People have registered for this event, so it cannot be deleted. Hide it instead.')
    }
    throw err
  })
}
