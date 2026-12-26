// One admin password (ADMIN_PASSWORD) and a signed, HTTP-only session cookie.
// The signing key comes from the password, so changing the password signs everyone out.
import crypto from 'node:crypto'
import { query } from './db.js'
import { HttpError } from './errors.js'

const COOKIE = 'sf_admin'
const SESSION_SECONDS = 7 * 24 * 60 * 60
const MIN_PASSWORD = 12

let cached = { password: null, key: null }

function signingKey() {
  const password = process.env.ADMIN_PASSWORD || ''
  if (password.length < MIN_PASSWORD) {
    throw new HttpError(503, `Set ADMIN_PASSWORD (at least ${MIN_PASSWORD} characters) on the server to use the dashboard.`)
  }
  if (cached.password !== password) {
    cached = { password, key: crypto.scryptSync(password, 'stackfolk-admin-session', 32) }
  }
  return cached.key
}

const sign = (value) => crypto.createHmac('sha256', signingKey()).update(value).digest('base64url')

const same = (a, b) => {
  const [x, y] = [a, b].map((v) => crypto.createHash('sha256').update(String(v)).digest())
  return crypto.timingSafeEqual(x, y)
}

function cookie(req, value, maxAge) {
  const secure = process.env.VERCEL || req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`
}

export const clientIp = (req) =>
  (process.env.VERCEL && req.headers['x-real-ip']) || req.socket?.remoteAddress || 'unknown'

/** Count a hit for `key` and refuse once there are more than `max` in the window. */
export async function rateLimit(key, max, minutes, message) {
  const hashed = crypto.createHash('sha256').update(key).digest('base64url')
  await query(`delete from rate_hits where at < now() - interval '1 day'`)
  await query('insert into rate_hits (key) values ($1)', [hashed])
  const { rows } = await query(
    `select count(*)::int as n from rate_hits where key = $1 and at > now() - make_interval(mins => $2::int)`,
    [hashed, minutes],
  )
  if (rows[0].n > max) throw new HttpError(429, message)
  return () => query('delete from rate_hits where key = $1', [hashed])
}

export async function login(req, body) {
  signingKey()
  const clear = await rateLimit(`login:${clientIp(req)}`, 8, 15, 'Too many attempts. Wait 15 minutes and try again.')
  if (!same(body?.password ?? '', process.env.ADMIN_PASSWORD)) throw new HttpError(401, 'That password is not right.')
  await clear()
  const expires = String(Math.floor(Date.now() / 1000) + SESSION_SECONDS)
  return cookie(req, `${expires}.${sign(expires)}`, SESSION_SECONDS)
}

export const logout = (req) => cookie(req, '', 0)

export function requireAdmin(req) {
  const found = (req.headers.cookie || '').split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))
  const [expires, signature] = (found?.slice(COOKIE.length + 1) || '').split('.')
  const ok = expires && signature && same(signature, sign(expires)) && Number(expires) > Date.now() / 1000
  if (!ok) throw new HttpError(401, 'Please sign in.')
}
