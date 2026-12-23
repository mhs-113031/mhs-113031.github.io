import { useCallback, useEffect, useState } from 'react'
import { previewOn } from './preview.js'

// Result files, read at runtime:
//   - per class (catalog entry has `dir`): public/results/<dir>/<class>.json, e.g. exam/2026/final/6.json
//   - older single file (no `dir`):          public/results/<id>.json
// A missing file means "not published yet".
async function loadFile(path) {
  try {
    const res = await fetch(`./results/${path}?t=${Date.now()}`, { cache: 'no-store' })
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

export const classFile = (dir, cls) => `${dir}/${encodeURIComponent(cls)}.json`

// One class file, each row tagged with its class (the file name is the class).
async function loadClass(dir, cls) {
  const s = await loadFile(classFile(dir, cls))
  if (s.status !== 'ready') return s
  const { data } = s
  const columns = data.columns.some((c) => /^class$/i.test(c.trim())) ? data.columns : ['Class', ...data.columns]
  const col = columns.find((c) => /^class$/i.test(c.trim()))
  return { status: 'ready', data: { ...data, columns, rows: data.rows.map((r) => (r[col] ? r : { ...r, [col]: cls })) } }
}

// Several class files -> one result in the same shape as a single file (rows of every class, with a Class column).
function merge(parts) {
  const ready = parts.filter((p) => p.status === 'ready')
  if (!ready.length) {
    const err = parts.find((p) => p.status === 'error')
    return err || { status: 'unpublished' }
  }
  const columns = []
  for (const p of ready) for (const c of p.data.columns) if (!columns.includes(c)) columns.push(c)
  const first = ready[0].data
  const updated = ready.map((p) => p.data.updated).filter(Boolean)
  return {
    status: 'ready',
    loaded: ready.map((p) => p.cls),
    data: { ...first, updated: updated[0] || first.updated, columns, rows: ready.flatMap((p) => p.data.rows) },
  }
}

// Load a result: with a chosen class only that class's file (the rest load when needed),
// otherwise every class of the result. A missing chosen class falls back to all classes,
// so the page can say "no result for this class" instead of a countdown.
async function load(config, cls) {
  if (!config.dir) return loadFile(`${config.id}.json`)
  const classes = config.classes || []
  if (cls && classes.includes(cls)) {
    const one = await loadClass(config.dir, cls)
    if (one.status !== 'unpublished') return one.status === 'ready' ? merge([{ ...one, cls }]) : one
  }
  const parts = await Promise.all(classes.map(async (c) => ({ ...(await loadClass(config.dir, c)), cls: c })))
  return merge(parts)
}

// Before `publishAt` a result counts as unpublished (countdown shows), even if the
// file is already uploaded, unless preview mode is on in this browser.
// `cls`: the class the visitor picked (per-class results load only that file).
export function useResults(config, cls = '') {
  const [state, setState] = useState({ status: 'loading' })
  const [tick, setTick] = useState(0)
  const { id, dir, publishAt } = config
  const classes = (config.classes || []).join(',')
  // Once every class is loaded, picking a class needs no new download.
  const key = dir ? (cls && !(state.loaded || []).includes('*') ? cls : '*') : ''

  useEffect(() => {
    let cancelled = false
    const want = key === '*' ? '' : key
    load({ id, dir, classes: classes ? classes.split(',') : [] }, want).then((s) => {
      if (cancelled) return
      if (s.status === 'ready' && !want) s = { ...s, loaded: ['*'] }
      const early = s.status === 'ready' && publishAt && Date.now() < new Date(publishAt).getTime()
      if (early) s = previewOn ? { ...s, preview: true } : { status: 'unpublished' }
      // Keep showing the old state while re-checking, unless it changed.
      setState((prev) => (prev.status === s.status && s.status !== 'ready' ? prev : s))
    })
    return () => { cancelled = true }
  }, [id, dir, classes, key, publishAt, tick])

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
