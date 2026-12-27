/** Call the API. Throws an Error with `status` and `field` when the server says no. */
export async function api(path, { method = 'GET', body } = {}) {
  const sends = method !== 'GET' && method !== 'DELETE'
  let res
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: sends ? { 'Content-Type': 'application/json' } : undefined,
      body: sends ? JSON.stringify(body || {}) : undefined,
    })
  } catch {
    throw new Error('We could not reach the server. Check your connection and try again.')
  }
  const data = await res.json().catch(() => null)
  if (!res.ok || !data) {
    throw Object.assign(new Error(data?.error || 'The server did not answer properly. Try again in a minute.'), {
      status: res.status,
      field: data?.field,
    })
  }
  return data
}

/** Shrink a picture until it is at most `bytes` large. */
export async function fitImage(file, bytes) {
  for (const side of [1280, 960, 640, 400]) {
    const data = await shrinkImage(file, side)
    if (data.length * 0.75 <= bytes) return data
  }
  throw new Error('That photo is too large. Try a smaller one.')
}

/** Shrink a picture in the browser, optionally cut to a square. Returns it in base64. */
export async function shrinkImage(file, max, square = false) {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('That file could not be opened as a picture. Use a JPG, PNG or WebP.')
  })
  const side = Math.min(bitmap.width, bitmap.height)
  const [w, h] = square ? [side, side] : [bitmap.width, bitmap.height]
  const scale = Math.min(1, max / Math.max(w, h))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w * scale)
  canvas.height = Math.round(h * scale)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, (bitmap.width - w) / 2, (bitmap.height - h) / 2, w, h, 0, 0, canvas.width, canvas.height)
  // Safari cannot write WebP and quietly returns a PNG, so ask for JPEG there.
  let url = canvas.toDataURL('image/webp', 0.84)
  if (!url.startsWith('data:image/webp')) url = canvas.toDataURL('image/jpeg', 0.84)
  return url.slice(url.indexOf(',') + 1)
}
