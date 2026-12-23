// The result list ("catalog"): every result page the site has, year by year.
// Edited in the admin panel (Results) and saved to public/results/catalog.json:
//
// {
//   "examTypes": [{ "id": "final", "name": { "en": "Final", "bn": "বার্ষিক" } }, …],
//   "results": [
//     { "id": "exam", "kind": "exam", "year": "2026", "type": "final", "classes": ["6","7","8","9"],
//       "name": { "en": "Final", "bn": "বার্ষিক" },  (optional: the exam's own name, typed in the admin panel;
//                                                     without it the name comes from examTypes by `type`)
//       "publishAt": "2026-12-24T11:00:00+06:00", "examTitle": "বার্ষিক পরীক্ষা-২০২৬", "show": true },
//     { "id": "admission-2027", "kind": "admission", "year": "2027", "classes": ["6"], "publishAt": null, "show": true }
//   ]
// }
//
// Each entry's students are stored one file per class under its `dir` (set once when the entry is
// created and never changed, so editing the year or name can't move published files):
//     public/results/<dir>/<class>.json      e.g. exam/2026/final/6.json, admission/2027/6.json
// Entries without `dir` still use the older single file public/results/<id>.json.
//
// Both pages load it before they first render (after settings.json) and rebuild RESULTS in place,
// so the rest of the code keeps reading RESULTS. Each result's data is public/results/<id>.json.
// Without the file, the two 2026 results from config.js are used, with the publish times and
// card title from settings.json (as before the result list existed).
import { RESULTS } from './config.js'
import { bnDate } from './settings.js'

export const CATALOG_PATH = 'public/results/catalog.json'
export const RESERVED_IDS = ['catalog']
export const CLASS_OPTIONS = ['6', '7', '8', '9', '10']

export const DEFAULT_EXAM_TYPES = [
  { id: 'quiz', name: { en: 'Quiz', bn: 'কুইজ' } },
  { id: 'half-yearly', name: { en: 'Half Yearly', bn: 'অর্ধবার্ষিক' } },
  { id: 'final', name: { en: 'Final', bn: 'বার্ষিক' } },
  { id: 'surprise', name: { en: 'Surprise Test', bn: 'সারপ্রাইজ টেস্ট' } },
]

// Current exam types (filled by applyCatalog; read by the admin panel)
export const EXAM_TYPES = structuredClone(DEFAULT_EXAM_TYPES)

const BN = '০১২৩৪৫৬৭৮৯'
export const bnNum = (s) => String(s ?? '').replace(/\d/g, (d) => BN[d])

// ["6","7","8","9"] -> { en: 'Class 6–9', bn: 'ষষ্ঠ–নবম শ্রেণি' } style label ("Class 6, 8" when not a run)
const BN_CLASS = { 6: 'ষষ্ঠ', 7: 'সপ্তম', 8: 'অষ্টম', 9: 'নবম', 10: 'দশম' }
export function classesLabel(classes) {
  const list = [...new Set((classes || []).map(String))].sort((a, b) => a - b)
  if (!list.length) return null
  const run = list.length > 2 && list.every((c, i) => i === 0 || Number(c) === Number(list[i - 1]) + 1)
  const bnName = (c) => BN_CLASS[c] || bnNum(c)
  if (list.length === 1) return { en: `Class ${list[0]}`, bn: `${bnName(list[0])} শ্রেণি` }
  if (run) return { en: `Class ${list[0]}–${list.at(-1)}`, bn: `${bnName(list[0])}–${bnName(list.at(-1))} শ্রেণি` }
  return { en: `Class ${list.join(', ')}`, bn: `${list.map(bnName).join(', ')} শ্রেণি` }
}

export const typeName = (typeId, types = EXAM_TYPES) =>
  types.find((t) => t.id === typeId)?.name || { en: typeId || 'Exam', bn: typeId || 'পরীক্ষা' }

// An exam's name: its own (typed in the admin panel), else its type's name.
export const examName = (e, types = EXAM_TYPES) => (e.name?.en
  ? { en: e.name.en, bn: e.name.bn || e.name.en }
  : typeName(e.type, types))

// "Half Yearly" -> "half-yearly" (the exam's type id, used in new result ids)
export const typeSlug = (s) => String(s || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'exam'

// The id (and data file name) for a new result. Never changes once created.
export function makeId(entry, taken = []) {
  const base = entry.kind === 'admission' ? `admission-${entry.year}` : `exam-${entry.year}-${entry.type}`
  let id = base.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '')
  if (RESERVED_IDS.includes(id)) id = `${id}-1`
  let n = 2
  const start = id
  while (taken.includes(id)) id = `${start}-${n++}`
  return id
}

// The folder for a new entry's class files: exam/<year>/<exam>, admission/<year>; "-2" etc. if taken.
export function makeDir(entry, taken = []) {
  const base = entry.kind === 'admission'
    ? `admission/${entry.year}`
    : `exam/${entry.year}/${typeSlug(entry.type || entry.name?.en)}`
  let dir = base.toLowerCase().replace(/[^a-z0-9/-]+/g, '-')
  let n = 2
  while (taken.includes(dir)) dir = `${base}-${n++}`
  return dir
}

