// Event pictures uploaded from the dashboard. The browser shrinks them first, so they are small enough for the database.
import { query } from './db.js'
import { HttpError } from './errors.js'

const MAX_BYTES = 1.5 * 1024 * 1024

function typeOf(data) {
  if (data.subarray(0, 4).toString('latin1') === 'RIFF' && data.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp'
  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return 'image/jpeg'
  if (data.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return 'image/png'
  throw new HttpError(400, 'Use a JPG, PNG or WebP picture.', 'image')
}

export async function saveImage(body) {
  const data = Buffer.from(String(body.data || ''), 'base64')
  if (data.length > MAX_BYTES) throw new HttpError(413, 'That picture is too large.', 'image')
  const { rows } = await query('insert into images (type, data) values ($1, $2) returning id', [typeOf(data), data])
  return { url: `/api/images/${rows[0].id}` }
}

export async function readImage(id) {
  const { rows } = await query('select type, data from images where id = $1', [id])
  if (!rows[0]) throw new HttpError(404, 'Picture not found.')
  return { type: rows[0].type, data: Buffer.from(rows[0].data) }
}
