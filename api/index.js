// Vercel runs this for every /api request (see the rewrites in vercel.json).
import { handleApi } from '../server/app.js'

export default handleApi
