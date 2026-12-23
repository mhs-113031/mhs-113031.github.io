import { useEffect, useState } from 'react'
import { NOTICES } from './config.js'

// Notices live in public/notices.json (edited from the admin panel):
//   { "notices": [ { "date": "2026-12-24", "text": { "en": "...", "bn": "..." } } ] }
// A notice with "active": false is hidden on the site.
// If that file doesn't exist yet, the NOTICES list in config.js is shown instead.

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

// Fill a missing language from the other one, and sort newest first.
export function normalizeNotices(list) {
  return (Array.isArray(list) ? list : [])
    .map((n) => {
      const t = n?.text && typeof n.text === 'object' ? n.text : { en: n?.text || '' }
      const en = (t.en || '').trim()
      const bn = (t.bn || '').trim()
      return { ...n, text: { en: en || bn, bn: bn || en } }
    })
    // Deactivated in the admin panel ("active": false): kept in the file, hidden on the site.
    .filter((n) => n.text.en && n.active !== false)
    .map((n, i) => ({ n, i }))
    .sort((a, b) => {
      const da = ISO_DATE.test(a.n.date) ? a.n.date : ''
      const db = ISO_DATE.test(b.n.date) ? b.n.date : ''
      return db.localeCompare(da) || a.i - b.i
    })
    .map(({ n }) => n)
}

// "2026-12-24" -> "24 December 2026" / "২৪ ডিসেম্বর, ২০২৬". Older entries may hold { en, bn } text.
export function formatNoticeDate(date, lang) {
  if (typeof date === 'string' && ISO_DATE.test(date)) {
    return new Date(`${date}T00:00:00Z`).toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB', {
      timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric',
    })
  }
  return date && typeof date === 'object' ? date[lang] ?? date.en : date || ''
}

// -> null while loading, then the list (possibly empty).
export function useNotices() {
  const [notices, setNotices] = useState(null)
  useEffect(() => {
    let cancelled = false
    fetch(`./notices.json?t=${Date.now()}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data) => normalizeNotices(data.notices))
      // Missing file (or the dev server's index.html fallback): use config.js.
      .catch(() => normalizeNotices(NOTICES))
      .then((list) => { if (!cancelled) setNotices(list) })
    return () => { cancelled = true }
  }, [])
  return notices
}
