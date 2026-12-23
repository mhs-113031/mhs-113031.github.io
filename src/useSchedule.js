import { useEffect, useState } from 'react'
import { RESULTS } from './config.js'

// Publish times are set in the admin panel and saved to public/schedule.json:
//   { "exam": { "publishAt": "2026-12-24T12:00:00+06:00" }, "admission": { "publishAt": null } }
// publishAt null = no countdown (shown as soon as the result file is uploaded).
// Without that file, the publishAt values in config.js are used.
export const SCHEDULE_PATH = 'public/schedule.json'

const BN_MONTHS = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর']
const bnDigits = (s) => String(s).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d])

// "2026-12-24T12:00:00+06:00" -> "২৪ ডিসেম্বর, ২০২৬" (date in Bangladesh time)
export function bnDate(iso) {
  const [y, m, d] = new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' }).split('-').map(Number)
  return `${bnDigits(d)} ${BN_MONTHS[m - 1]}, ${bnDigits(y)}`
}

export function applySchedule(results, schedule) {
  if (!schedule) return results
  return results.map((r) => {
    const s = schedule[r.id]
    if (!s || !('publishAt' in s)) return r
    const card = r.card && s.publishAt ? { ...r.card, publishedOn: bnDate(s.publishAt) } : r.card
    return { ...r, publishAt: s.publishAt || null, card }
  })
}

let cached = null
function loadSchedule() {
  cached ??= fetch(`./schedule.json?t=${Date.now()}`, { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null)
  return cached
}

// -> results with the admin's publish times, or null while loading.
export function useScheduledResults() {
  const [results, setResults] = useState(null)
  useEffect(() => {
    let cancelled = false
    loadSchedule().then((s) => !cancelled && setResults(applySchedule(RESULTS, s)))
    return () => { cancelled = true }
  }, [])
  return results
}
