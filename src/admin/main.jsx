import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../index.css'
import './admin.css'
import Admin from './Admin.jsx'
import { loadSettings } from '../settings.js'

loadSettings('../settings.json').then(() => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <Admin />
    </StrictMode>,
  )
})
