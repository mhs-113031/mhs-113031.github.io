#!/usr/bin/env node
// Move results to one file per class (run once, then commit the changes).
//
// Usage:
//   node scripts/split-results.mjs            show what would change
//   node scripts/split-results.mjs --write    do it
//
// For every entry in public/results/catalog.json that has no `dir` yet:
//   - gives it a folder: exam/<year>/<exam> or admission/<year>
//   - splits public/results/<id>.json (if it exists) by its Class column into
//     public/results/<dir>/<class>.json, then deletes the old file
//   - adds any class found in the file to the entry's class list
// A file without a Class column goes to the entry's only class; with several classes it stops.

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const RES = resolve(ROOT, 'public/results')
const CATALOG = resolve(RES, 'catalog.json')
const write = process.argv.includes('--write')

const slug = (s) => String(s || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'exam'
const json = (data) => JSON.stringify(data, null, 2) + '\n'

const catalog = JSON.parse(readFileSync(CATALOG, 'utf8'))
const taken = catalog.results.map((r) => r.dir).filter(Boolean)
const plan = []

for (const e of catalog.results) {
  if (e.dir) continue
  const base = e.kind === 'admission' ? `admission/${e.year}` : `exam/${e.year}/${slug(e.type || e.name?.en)}`
  let dir = base
  for (let n = 2; taken.includes(dir); n++) dir = `${base}-${n}`
  taken.push(dir)
  e.dir = dir

  const old = resolve(RES, `${e.id}.json`)
  if (!existsSync(old)) { plan.push(`${e.id}: folder ${dir} (no file yet)`); continue }
  const data = JSON.parse(readFileSync(old, 'utf8'))
  const columns = data.columns?.length ? data.columns : Object.keys(data.rows?.[0] || {})
  const classCol = columns.find((c) => /^class$/i.test(c.trim()))
  const classes = (e.classes || []).map(String)
  const groups = new Map()
  for (const r of data.rows || []) {
    const c = String((classCol && r[classCol]) || '').trim() || (classes.length === 1 ? classes[0] : '')
    if (!c) {
      console.error(`${e.id}.json: a row has no class and the result has ${classes.length} classes. Add a Class column first.`)
      process.exit(1)
    }
    if (!groups.has(c)) groups.set(c, [])
    groups.get(c).push(classCol ? r : { Class: c, ...r })
  }
  const cols = classCol ? columns : ['Class', ...columns]
  for (const [c, rows] of groups) {
    const file = resolve(RES, dir, `${c}.json`)
    if (existsSync(file)) { console.error(`${file} already exists; not overwriting.`); process.exit(1) }
    plan.push(`${e.id}: ${rows.length} students -> ${dir}/${c}.json`)
    if (write) {
      mkdirSync(dirname(file), { recursive: true })
      writeFileSync(file, json({ ...data, class: c, columns: cols, rows }))
    }
    if (!classes.includes(c)) classes.push(c)
  }
  e.classes = classes.sort((a, b) => a - b)
  plan.push(`${e.id}: delete ${e.id}.json`)
  if (write) rmSync(old)
}

if (!plan.length) { console.log('Nothing to do: every result already has its own folder.'); process.exit(0) }
console.log(plan.join('\n'))
if (write) { writeFileSync(CATALOG, json(catalog)); console.log('Updated catalog.json. Review with git status, then commit.') }
else console.log('\nDry run. Add --write to do it.')
