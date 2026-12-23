import { renderToString } from 'react-dom/server'
import App from './App.jsx'

export { getSeo, pages, pageUrl, SITE_URL } from './data/seo'

/** Used at build time to write each page's HTML (see scripts/prerender.js). */
export const render = (route) => renderToString(<App initialPath={route} />)
