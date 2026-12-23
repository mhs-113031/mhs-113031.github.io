#!/usr/bin/env node
// Convert an Excel-exported CSV into a result file the website reads.
//
// Usage:
//   node scripts/csv-to-json.mjs <input.csv> <folder> ["Title"] ["Subtitle"] [--class 6]
//   node scripts/csv-to-json.mjs <input.csv> <admission|exam> ["Title"] ["Subtitle"]   (older single file)
//
// <folder> is the result's "dir" in catalog.json, e.g. admission/2027 or exam/2026/final:
// one file per class is written, public/results/<folder>/<class>.json, split by the Class column
// (a CSV without a Class column needs --class).
//
// Example:
//   node scripts/csv-to-json.mjs ~/Downloads/admission.csv admission/2027 "Admission Result 2027" --class 6
//
// In Excel: File > Save As > "CSV UTF-8 (Comma delimited)" so Bangla text is kept.
// The first row must be the column headers (e.g. Roll, Name, Class, Status, Merit Position).
// Include a column with "Roll" in its name: that is what students search by.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { csvToTable, nowDhaka } from '../src/csv.js'

const argv = process.argv.slice(2)
const ci = argv.indexOf('--class')
const onlyClass = ci === -1 ? '' : String(argv.splice(ci, 2)[1] || '')
const [input, name, title = '', subtitle = ''] = argv
const perClass = !!name && name.includes('/')
if (!input || !(perClass || ['admission', 'exam'].includes(name)) || (ci !== -1 && !onlyClass)) {
  console.error('Usage: node scripts/csv-to-json.mjs <input.csv> <folder, e.g. admission/2027> ["Title"] ["Subtitle"] [--class 6]')
  process.exit(1)
}

let columns, rows
try {
  ({ columns, rows } = csvToTable(readFileSync(input, 'utf8')))
} catch (e) {
  console.error(e.message)
  process.exit(1)
}

const out = {
  title,
  subtitle,
  updated: nowDhaka(),
  columns,
  rows,
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
let dest = resolve(root, 'public/results', `${name}.json`)
if (perClass) {
  // One file per class, each row keeping its Class.
  let classCol = columns.find((c) => /^class$/i.test(c.trim()))
  if (!classCol && !onlyClass) { console.error('The CSV has no Class column: add --class 6 (the class of every row).'); process.exit(1) }
  if (!classCol) { classCol = 'Class'; out.columns = columns = ['Class', ...columns] }
  const groups = new Map()
  for (const r of rows) {
    const c = String(r[classCol] ?? '').trim() || onlyClass
    if (!c) { console.error(`A row has no class (${JSON.stringify(r).slice(0, 80)}…).`); process.exit(1) }
    if (onlyClass && c !== onlyClass) { console.error(`--class ${onlyClass}, but a row is Class ${c}.`); process.exit(1) }
    if (!groups.has(c)) groups.set(c, [])
    groups.get(c).push({ ...r, [classCol]: c })
  }
  dest = resolve(root, 'public/results', name)
  mkdirSync(dest, { recursive: true })
  for (const [c, list] of groups) writeFileSync(resolve(dest, `${c}.json`), JSON.stringify({ ...out, class: c, rows: list }, null, 2) + '\n')
  console.log(`Classes: ${[...groups].map(([c, l]) => `${c} (${l.length})`).join(', ')}`)
} else {
  mkdirSync(dirname(dest), { recursive: true })
  writeFileSync(dest, JSON.stringify(out, null, 2) + '\n')
}

const key = columns.find((c) => /roll/i.test(c))
const sci = key && rows.filter((r) => /e\+/i.test(r[key]))
if (sci?.length) console.warn(`WARNING: ${sci.length} "${key}" values look like Excel scientific notation (e.g. ${sci[0][key]}). Format that column as Text in Excel and re-export.`)
console.log(`Wrote ${rows.length} rows to ${dest}`)
console.log(`Columns: ${columns.join(' | ')}`)
console.log(key ? `Search column: ${key}` : `WARNING: no "Roll" column; search will use "${columns[0]}"`)
