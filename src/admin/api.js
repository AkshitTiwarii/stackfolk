/** Call the API. Throws an Error with `status` and `field` when the server says no. */
export async function api(path, { method = 'GET', body } = {}) {
  let res
  try {
    res = await fetch(`/api/admin${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new Error('We could not reach the server. Check your connection and try again.')
  }
  const data = await res.json().catch(() => null)
  if (!res.ok || !data) {
    if (res.status === 401 && path !== '/login') window.dispatchEvent(new Event('admin:signed-out'))
    throw Object.assign(new Error(data?.error || 'The server did not answer properly. Try again in a minute.'), {
      status: res.status,
      field: data?.field,
    })
  }
  return data
}

/** Shrink a picture in the browser and upload it. Returns its address. */
export async function uploadImage(file) {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('That file could not be opened as a picture. Use a JPG, PNG or WebP.')
  })
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  // Safari cannot write WebP and quietly returns a PNG, so ask for JPEG there.
  let url = canvas.toDataURL('image/webp', 0.84)
  if (!url.startsWith('data:image/webp')) url = canvas.toDataURL('image/jpeg', 0.84)
  const { url: address } = await api('/images', { method: 'POST', body: { data: url.slice(url.indexOf(',') + 1) } })
  return address
}
