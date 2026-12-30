import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/geist'
import '@fontsource-variable/caveat'
import '@fontsource/instrument-serif/latin-400-italic.css'
import './styles/index.css'
import App from './App.jsx'

// The dashboard is its own small app, downloaded only at /admin.
const Admin = lazy(() => import('./admin/Admin.jsx'))
const isAdmin = /^\/admin\/?$/i.test(window.location.pathname)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isAdmin ? <Suspense fallback={null}><Admin /></Suspense> : <App />}
  </StrictMode>,
)
