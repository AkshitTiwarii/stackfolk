// Every /api route. Used by the local server (server/index.js) and by Vercel (api/index.js).
import { clientIp, login, logout, rateLimit, requireAdmin } from './auth.js'
import { createEvent, deleteEvent, getPublicEvent, listAdminEvents, listPublicEvents, updateEvent } from './events.js'
import { readImage, saveImage } from './images.js'
import {
  applyToZeroHack, dashboardTotals, deleteRegistration, listRegistrations, listSubscribers, registerForEvent,
  registrationsCsv, subscribe, subscribersCsv, updateRegistration, zeroHackSummary,
} from './registrations.js'
import { query } from './db.js'
import { HttpError } from './errors.js'

const BODY_LIMIT = 64 * 1024
const IMAGE_BODY_LIMIT = 2.2 * 1024 * 1024

async function readBody(req, limit) {
  if (!/^application\/json\b/i.test(req.headers['content-type'] || '')) throw new HttpError(415, 'Send JSON.')
  if (Number(req.headers['content-length']) > limit) throw new HttpError(413, 'That is too much data.')
  let body
  try {
    // Vercel has already read the request and offers the result as req.body
    if ('body' in req) body = req.body
    else {
      const chunks = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        if (size > limit) throw new HttpError(413, 'That is too much data.')
        chunks.push(chunk)
      }
      body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
    }
  } catch (err) {
    if (err instanceof HttpError) throw err
    throw new HttpError(400, 'That request could not be read.')
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'That request could not be read.')
  return body
}

function send(res, status, payload, headers = {}) {
  const body = Buffer.isBuffer(payload) || typeof payload === 'string' ? payload : JSON.stringify(payload)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...headers,
  })
  res.end(body)
}

const csvHeaders = (name) => ({
  'Content-Type': 'text/csv; charset=utf-8',
  'Content-Disposition': `attachment; filename="${name}-${new Date().toISOString().slice(0, 10)}.csv"`,
})

// Generous, because a whole campus can share one address
const limitForm = (req) =>
  rateLimit(`form:${clientIp(req)}`, 60, 60, 'Too many sign-ups from this network. Please try again in an hour.')

// Bots fill in every field, including the one people cannot see
const isBot = (body) => Boolean(body.website)

const UUID = '([0-9a-f-]{36})'
const SLUG = '([a-z0-9-]{1,80})'

const publicRoutes = [
  ['GET', '/api/health', async ({ res }) => {
    await query('select 1')
    send(res, 200, { ok: true })
  }],
  ['GET', '/api/events', async ({ res }) =>
    send(res, 200, { events: await listPublicEvents() }, { 'Cache-Control': 'public, max-age=0, s-maxage=15, stale-while-revalidate=60' })],
  ['GET', `/api/events/${SLUG}`, async ({ res, id }) => send(res, 200, { event: await getPublicEvent(id) })],
  ['POST', `/api/events/${SLUG}/register`, async ({ req, res, id, body }) => {
    if (isBot(body)) throw new HttpError(400, 'We could not save that. Please try again.')
    await limitForm(req)
    send(res, 201, { registration: await registerForEvent(id, body) })
  }],
  ['GET', `/api/images/${UUID}`, async ({ res, id }) => {
    const { type, data } = await readImage(id)
    send(res, 200, data, { 'Content-Type': type, 'Cache-Control': 'public, max-age=31536000, immutable' })
  }],
  ['GET', '/api/event', async ({ res }) => send(res, 200, await zeroHackSummary())],
  ['POST', '/api/applications', async ({ req, res, body }) => {
    await limitForm(req)
    send(res, 201, { application: await applyToZeroHack(body) })
  }],
  ['POST', '/api/newsletter', async ({ req, res, body }) => {
    await limitForm(req)
    await subscribe(body)
    send(res, 201, { ok: true })
  }],
  ['POST', '/api/admin/login', async ({ req, res, body }) => send(res, 200, { ok: true }, { 'Set-Cookie': await login(req, body) })],
  ['POST', '/api/admin/logout', async ({ req, res }) => send(res, 200, { ok: true }, { 'Set-Cookie': logout(req) })],
]

