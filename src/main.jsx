import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { loadSettings } from './settings.js'
import { fetchCatalog, applyCatalog } from './results.js'

// Settings (school details) and the result list from the admin panel apply before the first
// render. Both load at once; the result list is applied after the settings (see results.js).
const catalog = fetchCatalog('./results/catalog.json')
loadSettings('./settings.json').then(async () => {
  applyCatalog(await catalog)
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
