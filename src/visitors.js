// Visit count and "online now" for the footer, kept in a free Firebase Realtime Database
// (VISITORS_DB in config.js; security rules in database.rules.json). Nothing goes to GitHub.
//
//   visits            total visits: +1 per browser tab session
//   online/<minute>   browsers that had the site open in that minute (minutes since 1970)
//
// Each open, visible page adds 1 to the current minute, once a minute, and "online now" is the
// larger of this minute and the last full one. That uses short requests instead of a permanent
// connection, so the free plan's limit on simultaneous connections doesn't apply.
// Only these +1s are sent: never the page address, class or roll number.
import { useEffect, useState } from 'react'
import { GITHUB, VISITORS_DB } from './config.js'

const PLUS_ONE = JSON.stringify({ '.sv': { increment: 1 } })
// Only the real site counts; localhost shows the numbers without adding to them.
export const COUNTS = window.location.hostname === GITHUB.repo

async function call(path, options) {
  const res = await fetch(`${VISITORS_DB}/${path}.json`, { referrerPolicy: 'no-referrer', cache: 'no-store', ...options })
  if (!res.ok) throw new Error(`Visitor counter: ${res.status}`)
  return Number(await res.json()) || 0
}
const read = (path) => call(path)
const add = (path) => call(path, { method: 'PUT', body: PLUS_ONE })

const get = (store, key) => { try { return window[store].getItem(key) } catch { return null } }
const set = (store, key, v) => { try { window[store].setItem(key, v) } catch { /* storage blocked */ } }

// Phone clocks can be wrong, and everyone must agree on the minute: use the web server's clock.
export async function clockOffset() {
  try {
    const res = await fetch('./settings.json', { method: 'HEAD', cache: 'no-store' })
    const server = Date.parse(res.headers.get('date'))
    return server ? server - Date.now() : 0
  } catch { return 0 }
}

async function loadVisits() {
  if (!COUNTS || get('sessionStorage', 'visit-counted')) return read('visits')
  set('sessionStorage', 'visit-counted', '1')
  return add('visits')
}

async function loadOnline(offset) {
  const minute = Math.floor((Date.now() + offset) / 60000)
  // Several tabs in one browser, or a reload, count once per minute.
  const counted = !COUNTS || get('localStorage', 'online-minute') === String(minute)
  if (!counted) set('localStorage', 'online-minute', String(minute))
  const [now, before] = await Promise.all([
    counted ? read(`online/${minute}`) : add(`online/${minute}`),
    read(`online/${minute - 1}`),
  ])
  return Math.max(now, before, 1)
}

// { online, visits }, each null until known. Failures are silent: the footer just hides them.
export function useVisitors() {
  const [data, setData] = useState({ online: null, visits: null })
  useEffect(() => {
    if (!VISITORS_DB) return
    let stopped = false
    let timer
    let offset = null
    let last = 0
    const beat = async () => {
      clearTimeout(timer)
      if (stopped || document.hidden) return // a hidden tab isn't "online"; resumes when shown
      timer = setTimeout(beat, 60000)
      if (Date.now() - last < 15000) return // quick tab switching
      last = Date.now()
      try {
        offset ??= await clockOffset()
        if (stopped) return
        const online = await loadOnline(offset)
        if (!stopped) setData((d) => ({ ...d, online }))
      } catch {
        if (!stopped) setData((d) => ({ ...d, online: null }))
      }
    }
    // Start after the page itself has loaded, so results always come first.
    const start = setTimeout(() => {
      loadVisits().then((visits) => !stopped && setData((d) => ({ ...d, visits })), () => {})
      beat()
    }, 2000)
    document.addEventListener('visibilitychange', beat)
    return () => {
      stopped = true
      clearTimeout(start)
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', beat)
    }
  }, [])
  return data
}
