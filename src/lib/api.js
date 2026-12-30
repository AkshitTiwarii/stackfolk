function friendlyMessage(status, raw) {
  if (raw && typeof raw === 'string') return raw
  switch (status) {
    case 400: return "That didn't look quite right. Double-check your details and try again."
    case 401: return 'Please sign in to continue.'
    case 403: return "You don't have access to do that."
    case 404: return "We couldn't find what you were looking for."
    case 408:
    case 504: return 'That took too long. Check your connection and try again.'
    case 413: return 'That image or file is too big. Try a smaller one.'
    case 429: return "You're moving fast — give it a moment and try again."
    case 502:
    case 503: return "We're briefly unavailable right now. Please try again in a few seconds."
    default: return "Something unexpected happened. Please try again."
  }
}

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
    throw new Error("You look offline — check your internet connection and try again.")
  }
  const data = await res.json().catch(() => null)
  if (!res.ok || !data) {
    throw Object.assign(new Error(friendlyMessage(res.status, data?.error)), {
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
  throw new Error('That photo is a little too large. Try a smaller one.')
}

/** Shrink a picture in the browser, optionally cut to a square. Returns it in base64. */
export async function shrinkImage(file, max, square = false) {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("We couldn't open that image. Try a JPG, PNG, or WebP.")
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
