// Shared by the Reports page (charts) and the Report data page (tables): dates in Dhaka time,
// names for page keys, and sums over the daily counts in stats/days/<YYYYMMDD>.
import { RESULTS } from '../config.js'

export const DAY = 86400000
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const pad = (n) => String(n).padStart(2, '0')

// Day keys in Dhaka time (UTC+6), like the counter uses.
export const dhakaDate = (ms) => new Date(ms + 6 * 3600000)
export const keyOf = (d) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`
export const fromKey = (k) => new Date(Date.UTC(+k.slice(0, 4), +k.slice(4, 6) - 1, +k.slice(6, 8)))
export const todayKey = (ms) => keyOf(dhakaDate(ms))
export const dayKeys = (todayMs, count) => Array.from({ length: count }, (_, i) => keyOf(dhakaDate(todayMs - (count - 1 - i) * DAY)))
// Every day key from a to b (both included).
export function keysBetween(a, b) {
  const out = []
  for (let t = fromKey(a).getTime(), end = fromKey(b).getTime(); t <= end && out.length < 4000; t += DAY) out.push(keyOf(new Date(t)))
  return out
}
export const isoOf = (k) => `${k.slice(0, 4)}-${k.slice(4, 6)}-${k.slice(6, 8)}`
export const keyOfIso = (iso) => iso.replaceAll('-', '')
export const shortDay = (k) => { const d = fromKey(k); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}` }
export const longDay = (k) => { const d = fromKey(k); return `${WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}` }

// Group day keys into periods. Weeks start on Saturday (the Bangladesh school week).
export function periodOf(k, by) {
  if (by === 'month') return { id: k.slice(0, 6), label: `${MONTHS[+k.slice(4, 6) - 1]} ${k.slice(0, 4)}` }
  if (by === 'week') {
    const d = fromKey(k)
    const start = keyOf(new Date(d.getTime() - ((d.getUTCDay() + 1) % 7) * DAY))
    return { id: start, label: `Week of ${shortDay(start)} ${start.slice(0, 4)}` }
  }
  return { id: k, label: longDay(k) }
}

const PAGE_NAMES = {
  home: 'Home', results: 'All results', contact: 'Contact', about: 'About us', terms: 'Terms of use', privacy: 'Privacy',
  login: 'Log in', signup: 'Sign up', account: 'My account', gallery: 'Gallery', blog: 'Blog',
  students: 'Students', teachers: 'Teachers', staff: 'Staff',
}
export const pageName = (k) => RESULTS.find((r) => r.id === k)?.label?.en || PAGE_NAMES[k] || k
export const hourName = (h) => `${h % 12 || 12}${h % 24 < 12 ? 'am' : 'pm'}`
export const hourRange = (h) => `${hourName(h)} – ${hourName(h + 1)}`
export const CLASSES = [['6', 'Class 6'], ['7', 'Class 7'], ['8', 'Class 8'], ['9', 'Class 9'], ['10', 'Class 10'], ['ex', 'Ex-students']]
export const DEVICES = [['mobile', 'Phone'], ['tablet', 'Tablet'], ['desktop', 'Computer']]
export const LANGS = [['bn', 'বাংলা'], ['en', 'English']]
export const SOURCES = [['direct', 'Direct or app'], ['facebook', 'Facebook'], ['google', 'Google'], ['other', 'Other sites']]
export const classOf = (s) => (s.role === 'ex' ? 'ex' : String(s.class))

export const num = (v) => Number(v) || 0
export const sum = (days, f) => days.reduce((a, d) => a + num(f(d)), 0)
export const lookupsOf = (d) => Object.values(d?.lookups || {}).reduce((a, v) => a + num(v), 0)
export const postViewsOf = (d) => Object.values(d?.posts || {}).reduce((a, v) => a + num(v), 0)
// { key: total } over several days for one group (pages, hours, …)
export function group(days, name) {
  const out = {}
  for (const d of days) for (const [k, v] of Object.entries(d?.[name] || {})) out[k] = (out[k] || 0) + num(v)
  return out
}
export const ranked = (obj, label = (k) => k) => Object.entries(obj).map(([k, v]) => ({ key: k, label: label(k), value: v })).sort((a, b) => b.value - a.value)

// CSV with quoting, opened as a download.
export function downloadCsv(name, head, rows) {
  const cell = (c) => { const s = String(c ?? ''); return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s }
  const text = [head, ...rows].map((r) => r.map(cell).join(',')).join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\ufeff', text], { type: 'text/csv;charset=utf-8' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
