import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { initVersionCheck } from './utils/versionCheck'

initVersionCheck()

// Install the PWA shell on Laptop/iPad/Mobile. Network-only navigation in
// /sw.js keeps freshly deployed bundles from being served from stale cache.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {})
  })
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
