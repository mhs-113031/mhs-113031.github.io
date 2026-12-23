import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../index.css'
import './admin.css'
import Admin from './Admin.jsx'
import { loadSettings } from '../settings.js'
import { fetchCatalog, applyCatalog } from '../results.js'

// The admin panel lists hidden results too.
const catalog = fetchCatalog('../results/catalog.json')
loadSettings('../settings.json').then(async () => {
  applyCatalog(await catalog, { all: true })
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <Admin />
    </StrictMode>,
  )
})
