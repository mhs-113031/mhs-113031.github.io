// Site settings edited in the admin panel (Settings tab), saved to public/settings.json.
// Both pages load the file before they first render and copy it over the defaults in
// config.js, so the rest of the code keeps reading SCHOOL and RESULTS as before.
//
// {
//   "school":  { "name": { "en", "bn" }, "tagline": {…}, "address": {…}, "postOffice": {…},
//                "established", "eiin", "schoolCode", "centreCode", "contact", "email", "facebook" },
//   "results": { "exam": { "publishAt": "2026-12-24T12:00:00+06:00" | null, "examTitle": "…" }, … }
// }
// "results" is the old place for publish times: used only while public/results/catalog.json
// does not exist yet (results.js). Publish times are now set per result in the admin's Results.
import { SCHOOL, RESULTS } from './config.js'

export const SETTINGS_PATH = 'public/settings.json'

// Fields the Settings tab manages. Text fields are { en, bn }; the rest are plain strings.
export const SCHOOL_TEXT_FIELDS = ['name', 'tagline', 'address', 'postOffice']
export const SCHOOL_PLAIN_FIELDS = ['established', 'eiin', 'schoolCode', 'centreCode', 'contact', 'email', 'facebook']

const BN_MONTHS = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর']
const bnDigits = (s) => String(s).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d])

// "2026-12-24T12:00:00+06:00" -> "২৪ ডিসেম্বর, ২০২৬" (date in Bangladesh time)
export function bnDate(iso) {
  const [y, m, d] = new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' }).split('-').map(Number)
  return `${bnDigits(d)} ${BN_MONTHS[m - 1]}, ${bnDigits(y)}`
}

// The defaults from config.js, as a settings object (used when the file does not exist yet).
const DEFAULTS = structuredClone({ school: SCHOOL, results: Object.fromEntries(RESULTS.map((r) => [r.id, r])) })
export function defaultSettings() {
  const school = {}
  for (const k of SCHOOL_TEXT_FIELDS) {
    const v = DEFAULTS.school[k]
    school[k] = typeof v === 'object' && v ? { en: v.en || '', bn: v.bn || '' } : { en: v || '', bn: v || '' }
  }
  for (const k of SCHOOL_PLAIN_FIELDS) school[k] = DEFAULTS.school[k] || ''
  const results = {}
  for (const r of Object.values(DEFAULTS.results)) {
    results[r.id] = { publishAt: r.publishAt || null }
    if (r.card) results[r.id].examTitle = r.card.examTitle || ''
  }
  return { school, results }
}

// Copy settings over SCHOOL and RESULTS (in place). The publish times here only matter until
// the result list (results.js, public/results/catalog.json) exists; it is applied after this.
// `results: false` updates the school details only (the admin panel, after saving Settings).
export function applySettings(s, { results = true } = {}) {
  if (!s || typeof s !== 'object') return
  const school = s.school || {}
  for (const k of SCHOOL_TEXT_FIELDS) {
    const v = school[k]
    if (v && (v.en || v.bn)) SCHOOL[k] = { en: v.en || v.bn, bn: v.bn || v.en }
  }
  for (const k of SCHOOL_PLAIN_FIELDS) if (k in school) SCHOOL[k] = String(school[k] ?? '').trim()
  if (!results) return
  for (const r of RESULTS) {
    const x = s.results?.[r.id]
    if (!x) continue
    if ('publishAt' in x) r.publishAt = x.publishAt || null
    if (r.card) {
      r.card = { ...r.card }
      if (x.examTitle) r.card.examTitle = x.examTitle
      if (r.publishAt) r.card.publishedOn = bnDate(r.publishAt)
    }
  }
}

// Fetch the settings file (url is relative to the page) and apply it. Never throws.
// Waits up to 15 s: the file is tiny, and the defaults may hold an older publish time,
// so giving up too early could show a postponed result.
export async function loadSettings(url) {
  try {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 15000)
    const res = await fetch(`${url}?t=${Date.now()}`, { cache: 'no-store', signal: ctrl.signal })
    clearTimeout(timer)
    if (res.ok) applySettings(await res.json())
  } catch { /* keep the defaults */ }
}