// Catalog entry -> what the pages read (label, title, menu path, card, …)
export function buildResult(e, types = EXAM_TYPES) {
  const year = String(e.year || '')
  const y = { en: year, bn: bnNum(year) }
  const classes = (e.classes || []).map(String)
  const common = {
    id: e.id, kind: e.kind, year, type: e.type || null, classes, show: e.show !== false, dir: e.dir || null,
    publishAt: e.publishAt || null, classesLabel: classesLabel(classes),
  }
  if (e.kind === 'admission') {
    return {
      ...common,
      icon: 'admission',
      label: { en: `Admission ${year}`, bn: `ভর্তি ${y.bn}` },
      menu: [{ en: 'Admission', bn: 'ভর্তি' }, y],
      title: e.title || { en: `Admission Result ${year}`, bn: `ভর্তি পরীক্ষার ফলাফল ${y.bn}` },
      description: {
        en: 'Check whether you have been selected for admission.',
        bn: 'ভর্তির জন্য নির্বাচিত হয়েছেন কিনা দেখুন।',
      },
      pendingText: {
        en: `The admission result for ${year} will be published soon. Please check back later.`,
        bn: `${y.bn} সালের ভর্তির ফলাফল শীঘ্রই প্রকাশিত হবে। পরে আবার দেখুন।`,
      },
    }
  }
  const t = examName(e, types)
  return {
    ...common,
    icon: 'exam',
    typeName: t,
    label: { en: `${t.en} Exam ${year}`, bn: `${t.bn} পরীক্ষা ${y.bn}` },
    menu: [{ en: 'Exam', bn: 'পরীক্ষা' }, y, t],
    title: e.title || { en: `${t.en} Exam ${year} Result`, bn: `${t.bn} পরীক্ষা ${y.bn}-এর ফলাফল` },
    description: {
      en: `Check your ${t.en.toLowerCase()} exam result.`,
      bn: `${t.bn} পরীক্ষার ফলাফল দেখুন।`,
    },
    pendingText: {
      en: `The ${t.en.toLowerCase()} exam result will be published soon. Please check back later.`,
      bn: `${t.bn} পরীক্ষার ফলাফল শীঘ্রই প্রকাশিত হবে। পরে আবার দেখুন।`,
    },
    // Printable result card (used when the sheet has subject marks)
    card: {
      examTitle: e.examTitle || `${t.bn} পরীক্ষা-${y.bn}`,
      publishedOn: e.publishAt ? bnDate(e.publishAt) : '',
    },
  }
}

// Admission first, then exams; newest year first; exam types in their list order.
export function sortEntries(list, types = EXAM_TYPES) {
  const order = (t) => { const i = types.findIndex((x) => x.id === t); return i === -1 ? 99 : i }
  return [...list].sort((a, b) =>
    (a.kind === 'admission' ? 0 : 1) - (b.kind === 'admission' ? 0 : 1) ||
    Number(b.year) - Number(a.year) ||
    order(a.type) - order(b.type) ||
    String(a.id).localeCompare(String(b.id)))
}

// The 2026 results as the site had them before the result list (config.js + settings.json).
// Called before RESULTS is rebuilt, so it reads the values applySettings put there.
function legacyEntries() {
  return RESULTS.filter((r) => !r.kind).map((r) => (r.id === 'admission'
    ? { id: 'admission', kind: 'admission', year: '2026', classes: [], publishAt: r.publishAt || null, show: true }
    : {
      id: r.id, kind: 'exam', year: '2026', type: 'final', classes: ['6', '7', '8', '9'],
      publishAt: r.publishAt || null, examTitle: r.card?.examTitle || '', show: true,
    }))
}

// The catalog as stored (for the admin panel to edit): the file, or the legacy defaults.
let current = null
export const currentCatalog = () => structuredClone(current)

// Rebuild RESULTS (in place) from a catalog. `all`: keep hidden results too (admin panel).
export function applyCatalog(cat, { all = false } = {}) {
  const types = Array.isArray(cat?.examTypes) && cat.examTypes.length ? cat.examTypes : DEFAULT_EXAM_TYPES
  const entries = Array.isArray(cat?.results) ? cat.results : (current?.results || legacyEntries())
  current = { examTypes: structuredClone(types), results: structuredClone(entries) }
  EXAM_TYPES.splice(0, EXAM_TYPES.length, ...structuredClone(types))
  const built = sortEntries(entries, types).map((e) => buildResult(e, types)).filter((r) => all || r.show)
  RESULTS.splice(0, RESULTS.length, ...built)
}

// Fetch the catalog (url relative to the page). Never throws; null when missing or unreadable.
export async function fetchCatalog(url) {
  try {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 15000)
    const res = await fetch(`${url}?t=${Date.now()}`, { cache: 'no-store', signal: ctrl.signal })
    clearTimeout(timer)
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null // missing file (dev servers answer with index.html), offline, or bad JSON
  }
}

// Years that have results, newest first
export const resultYears = (list = RESULTS) => [...new Set(list.map((r) => r.year).filter(Boolean))].sort((a, b) => b - a)