const adminRoutes = [
  ['GET', '/api/admin/overview', async ({ res }) => {
    const [events, totals] = await Promise.all([listAdminEvents(), dashboardTotals()])
    send(res, 200, { events, totals })
  }],
  ['POST', '/api/admin/events', async ({ res, body }) => send(res, 201, { event: await createEvent(body) })],
  ['PUT', `/api/admin/events/${UUID}`, async ({ res, id, body }) => send(res, 200, { event: await updateEvent(id, body) })],
  ['DELETE', `/api/admin/events/${UUID}`, async ({ res, id }) => {
    await deleteEvent(id)
    send(res, 200, { ok: true })
  }],
  ['POST', '/api/admin/images', async ({ res, body }) => send(res, 201, await saveImage(body))],
  ['GET', '/api/admin/registrations', async ({ res, params }) => send(res, 200, await listRegistrations(params))],
  ['GET', '/api/admin/registrations.csv', async ({ res, params }) =>
    send(res, 200, await registrationsCsv(params), csvHeaders('registrations'))],
  ['PATCH', `/api/admin/registrations/${UUID}`, async ({ res, id, body }) =>
    send(res, 200, { registration: await updateRegistration(id, body) })],
  ['DELETE', `/api/admin/registrations/${UUID}`, async ({ res, id }) => {
    await deleteRegistration(id)
    send(res, 200, { ok: true })
  }],
  ['GET', '/api/admin/subscribers', async ({ res }) => send(res, 200, { subscribers: await listSubscribers() })],
  ['GET', '/api/admin/subscribers.csv', async ({ res }) => send(res, 200, await subscribersCsv(), csvHeaders('subscribers'))],
]

const compile = (list, admin) =>
  list.map(([method, path, run]) => ({ method, run, admin, pattern: new RegExp(`^${path.replaceAll('.csv', '\\.csv')}$`) }))
const routes = [...compile(publicRoutes, false), ...compile(adminRoutes, true)]

export async function handleApi(req, res) {
  try {
    const url = new URL(req.url || '/', 'http://localhost')
    const pathname = url.pathname.replace(/\/+$/, '')
    // Anything under /api/admin needs a session, even an address that does not exist
    if (pathname.startsWith('/api/admin/') && !/\/(login|logout)$/.test(pathname)) requireAdmin(req)

    const method = req.method === 'HEAD' ? 'GET' : req.method
    const here = routes.filter((r) => r.pattern.test(pathname))
    const route = here.find((r) => r.method === method)
    if (!route) throw new HttpError(here.length ? 405 : 404, 'There is nothing at this address.')
    if (route.admin) requireAdmin(req)

    const params = Object.fromEntries(url.searchParams)
    if (params.event && !new RegExp(`^${UUID}$`).test(params.event)) throw new HttpError(400, 'That event is not valid.')
    const needsBody = ['POST', 'PUT', 'PATCH'].includes(method) && !pathname.endsWith('/logout')
    const body = needsBody ? await readBody(req, pathname.endsWith('/images') ? IMAGE_BODY_LIMIT : BODY_LIMIT) : {}
    await route.run({ req, res, params, body, id: pathname.match(route.pattern)[1] })
  } catch (err) {
    // 22P02: a malformed id reached the database
    const known = err instanceof HttpError ? err : err?.code === '22P02' ? new HttpError(404, 'Not found.') : null
    if (!known) console.error('[api]', req.method, req.url?.split('?')[0], err)
    if (res.headersSent) return res.end()
    send(res, known?.status || 500, {
      error: known?.message || 'Something went wrong on our side. Please try again.',
      ...(known?.field && { field: known.field }),
    })
  }
}
