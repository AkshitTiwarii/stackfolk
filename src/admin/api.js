import { api as call, shrinkImage } from '../lib/api'

/** Call the dashboard's part of the API. */
export async function api(path, options) {
  try {
    return await call(`/admin${path}`, options)
  } catch (err) {
    if (err.status === 401 && path !== '/login') window.dispatchEvent(new Event('admin:signed-out'))
    throw err
  }
}

/** Shrink a picture in the browser and upload it. Returns its address. */
export async function uploadImage(file) {
  const { url } = await api('/images', { method: 'POST', body: { data: await shrinkImage(file, 1600) } })
  return url
}

/** A moment in Indian time: "27 Dec, 3:43 pm". */
export const when = (iso) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(iso))
