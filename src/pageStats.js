// Page-view reports for the admin panel (Reports), kept in the same Firebase database as the
// visit counter. Only counters are sent, per day (Dhaka time), under stats/days/<YYYYMMDD>/:
//
//   views                page views (each page opened)
//   visits               browser tabs that opened the site that day
//   newVisitors          of those, browsers that had never opened the site before
//   pages/<page>         views of each page: its name only (home, blog, admission, …)
//   hours/<00-23>        views in each hour of the day
//   devices/<kind>       visits from a phone, tablet or computer (by screen width)
//   langs/<en|bn>        visits by the website language in use
//   sources/<kind>       visits arriving from Google, Facebook, another site, or directly
//   lookups/<result>     roll numbers looked up in each result (the count, never the roll)
//   posts/<id>           views of each published blog post
//
// Never sent: roll numbers or anything else after the page name in the address, the full
// address of the site someone came from, names, or any visitor ID. Rules: database.rules.json.
import { VISITORS_DB } from './config.js'
import { COUNTS, clockOffset } from './visitors.js'

const PLUS_ONE = { '.sv': { increment: 1 } }
const KEY_RE = /^[a-z0-9-]{1,40}$/
const POST_RE = /^[a-z0-9]{4,40}$/

const get = (store, key) => { try { return window[store].getItem(key) } catch { return null } }
const set = (store, key, v) => { try { window[store].setItem(key, v) } catch { /* storage blocked */ } }

let offset = null
let lastView = ''
let lastLookup = ''
const pad = (n) => String(n).padStart(2, '0')

// Dhaka is UTC+6 all year (no summer time).
function dhakaNow() {
  const d = new Date(Date.now() + (offset || 0) + 6 * 3600000)
  return { day: `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`, hour: pad(d.getUTCHours()) }
}

function device() {
  const w = Math.min(window.screen?.width || window.innerWidth, window.innerWidth || 9999)
  return w < 600 ? 'mobile' : w < 1024 ? 'tablet' : 'desktop'
}

// Only the kind of site, never its address.
function source() {
  let host = ''
  try { host = document.referrer ? new URL(document.referrer).hostname : '' } catch { /* bad referrer */ }
  if (!host || host === window.location.hostname) return 'direct'
  if (/(^|\.)google\./.test(host)) return 'google'
  if (/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/.test(host)) return 'facebook'
  return 'other'
}

async function send(paths) {
  try {
    offset ??= await clockOffset()
    const { day, hour } = dhakaNow()
    const body = {}
    for (const p of paths(hour)) body[p] = PLUS_ONE
    await fetch(`${VISITORS_DB}/stats/days/${day}.json`, {
      method: 'PATCH', body: JSON.stringify(body), referrerPolicy: 'no-referrer', cache: 'no-store', keepalive: true,
    })
  } catch { /* reports are best-effort: never disturb the page */ }
}

// One page opened. tab: the page name from the address (the part before any "/").
// sub: the rest of the address, used only to tell which blog post is open.
export function trackView(tab, sub, lang) {
  if (!COUNTS || !VISITORS_DB || !KEY_RE.test(tab)) return
  const view = `${tab}/${sub || ''}`
  if (view === lastView) return
  lastView = view
  send((hour) => {
    const paths = ['views', `pages/${tab}`, `hours/${hour}`]
    if (tab === 'blog' && POST_RE.test(sub || '')) paths.push(`posts/${sub}`)
    const { day } = dhakaNow()
    if (get('sessionStorage', 'stats-day') !== day) {
      set('sessionStorage', 'stats-day', day)
      paths.push('visits', `devices/${device()}`, `langs/${lang === 'bn' ? 'bn' : 'en'}`, `sources/${source()}`)
      if (!get('localStorage', 'stats-seen')) {
        set('localStorage', 'stats-seen', '1')
        paths.push('newVisitors')
      }
    }
    return paths
  })
}

// A roll number was looked up in a result. Only the result's name is sent.
export function trackLookup(resultId, roll) {
  if (!COUNTS || !VISITORS_DB || !KEY_RE.test(resultId) || !roll) return
  const key = `${resultId}/${roll}`
  if (key === lastLookup) return
  lastLookup = key
  send(() => [`lookups/${resultId}`])
}
