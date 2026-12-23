import { useCallback, useEffect, useState } from 'react'
import { previewOn } from './preview.js'

// Loads public/results/<name>.json at runtime.
// A missing file means "not published yet".
async function load(name) {
  try {
    const res = await fetch(`./results/${name}.json?t=${Date.now()}`, { cache: 'no-store' })
    if (res.status === 404) return { status: 'unpublished' }
    if (!res.ok) return { status: 'error', error: `HTTP ${res.status}` }
    const data = await res.json()
    if (!Array.isArray(data.rows) || data.rows.length === 0) return { status: 'unpublished' }
    const columns = data.columns?.length ? data.columns : Object.keys(data.rows[0])
    return { status: 'ready', data: { ...data, columns } }
  } catch (err) {
    // Dev servers may serve index.html for missing files -> JSON parse error.
    if (err instanceof SyntaxError) return { status: 'unpublished' }
    return { status: 'error', error: 'Network problem' }
  }
}

// Before `publishAt` a result counts as unpublished (countdown shows), even if the
// file is already uploaded, unless preview mode is on in this browser.
export function useResults(name, publishAt) {
  const [state, setState] = useState({ status: 'loading' })
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    load(name).then((s) => {
      if (cancelled) return
      const early = s.status === 'ready' && publishAt && Date.now() < new Date(publishAt).getTime()
      if (early) s = previewOn ? { ...s, preview: true } : { status: 'unpublished' }
      // Keep showing the old state while re-checking, unless it changed.
      setState((prev) => (prev.status === s.status && s.status !== 'ready' ? prev : s))
    })
    return () => { cancelled = true }
  }, [name, publishAt, tick])

  const reload = useCallback(() => setTick((t) => t + 1), [])
  return { ...state, reload }
}

// Pick the column used for "search by roll".
export function findKeyColumn(columns) {
  return (
    columns.find((c) => /roll/i.test(c)) ||
    columns.find((c) => /(id|serial|reg)/i.test(c)) ||
    columns[0]
  )
}

export const findNameColumn = (columns) => columns.find((c) => /name/i.test(c))
export const findStatusColumn = (columns) => columns.find((c) => /(status|result|remarks?)/i.test(c))
// A "Class" column splits one file into classes: students pick a class, then type their roll.
export const findClassColumn = (columns) => columns.find((c) => /^class$/i.test(c.trim()))
export const findMeritColumn = (columns) => columns.find((c) => /(merit|position|rank|serial)/i.test(c))

// Normalize for matching: Unicode form, Bangla digits -> ASCII, trim, lowercase,
// and drop leading zeros on pure numbers (Excel strips them).
export function norm(v) {
  let s = String(v ?? '')
    .normalize('NFD') // য় typed as য+় must match the precomposed letter
    .replace(/[\u09E6-\u09EF]/g, (d) => String(d.charCodeAt(0) - 0x09e6))
    .trim()
    .toLowerCase()
  if (/^\d+$/.test(s)) s = s.replace(/^0+(?=\d)/, '')
  return s
}

// Classify a status value: 'ok' | 'wait' | 'bad' | 'neutral'
export function statusKind(value) {
  const v = norm(value)
  if (!v) return 'neutral'
  if (/wait/.test(v)) return 'wait'
  if (/(fail|not|reject|absent|cancel|ফেল|অকৃতকার্য|অনুপস্থিত)/.test(v)) return 'bad'
  if (/(select|pass|admit|merit|qualif|promot|gpa|পাস|উত্তীর্ণ|নির্বাচিত)/.test(v)) return 'ok'
  return 'neutral'
}

// True when the result file has per-subject columns the result card understands.
export const hasMarksSheet = (columns) => columns.includes('Bangla 1st Written') && columns.includes('Bangla Total')
