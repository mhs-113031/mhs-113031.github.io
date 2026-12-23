import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Icon from '../Icon.jsx'
import Confirm from './Confirm.jsx'
import RowMenu from './RowMenu.jsx'
import { csvToTable, tableToCSV, nowDhaka } from '../csv.js'
import { findKeyColumn, findStatusColumn, findClassColumn, findNameColumn, findMeritColumn, norm, statusKind } from '../useResults.js'
import { readResult, writeResult, deleteResult, actionsUrl, resultFile, listResultFiles, classFiles } from './github.js'
import { useNow } from '../useNow.js'
import { TEMPLATES, guideRows, normalizeTable, checkFormat } from './resultFormat.js'
import './resultEditor.css'

// Admin editor for a result. Per-class results (catalog entry with `dir`) have one file per class,
// public/results/<dir>/<class>.json: pick a class, then import, edit and publish that class alone.
// Older results have one file, public/results/<id>.json.
// Each file: overview + stats, a student list (search, pass/fail filter),
// a form to add or edit one student, and publish/discard.

const en = (v) => (v && typeof v === 'object' ? v.en : v)
// Columns of a new empty list, by kind of result
const startColumns = (kind) => TEMPLATES[kind === 'admission' ? 'admission' : 'simple'].columns
const draftKey = (id) => `mhs-draft-${id}`
const loadDraft = (id) => { try { return JSON.parse(localStorage.getItem(draftKey(id))) } catch { return null } }
const saveDraft = (id, data, baseSha) => localStorage.setItem(draftKey(id), JSON.stringify({ data, baseSha, savedAt: Date.now() }))
const clearDraft = (id) => localStorage.removeItem(draftKey(id))
const fmtTime = (iso) => new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', dateStyle: 'long', timeStyle: 'short' })

// Title/subtitle may be plain text or { en, bn }. The site shows the Bangla one only when it is filled in.
const asPair = (v) => (v && typeof v === 'object' ? { en: v.en || '', bn: v.bn || '' } : { en: v || '', bn: '' })
const fromPair = (p) => (p.bn.trim() ? { en: p.en, bn: p.bn } : p.en)

// Columns shown in the list; every column is still editable in the student form.
const SUMMARY_RE = /(class|roll|name|group|^result$|status|merit|position|total marks|percent|gpa|grade|number of fail|remarks?)/i
function summaryColumns(columns) {
  if (columns.length <= 9) return columns
  const s = columns.filter((c, i) => i < 14 && SUMMARY_RE.test(c))
  return s.length >= 3 ? s : columns.slice(0, 8)
}

// "Bangla 1st Written", "Bangla MCQ", "Bangla Result" -> subject group "Bangla"
const PART_RE = /\s+(written|mcq|total|result|practical|1st|2nd)$/i
function groupOf(c) {
  let g = c, prev
  do { prev = g; g = g.replace(PART_RE, '') } while (g !== prev)
  return g
}
function fieldGroups(columns, main) {
  const groups = new Map()
  for (const c of columns) {
    if (main.includes(c)) continue
    const g = groupOf(c)
    if (!groups.has(g)) groups.set(g, [])
    groups.get(g).push(c)
  }
  return [...groups].map(([name, cols]) => ({ name, cols }))
}
const partLabel = (c, g) => c.slice(g.length).trim() || 'Marks'
const classLabel = (v) => (/^\d+$/.test(norm(v)) ? `Class ${v}` : v)
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0)

function untilText(iso, now) {
  const ms = new Date(iso).getTime() - now
  if (ms <= 0) return 'open now'
  const m = Math.round(ms / 60000), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60)
  return `in ${d ? `${d} d ` : ''}${h ? `${h} h ` : ''}${d ? '' : `${m % 60} min`}`.trim()
}

/* ---------------- File format: guide and check ---------------- */

// Which template(s) to offer: admission has one, exams a simple one and the full marks sheet.
function TemplateButtons({ kind, onDownload }) {
  if (kind === 'admission') {
    return <button className="secondary" onClick={() => onDownload('admission')}><Icon name="download" /> Download template</button>
  }
  return (
    <div className="ff-templates">
      <button type="button" className="ff-tpl" onClick={() => onDownload('full')}>
        <Icon name="download" />
        <span><b>Full marks sheet</b><small>All subjects (Bangla 1st Written, MCQ, Total, Result…). Students get the printable result card. Use for half-yearly and final exams.</small></span>
      </button>
      <button type="button" className="ff-tpl" onClick={() => onDownload('simple')}>
        <Icon name="download" />
        <span><b>Simple</b><small>Total marks and Pass/Fail only. No printable card. Good for a quiz or surprise test.</small></span>
      </button>
    </div>
  )
}

// The columns table: what each column is for, whether it's needed, an example.
function FormatGuide({ kind, onDownload }) {
  return (
    <div className="ff-guide">
      <ol className="ff-steps">
        <li><b>Download a template</b> and open it in Excel.</li>
        <li><b>One row per {kind === 'admission' ? 'applicant' : 'student'}.</b> Keep the column names in the first row as they are. Delete the EXAMPLE rows.</li>
        <li><b>Save as “CSV UTF-8 (Comma delimited)”</b> (Excel: File → Save As → choose that type), then press <b>Import</b>.</li>
      </ol>
      <TemplateButtons kind={kind} onDownload={onDownload} />
      <div className="ff-table-wrap">
        <table className="ff-table">
          <thead><tr><th>Column</th><th>Needed</th><th>What to write</th><th>Example</th></tr></thead>
          <tbody>
            {guideRows(kind).map(([col, need, what, eg]) => (
              <tr key={col}>
                <td data-label="Column"><code>{col}</code></td>
                <td data-label="Needed">{need ? <span className="ff-need">Required</span> : <span className="muted">Optional</span>}</td>
                <td data-label="What to write">{what}</td>
                <td data-label="Example" className="ff-eg">{eg}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">Column names in Bangla (রোল, নাম, শ্রেণি, ফলাফল, মেধাস্থান…) are renamed automatically when you import. Extra columns are kept and shown in each student's details.</p>
    </div>
  )
}

// After import: what the website will read from the file, and what to fix before publishing.
function FormatCheck({ check, kind }) {
  const issues = check.problems.filter((p) => p.level !== 'info')
  const notes = check.problems.filter((p) => p.level === 'info')
  return (
    <div className={`ff-check ${check.blocking ? 'bad' : issues.length ? 'warn' : 'ok'}`}>
      <div className="ff-check-head">
        <Icon name={check.blocking ? 'warning' : issues.length ? 'info' : 'check'} />
        <b>{check.blocking ? 'Fix this before publishing' : issues.length ? 'Check these' : 'File format looks right'}</b>
        <span className="ff-roles">
          {check.roles.filter(([, c]) => c).map(([label, c]) => <span key={label} className="ri-chip" title={`Read from the “${c}” column`}>{label}: {c}</span>)}
          {kind !== 'admission' && <span className={`ri-chip ${check.card ? '' : 'off'}`}>Result card: {check.card ? 'yes' : 'no'}</span>}
        </span>
      </div>
      {(issues.length > 0 || notes.length > 0) && (
        <ul>
          {issues.map((p, i) => <li key={i} className={p.level}>{p.text}</li>)}
          {notes.map((p, i) => <li key={`n${i}`} className="info">{p.text}</li>)}
        </ul>
      )}
    </div>
  )
}

/* ---------------- Student form (add / edit one row) ---------------- */

function StudentForm({ columns, main, row, isNew, options, check, onSave, onDelete, onCancel }) {
  const [vals, setVals] = useState(() => ({ ...row }))
  const [showEmpty, setShowEmpty] = useState(isNew)
  const [error, setError] = useState('')
  const first = useRef(null)
  const groups = useMemo(() => fieldGroups(columns, main), [columns, main])
  const filled = (g) => g.cols.some((c) => String(row[c] ?? '').trim())
  const shown = showEmpty ? groups : groups.filter(filled)
  const hidden = groups.length - shown.length

  useEffect(() => {
    first.current?.focus()
    const onKey = (e) => { if (e.key === 'Escape') onCancel() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])

  const set = (c, v) => { setVals((x) => ({ ...x, [c]: v })); setError('') }
  const submit = (e) => {
    e.preventDefault()
    const problem = check(vals)
    if (problem) { setError(problem); return }
    onSave(vals)
  }
  const field = (c, label = c, i = -1) => (
    <label key={c} className="sf-field">
      <span>{label}</span>
      <input ref={i === 0 ? first : null} value={vals[c] ?? ''} onChange={(e) => set(c, e.target.value)}
        list={options[c] ? `opt-${c}` : undefined} />
    </label>
  )

  return (
    <div className="a-modal-bg" role="dialog" aria-modal="true" aria-labelledby="sf-title" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <form className="a-modal card sf" onSubmit={submit}>
        <header className="sf-head">
          <div>
            <h3 id="sf-title">{isNew ? 'Add student' : 'Edit student'}</h3>
            {!isNew && <p className="muted small">{main.slice(0, 3).map((c) => row[c]).filter(Boolean).join(' · ')}</p>}
          </div>
          <button type="button" className="sf-x" aria-label="Close" onClick={onCancel}><Icon name="close" /></button>
        </header>

        <div className="sf-body">
          <section>
            <h4>Student</h4>
            <div className="sf-grid">{main.map((c, i) => field(c, c, i))}</div>
          </section>

          {groups.length > 0 && (
            <section>
              <h4>Marks by subject</h4>
              <div className="sf-subjects">
                {shown.map((g) => (
                  <fieldset key={g.name} className="sf-subject">
                    <legend>{g.name}</legend>
                    <div className="sf-parts">{g.cols.map((c) => field(c, partLabel(c, g.name)))}</div>
                  </fieldset>
                ))}
              </div>
              {hidden > 0 && (
                <button type="button" className="link-btn sf-more" onClick={() => setShowEmpty(true)}>
                  Show {hidden} subject{hidden > 1 ? 's' : ''} with no marks
                </button>
              )}
            </section>
          )}

          {Object.entries(options).map(([c, list]) => (
            <datalist key={c} id={`opt-${c}`}>{list.map((v) => <option key={v} value={v} />)}</datalist>
          ))}
        </div>

        <footer className="sf-foot">
          {error && <p className="alert bad" role="alert">{error}</p>}
          {!isNew && <button type="button" className="danger-outline sf-del" onClick={onDelete} aria-label="Delete student"><Icon name="trash" /> <span>Delete</span></button>}
          <span className="sf-spacer" />
          <button type="button" className="secondary" onClick={onCancel}>Cancel</button>
          <button type="submit"><Icon name="check" /> {isNew ? 'Add student' : 'Save changes'}</button>
        </footer>
      </form>
    </div>
  )
}

/* ---------------- Result editor ---------------- */

// Per-class results: class tabs above the editor of the chosen class.
export default function ResultEditor({ config }) {
  const classes = config.classes || []
  const pickKey = `mhs-admin-class-${config.id}`
  const [cls, setClsState] = useState(() => {
    try { const c = sessionStorage.getItem(pickKey); if (classes.includes(c)) return c } catch { /* storage blocked */ }
    return classes[0] || ''
  })
  const setCls = (c) => { setClsState(c); try { sessionStorage.setItem(pickKey, c) } catch { /* storage blocked */ } }
  const [files, setFiles] = useState(null)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!config.dir) return
    let cancelled = false
    listResultFiles().then((f) => !cancelled && setFiles(classFiles(f, config.dir))).catch(() => !cancelled && setFiles({}))
    return () => { cancelled = true }
  }, [config.dir, tick])

  const back = <a className="re-back" href="#results"><Icon name="back" /> All results</a>
  if (!config.dir) return <>{back}<ClassEditor config={config} path={resultFile(config)} store={config.id} /></>
  if (!classes.length) {
    return (
      <section className="card">
        {back}
        <p className="alert warn">This result has no classes yet. <a href={`#results/edit/${config.id}`}>Edit details</a> and tick its classes.</p>
      </section>
    )
  }
  const hasDraft = (c) => { try { return !!localStorage.getItem(draftKey(`${config.id}/${c}`)) } catch { return false } }
  return (
    <>
      {back}
      <nav className="re-classes" aria-label="Class">
        {classes.map((c) => (
          <button key={c} type="button" className={c === cls ? 'on' : ''} aria-pressed={c === cls} onClick={() => setCls(c)}>
            <span>{classLabel(c)}</span>
            <small className={files?.[c] ? 'is-live' : ''}>
              {files === null ? '…' : files[c] ? 'Published' : 'Not uploaded'}{hasDraft(c) ? ' · draft' : ''}
            </small>
          </button>
        ))}
      </nav>
      <ClassEditor key={cls} config={config} cls={cls} path={resultFile(config, cls)} store={`${config.id}/${cls}`}
        onPublished={() => setTick((t) => t + 1)} />
    </>
  )
}

// One result file: a class of a per-class result (`cls`), or an older result's single file.
function ClassEditor({ config, cls: fileCls = '', path, store, onPublished }) {
  const id = store
  const [remote, setRemote] = useState({ status: 'loading' }) // loading | ready | error
  const [draft, setDraft] = useState(() => loadDraft(id))
  const [editing, setEditing] = useState(null) // row index | 'new'
  const [query, setQuery] = useState('')
  const [cls, setCls] = useState('') // '' = all classes
  const [verdict, setVerdict] = useState('') // '' | 'ok' | 'wait' | 'bad'
  const [onlyIssues, setOnlyIssues] = useState(false)
  const [modal, setModal] = useState(null) // {publish} | 'unpublish' | 'discard' | {deleteRow} | 'format'
  const [busy, setBusy] = useState(false)
  const [flash, setFlash] = useState(null)
  const fileRef = useRef(null)
  const publishAt = config.publishAt // set in Settings (settings.js applies it)
  const now = useNow(30000)

  const load = useCallback(async () => {
    setRemote({ status: 'loading' })
    try { setRemote({ status: 'ready', file: await readResult(path) }) } catch (e) { setRemote({ status: 'error', error: e.message }) }
  }, [path])
  useEffect(() => {
    let cancelled = false
    readResult(path)
      .then((f) => !cancelled && setRemote({ status: 'ready', file: f }))
      .catch((e) => !cancelled && setRemote({ status: 'error', error: e.message }))
    return () => { cancelled = true }
  }, [path])

  const file = remote.file // { sha, data } | null
  const working = draft?.data ?? file?.data ?? null
  const dirty = !!draft
  const staleDraft = dirty && remote.status === 'ready' && (draft.baseSha || null) !== (file?.sha || null)

  const update = (data) => {
    const d = { data: { ...data, updated: nowDhaka() }, baseSha: draft ? draft.baseSha : file?.sha || null }
    saveDraft(id, d.data, d.baseSha)
    setDraft(d)
  }

  const rows = useMemo(() => working?.rows || [], [working])
  const columns = useMemo(() => working?.columns || [], [working])
  const keyCol = columns.length ? findKeyColumn(columns) : null
  const classCol = columns.length ? findClassColumn(columns) : null
  const statusCol = columns.length ? findStatusColumn(columns) : null
  const nameCol = columns.length ? findNameColumn(columns) : null
  const main = useMemo(() => summaryColumns(columns), [columns])
  // The list shows only the key columns; every column (all marks) is in the student form.
  const shownCols = useMemo(() => {
    const merit = findMeritColumn(columns)
    const total = columns.find((c) => /^total( marks)?$/i.test(c.trim()))
    const keys = [classCol, keyCol, nameCol, statusCol, merit, total].filter((c, i, a) => c && columns.includes(c) && a.indexOf(c) === i)
    return keys.length >= 3 ? keys : main.slice(0, 6)
  }, [columns, classCol, keyCol, nameCol, statusCol, main])
  // On phones only the essentials stay; the rest is one tap away in the form.
  const essential = (c) => c === keyCol || c === nameCol || c === statusCol || c === classCol

  // Students look up their result by class + roll, so that pair must be unique.
  const rowKey = useCallback((r) => `${classCol ? norm(r[classCol]) : ''}|${norm(r[keyCol])}`, [classCol, keyCol])
  const { dupes, emptyKeys } = useMemo(() => {
    const seen = new Map()
    rows.forEach((r) => { if (norm(r[keyCol])) seen.set(rowKey(r), (seen.get(rowKey(r)) || 0) + 1) })
    return {
      dupes: new Set([...seen].filter(([, n]) => n > 1).map(([k]) => k)),
      emptyKeys: rows.filter((r) => !norm(r[keyCol])).length,
    }
  }, [rows, keyCol, rowKey])
  const isIssue = useCallback((r) => !norm(r[keyCol]) || dupes.has(rowKey(r)), [keyCol, dupes, rowKey])

  const classes = useMemo(() => {
    if (!classCol) return []
    const m = new Map()
    rows.forEach((r) => { const v = String(r[classCol] ?? '').trim(); if (v) m.set(v, (m.get(v) || 0) + 1) })
    return [...m].sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
  }, [rows, classCol])

  const inClass = useMemo(() => rows.map((r, i) => [r, i]).filter(([r]) => !cls || String(r[classCol] ?? '').trim() === cls), [rows, cls, classCol])
  const stats = useMemo(() => {
    const list = inClass.map(([r]) => r)
    const pass = statusCol ? list.filter((r) => statusKind(r[statusCol]) === 'ok').length : 0
    const fail = statusCol ? list.filter((r) => statusKind(r[statusCol]) === 'bad').length : 0
    const wait = statusCol ? list.filter((r) => statusKind(r[statusCol]) === 'wait').length : 0
    return { total: list.length, pass, fail, wait }
  }, [inClass, statusCol])

  const admission = config.kind === 'admission' || (statusCol && rows.some((r) => /(select|admit|নির্বাচিত)/i.test(r[statusCol] || '')))
  const L = admission ? { ok: 'Selected', bad: 'Not selected' } : { ok: 'Passed', bad: 'Failed' }

  const visible = useMemo(() => {
    const f = norm(query)
    return inClass.filter(([r]) =>
      (!verdict || statusKind(r[statusCol]) === verdict) &&
      (!onlyIssues || isIssue(r)) &&
      (!f || columns.some((c) => norm(r[c]).includes(f))))
  }, [inClass, verdict, statusCol, onlyIssues, isIssue, query, columns])

  // Suggestions in the form for short lists (Class, Group, Result…)
  const options = useMemo(() => {
    const o = {}
    for (const c of main) {
      const set = new Set(rows.map((r) => String(r[c] ?? '').trim()).filter(Boolean))
      if (set.size > 0 && set.size <= 12 && c !== keyCol) o[c] = [...set].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    }
    return o
  }, [main, rows, keyCol])

  const format = useMemo(() => checkFormat(columns, rows, config.kind), [columns, rows, config.kind])

  /* actions */
  const importCSV = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    try {
      let { columns: cols, rows: rs, renamed } = normalizeTable(csvToTable(await f.text()), config.kind)
      if (fileCls) {
        // This file holds one class: other classes in the CSV would end up in the wrong place.
        const cc = findClassColumn(cols)
        const other = cc ? [...new Set(rs.map((r) => String(r[cc] ?? '').trim()).filter((v) => v && norm(v) !== norm(fileCls)))] : []
        if (other.length) {
          throw new Error(`the file has students of ${other.slice(0, 4).map(classLabel).join(', ')}, but you are uploading ${classLabel(fileCls)}. `
            + `Upload one class at a time: keep only ${classLabel(fileCls)} rows (or pick that class above).`)
        }
        if (!cc) cols = ['Class', ...cols]
        const col = cc || 'Class'
        rs = rs.map((r) => ({ ...r, [col]: fileCls }))
      }
      update({ title: working?.title || en(config.title), subtitle: working?.subtitle || '', columns: cols, rows: rs })
      setCls(''); setQuery(''); setVerdict(''); setOnlyIssues(false)
      const ren = renamed.length ? ` Renamed columns: ${renamed.map(([a, b]) => `${a} → ${b}`).join(', ')}.` : ''
      setFlash({ kind: 'ok', text: `Imported ${rs.length} students from ${f.name}.${ren} Check the file format box, review, then publish.` })
    } catch (err) {
      setFlash({ kind: 'bad', text: `Import failed: ${err.message}` })
    }
  }

  const exportCSV = () => {
    const blob = new Blob([tableToCSV(columns, rows)], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${config.id}${fileCls ? `-class-${fileCls}` : ''}-result.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  // CSV for Excel with example rows; the BOM from tableToCSV keeps Bangla readable when it opens.
  const downloadTemplate = (which) => {
    const tpl = TEMPLATES[which]
    const blob = new Blob([tableToCSV(tpl.columns, tpl.rows)], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = tpl.file
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const checkRow = (vals) => {
    if (!norm(vals[keyCol])) return `${keyCol} is required: students find their result with it.`
    if (fileCls && classCol && norm(vals[classCol]) !== norm(fileCls)) return `This list is ${classLabel(fileCls)}. Change the class back to ${fileCls}, or add the student in their own class.`
    const k = rowKey(vals)
    const other = rows.findIndex((r, i) => i !== editing && rowKey(r) === k)
    if (other === -1) return null
    const who = rows[other][nameCol] ? ` (${rows[other][nameCol]})` : ''
    return `${classCol && vals[classCol] ? `${classLabel(vals[classCol])}, ` : ''}${keyCol} ${vals[keyCol]} is already used by another student${who}.`
  }

  const saveRow = (vals) => {
    const next = [...rows]
    if (editing === 'new') next.push(vals)
    else next[editing] = vals
    update({ ...working, rows: next })
    setFlash({ kind: 'ok', text: `${editing === 'new' ? 'Added' : 'Saved'} ${vals[nameCol] || `${keyCol} ${vals[keyCol]}`}. Publish when you are done.` })
    setEditing(null)
  }
  const closeForm = useCallback(() => setEditing(null), [])

  const deleteRow = (i) => {
    update({ ...working, rows: rows.filter((_, j) => j !== i) })
    setModal(null)
  }

  const setText = (field, lang, v) => update({ ...working, [field]: fromPair({ ...asPair(working[field]), [lang]: v }) })

  const publish = async () => {
    setBusy(true)
    try {
      const data = { ...working, ...(fileCls ? { class: fileCls } : {}), updated: nowDhaka() }
      const res = await writeResult(path, data, file?.sha, `Admin: publish ${config.id}${fileCls ? ` class ${fileCls}` : ''} result (${data.rows.length} rows)`)
      clearDraft(id); setDraft(null)
      setRemote({ status: 'ready', file: { sha: res.sha, data } })
      setFlash({ kind: 'ok', text: 'Published. The website updates in about 1–2 minutes.', link: actionsUrl })
      onPublished?.()
    } catch (e) {
      setFlash({ kind: 'bad', text: e.status === 409 || e.status === 422
        ? 'The result on the site was changed by someone else. Your draft is kept — reload to see their version, then publish again.'
        : `Publish failed: ${e.message}` })
    } finally { setBusy(false); setModal(null) }
  }

  const unpublish = async () => {
    setBusy(true)
    try {
      await deleteResult(path, file.sha, `Admin: remove ${config.id}${fileCls ? ` class ${fileCls}` : ''} result from site`)
      setRemote({ status: 'ready', file: null })
      onPublished?.()
      setFlash({ kind: 'ok', text: 'Removed from the website. It will show “will be published” again in about 1–2 minutes.', link: actionsUrl })
    } catch (e) {
      setFlash({ kind: 'bad', text: `Remove failed: ${e.message}` })
    } finally { setBusy(false); setModal(null) }
  }

  /* render */
  if (remote.status === 'loading') return <section className="card"><p className="muted">Loading from GitHub…</p></section>
  if (remote.status === 'error') {
    return (
      <section className="card">
        <p className="alert bad">Could not load: {remote.error}</p>
        <button onClick={load}>Retry</button>
      </section>
    )
  }

  const title = working ? asPair(working.title) : null
  const subtitle = working ? asPair(working.subtitle) : null
  const issueCount = rows.filter(isIssue).length
  const early = !!publishAt && now < new Date(publishAt).getTime()

  return (
    <>
      <section className="card re-head">
        <div className="re-head-top">
          <div className="re-head-main">
            <div className="re-title-row">
              <h2>{(title && title.en) || en(config.title)}{fileCls && <> · {classLabel(fileCls)}</>}</h2>
              {!fileCls && config.classesLabel && <span className="ri-chip">{config.classesLabel.en}</span>}
              {config.show === false && <span className="pill">Hidden from the website</span>}
              {file ? <span className="pill live">● Live on site</span> : <span className="pill soon">Not on site</span>}
              {dirty && <span className="pill draft">Unpublished changes</span>}
            </div>
            <p className="muted small">
              {file ? <>Last published {file.data.updated || '—'}</> : 'Visitors see “will be published” until you publish.'}
            </p>
          </div>
          <div className="re-head-actions">
            <button className="secondary icon-btn" onClick={load} title="Reload from GitHub" aria-label="Reload from GitHub"><Icon name="refresh" /></button>
            {file && <button className="danger-outline" onClick={() => setModal('unpublish')}>Remove from site</button>}
          </div>
        </div>

        <div className="re-open">
          <Icon name="clock" />
          <span>
            {publishAt
              ? <>Visible to students from <b>{fmtTime(publishAt)}</b> <span className="muted">({untilText(publishAt, now)})</span></>
              : <>No countdown: visible as soon as it is published</>}
          </span>
          <a href={`#results/edit/${id}`}>Edit details</a>
        </div>

        {working && rows.length > 0 && (
          <div className="re-stats">
            <div className="re-stat"><small>Students{cls && ` · ${classLabel(cls)}`}</small><b>{stats.total}</b></div>
            {statusCol && <>
              <div className="re-stat ok"><small>{L.ok}</small><b>{stats.pass}</b></div>
              {admission
                ? <div className="re-stat wait"><small>Waiting list</small><b>{stats.wait}</b></div>
                : null}
              <div className="re-stat bad"><small>{L.bad}</small><b>{stats.fail}</b></div>
              {!admission && (
                <div className="re-stat"><small>Pass rate</small><b>{pct(stats.pass, stats.pass + stats.fail)}%</b>
                  <span className="re-bar-meter" aria-hidden><i style={{ width: `${pct(stats.pass, stats.pass + stats.fail)}%` }} /></span></div>
              )}
            </>}
            {!statusCol && classCol && <div className="re-stat"><small>Classes</small><b>{classes.length}</b></div>}
          </div>
        )}
        {staleDraft && <p className="alert warn">The site version changed after this draft was started. Publishing will replace it with your draft.</p>}
      </section>

      {flash && (
        <p className={`alert ${flash.kind}`} role="status">
          {flash.text} {flash.link && <a href={flash.link} target="_blank" rel="noreferrer">Watch deploy <Icon name="external" /></a>}
          <button className="a-x" aria-label="Dismiss" onClick={() => setFlash(null)}>×</button>
        </p>
      )}

      {!working ? (
        <section className="card a-empty re-start">
          <span className="re-empty-icon" aria-hidden><Icon name="upload" /></span>
          <h3>No result yet</h3>
          <p className="muted">Upload the result as a CSV file saved from Excel.</p>
          <FormatGuide kind={config.kind} onDownload={downloadTemplate} />
          <div className="a-row">
            <button onClick={() => fileRef.current?.click()}><Icon name="upload" /> Import CSV</button>
          </div>
          <button className="link-btn re-start-empty" onClick={() => update({ title: en(config.title), subtitle: '', columns: startColumns(config.kind), rows: [] })}>
            Or start an empty list and add students one by one
          </button>
        </section>
      ) : (
        <>
          {/* Per-class results take their title from the result list (Edit details). */}
          {!fileCls && (
          <details className="card re-details">
            <summary>
              <span className="re-details-text">
                <b>Title &amp; subtitle</b>
                <small className="muted">{[title.en, subtitle.en].filter(Boolean).join(' · ') || 'Not set'}</small>
              </span>
              <span className="re-details-edit"><Icon name="edit" /> Edit</span>
            </summary>
            <div className="re-fields">
              <label><span>Title <small>English</small></span>
                <input value={title.en} onChange={(e) => setText('title', 'en', e.target.value)} placeholder={en(config.title)} />
              </label>
              <label><span>Title <small>বাংলা</small></span>
                <input value={title.bn} onChange={(e) => setText('title', 'bn', e.target.value)} placeholder="যেমন: বার্ষিক পরীক্ষার ফলাফল" />
              </label>
              <label><span>Subtitle <small>English</small></span>
                <input value={subtitle.en} onChange={(e) => setText('subtitle', 'en', e.target.value)} placeholder="e.g. Class 6 – 9" />
              </label>
              <label><span>Subtitle <small>বাংলা</small></span>
                <input value={subtitle.bn} onChange={(e) => setText('subtitle', 'bn', e.target.value)} placeholder="যেমন: ষষ্ঠ – নবম শ্রেণি" />
              </label>
            </div>
            <p className="muted small">Shown at the top of the result page. Leave Bangla empty to use the English text in both languages.</p>
          </details>
          )}

          <section className="card re-students">
            <div className="re-tools">
              <div className="re-search">
                <Icon name="search" />
                <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
                  placeholder={`Search name, ${(keyCol || 'roll').toLowerCase()}, father’s name…`} aria-label="Search students" />
              </div>
              <div className="re-tool-btns">
                <button onClick={() => setEditing('new')}><Icon name="plus" /> Add student</button>
                <button className="secondary" onClick={() => setModal('format')} title="What the file should look like"><Icon name="info" /> File format</button>
                <button className="secondary" onClick={() => fileRef.current?.click()}><Icon name="upload" /> Import</button>
                <button className="secondary" onClick={exportCSV} disabled={!rows.length}><Icon name="download" /> Export</button>
              </div>
            </div>

            {rows.length > 0 && <FormatCheck check={format} kind={config.kind} />}

            {(classes.length > 1 || statusCol) && (
              <div className="re-filters">
                {classes.length > 1 && (
                  <div className="re-seg" role="group" aria-label="Class">
                    <button className={!cls ? 'on' : ''} aria-pressed={!cls} onClick={() => setCls('')}>All <b>{rows.length}</b></button>
                    {classes.map(([c, n]) => (
                      <button key={c} className={cls === c ? 'on' : ''} aria-pressed={cls === c} onClick={() => setCls(c)}>
                        {classLabel(c)} <b>{n}</b>
                      </button>
                    ))}
                  </div>
                )}
                {statusCol && (
                  <div className="re-seg re-seg-sm" role="group" aria-label="Result">
                    <button className={!verdict ? 'on' : ''} aria-pressed={!verdict} onClick={() => setVerdict('')}>All</button>
                    <button className={verdict === 'ok' ? 'on' : ''} aria-pressed={verdict === 'ok'} onClick={() => setVerdict('ok')}>{L.ok} <b>{stats.pass}</b></button>
                    {admission && <button className={verdict === 'wait' ? 'on' : ''} aria-pressed={verdict === 'wait'} onClick={() => setVerdict('wait')}>Waiting <b>{stats.wait}</b></button>}
                    <button className={verdict === 'bad' ? 'on' : ''} aria-pressed={verdict === 'bad'} onClick={() => setVerdict('bad')}>{L.bad} <b>{stats.fail}</b></button>
                  </div>
                )}
              </div>
            )}

            {issueCount > 0 && (
              <div className="alert warn re-issue">
                <Icon name="warning" />
                <span>
                  <b>{issueCount} student{issueCount > 1 ? 's' : ''} need attention: </b>
                  {dupes.size > 0 && <>{dupes.size} {classCol ? 'class + ' : ''}{keyCol.toLowerCase()} number{dupes.size > 1 ? 's are' : ' is'} used twice</>}
                  {dupes.size > 0 && emptyKeys > 0 && ', '}
                  {emptyKeys > 0 && <>{emptyKeys} without a {keyCol.toLowerCase()}</>}. These students may not find their result.
                </span>
                <button className="secondary small" onClick={() => { setOnlyIssues(!onlyIssues); setCls(''); setVerdict('') }}>
                  {onlyIssues ? 'Show everyone' : 'Show them'}
                </button>
              </div>
            )}

            <div className="re-table">
              <table>
                <thead>
                  <tr>
                    {shownCols.map((c) => <th key={c} className={essential(c) ? '' : 'minor'}>{c}</th>)}
                    <th className="re-act"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map(([r, i]) => (
                    <tr key={i} className={isIssue(r) ? 're-flag' : ''} onClick={() => setEditing(i)}>
                      {shownCols.map((c) => (
                        <td key={c} className={`${essential(c) ? '' : 'minor'} ${c === nameCol ? 're-name' : ''}`}>
                          {c === statusCol && r[c] ? <span className={`badge ${statusKind(r[c])}`}>{r[c]}</span>
                            : c === keyCol && isIssue(r) ? <span className="re-warn" title="Duplicate or missing">{r[c] || '—'} <Icon name="warning" /></span>
                              : r[c]}
                        </td>
                      ))}
                      <td className="re-act">
                        <RowMenu label={`Actions for ${r[nameCol] || r[keyCol]}`} items={[
                          { icon: 'edit', label: 'View / edit', onClick: () => setEditing(i) },
                          { icon: 'trash', label: 'Delete', danger: true, onClick: () => setModal({ deleteRow: i }) },
                        ]} />
                      </td>
                    </tr>
                  ))}
                  {visible.length === 0 && (
                    <tr><td colSpan={shownCols.length + 1} className="re-none">
                      {rows.length ? 'No students match. Try another class, filter or search.' : 'No students yet. Use “Add student” or Import.'}
                    </td></tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="re-foot">
              <span className="muted small">
                Showing <b>{visible.length}</b> of {rows.length} students · Click a student to see all marks
              </span>
            </div>

          </section>
        </>
      )}

      <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={importCSV} />

      {dirty && (
        <div className="a-publishbar">
          <span><b>Unpublished changes</b> · {rows.length} students · saved in this browser only</span>
          <div className="a-row">
            <button className="secondary" onClick={() => setModal('discard')}>Discard</button>
            <button onClick={() => setModal({ publish: true, early })} disabled={!rows.length || editing !== null || format.blocking}
              title={format.blocking ? 'Fix the file format problems first' : undefined}><Icon name="upload" /> Publish to site</button>
          </div>
        </div>
      )}

      {editing !== null && (
        <StudentForm columns={columns} main={main} isNew={editing === 'new'} options={options} check={checkRow}
          row={editing === 'new' ? Object.fromEntries(columns.map((c) => [c, c === classCol ? cls || fileCls : ''])) : rows[editing]}
          onSave={saveRow} onCancel={closeForm}
          onDelete={() => { setModal({ deleteRow: editing }); setEditing(null) }} />
      )}

      {modal?.publish && (
        <Confirm title="Publish to the website?" confirmLabel="Publish now" busy={busy} onConfirm={publish} onCancel={() => setModal(null)}
          confirmWord={modal.early ? 'PUBLISH' : null}>
          <p>{rows.length} students will be on <b>{location.origin}/</b> within about 1–2 minutes.</p>
          {modal.early && (
            <p className="alert warn"><Icon name="warning" /> Students can only see it from <b>{fmtTime(publishAt)}</b> (countdown until then). The file itself is public on GitHub as soon as it is published.</p>
          )}
        </Confirm>
      )}
      {modal === 'format' && (
        <div className="a-modal-bg" role="dialog" aria-modal="true" aria-labelledby="ff-title" onMouseDown={(e) => e.target === e.currentTarget && setModal(null)}>
          <div className="a-modal card ff-modal">
            <header className="sf-head">
              <h3 id="ff-title">File format: {config.kind === 'admission' ? 'admission result' : 'exam result'}</h3>
              <button type="button" className="sf-x" aria-label="Close" onClick={() => setModal(null)}><Icon name="close" /></button>
            </header>
            <div className="ff-modal-body"><FormatGuide kind={config.kind} onDownload={downloadTemplate} /></div>
          </div>
        </div>
      )}
      {modal === 'unpublish' && (
        <Confirm title="Remove result from the website?" confirmLabel="Remove" danger busy={busy} confirmWord="DELETE" onConfirm={unpublish} onCancel={() => setModal(null)}>
          <p>The result file is deleted from the site. Visitors will see “will be published” again. Tip: Export first as a backup.</p>
        </Confirm>
      )}
      {modal === 'discard' && (
        <Confirm title="Discard your changes?" confirmLabel="Discard" danger onConfirm={() => { clearDraft(id); setDraft(null); setModal(null) }} onCancel={() => setModal(null)}>
          <p>All unpublished edits in this browser will be lost. The website is not affected.</p>
        </Confirm>
      )}
      {modal?.deleteRow !== undefined && (
        <Confirm title="Delete this student?" confirmLabel="Delete" danger onConfirm={() => deleteRow(modal.deleteRow)} onCancel={() => setModal(null)}>
          <p><b>{main.map((c) => rows[modal.deleteRow]?.[c]).filter(Boolean).slice(0, 4).join(' · ')}</b></p>
          <p className="muted small">This changes your draft. Nothing changes on the website until you publish.</p>
        </Confirm>
      )}
    </>
  )
}
