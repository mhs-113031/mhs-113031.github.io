import { useCallback, useEffect, useMemo, useState } from 'react'
import Icon from '../Icon.jsx'
import Confirm from './Confirm.jsx'
import RowMenu from './RowMenu.jsx'
import { deleteResult, actionsUrl, listResultFiles, classFiles, resultPath } from './github.js'
import { useCatalog, prettyTime } from './catalogApi.js'
import {
  CLASS_OPTIONS, DEFAULT_EXAM_TYPES, buildResult, examName, makeDir, makeId, sortEntries, typeSlug,
} from '../results.js'
import './resultsManager.css'

// Admin: the list of results. Add an admission or exam result for any year, change its details
// (exam name, classes, publish time, shown on the site) or delete it. Saved to public/results/catalog.json.
// An exam's name is typed (with suggestions); older entries get theirs from examTypes by `type`.

const DHAKA = 'Asia/Dhaka'
const toInput = (iso) => (iso ? new Date(iso).toLocaleString('sv-SE', { timeZone: DHAKA }).replace(' ', 'T').slice(0, 16) : '')
const fromInput = (v) => (v ? `${v}:00+06:00` : null)
const thisYear = () => Number(new Date().toLocaleString('en-CA', { timeZone: DHAKA }).slice(0, 4))

/* ---------------- Add / edit one result ---------------- */

export function EntryForm({ entry, catalog, files, onSave, onCancel, busy }) {
  const isNew = !entry
  const types = catalog.examTypes
  // Name suggestions: the known exam types (English and Bangla).
  const known = useMemo(() => {
    const m = new Map()
    for (const t of [...(types || []), ...DEFAULT_EXAM_TYPES]) if (!m.has(t.name.en.toLowerCase())) m.set(t.name.en.toLowerCase(), t.name)
    return [...m.values()]
  }, [types])
  const [v, setV] = useState(() => {
    if (!entry) {
      return { kind: 'exam', year: String(thisYear()), name: { en: '', bn: '' }, classes: ['6', '7', '8', '9'], publishAt: null, examTitle: '', show: true }
    }
    const e = structuredClone(entry)
    if (e.kind === 'exam') e.name = { ...examName(e, types) }
    return e
  })
  // Typing a known name ("Half Yearly") fills in its Bangla name.
  const setName = (lang, val) => {
    const match = lang === 'en' && known.find((n) => n.en.toLowerCase() === val.trim().toLowerCase())
    set('name', match ? { en: match.en, bn: v.name.bn || match.bn } : { ...v.name, [lang]: val })
  }
  // The type id follows the English name for new exams; an existing exam keeps its own.
  const typed = v.kind === 'exam' ? { ...v, type: isNew ? typeSlug(v.name?.en) : v.type } : v
  const [error, setError] = useState('')
  const set = (k, val) => { setV((x) => ({ ...x, [k]: val })); setError('') }
  const taken = catalog.results.map((r) => r.id)
  const id = isNew ? makeId(typed, taken) : entry.id
  const preview = buildResult({ ...typed, id }, types)
  const sameKind = catalog.results.filter((r) => r.id !== entry?.id && r.kind === v.kind && String(r.year) === String(v.year)
    && (v.kind === 'admission' || examName(r, types).en.toLowerCase() === (v.name?.en || '').trim().toLowerCase()))

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onCancel() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])

  const submit = (e) => {
    e.preventDefault()
    if (!/^\d{4}$/.test(String(v.year)) || v.year < 2000 || v.year > 2100) return setError('Enter the year as 4 digits, e.g. 2027.')
    if (v.kind === 'exam' && !v.name?.en?.trim()) return setError('Type the exam name, e.g. Half Yearly.')
    if (!v.classes.length) return setError('Tick at least one class.')
    // The folder of the class files is fixed when the result is created (older results keep their single file).
    const dir = entry ? entry.dir : makeDir(typed, catalog.results.map((r) => r.dir).filter(Boolean))
    const out = { id, kind: v.kind, year: String(v.year), classes: [...v.classes].sort((a, b) => a - b), publishAt: v.publishAt || null, show: v.show !== false }
    if (dir) out.dir = dir
    if (v.kind === 'exam') {
      out.type = typed.type
      out.name = { en: v.name.en.trim(), bn: v.name.bn.trim() || v.name.en.trim() }
      if (v.examTitle?.trim()) out.examTitle = v.examTitle.trim()
    }
    if (entry?.title) out.title = entry.title
    onSave(out)
  }
  // Classes being unticked that already have a published file (the file stays public until removed).
  const uploaded = entry?.dir ? classFiles(files, entry.dir) : {}
  const dropped = Object.keys(uploaded).filter((c) => !v.classes.includes(c))
  const toggleClass = (c) => set('classes', v.classes.includes(c) ? v.classes.filter((x) => x !== c) : [...v.classes, c])

  return (
    <div className="a-modal-bg" role="dialog" aria-modal="true" aria-labelledby="ef-title" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <form className="a-modal card ef" onSubmit={submit}>
        <header className="ef-head">
          <h3 id="ef-title">{isNew ? 'New result' : `Edit: ${preview.label.en}`}</h3>
          <button type="button" className="sf-x" aria-label="Close" onClick={onCancel}><Icon name="close" /></button>
        </header>
        <div className="ef-body">
          {isNew && (
            <div className="ef-field">
              <span className="ef-label">Type of result</span>
              <div className="ef-kinds" role="radiogroup">
                {[['exam', 'exam', 'Exam'], ['admission', 'admission', 'Admission']].map(([k, icon, label]) => (
                  <label key={k} className={`ef-kind ${v.kind === k ? 'on' : ''}`}>
                    <input type="radio" name="kind" checked={v.kind === k} onChange={() => set('kind', k)} />
                    <Icon name={icon} /><span><b>{label}</b></span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="ef-row">
            <label className="ef-field ef-year">
              <span className="ef-label">Year</span>
              <input type="number" inputMode="numeric" min="2000" max="2100" value={v.year} onChange={(e) => set('year', e.target.value)} required />
            </label>
            {v.kind === 'exam' && (
              <label className="ef-field">
                <span className="ef-label">Exam name</span>
                <input value={v.name?.en || ''} onChange={(e) => setName('en', e.target.value)} list="ef-names"
                  placeholder="e.g. Half Yearly" autoFocus={isNew} />
              </label>
            )}
          </div>
          {v.kind === 'exam' && (
            <label className="ef-field">
              <span className="ef-label">Exam name in Bangla <small className="muted">optional</small></span>
              <input lang="bn" value={v.name?.bn || ''} onChange={(e) => setName('bn', e.target.value)} list="ef-names-bn"
                placeholder="যেমন: অর্ধবার্ষিক" />
            </label>
          )}
          <datalist id="ef-names">{known.map((n) => <option key={n.en} value={n.en} />)}</datalist>
          <datalist id="ef-names-bn">{known.map((n) => <option key={n.en} value={n.bn} />)}</datalist>

          <div className="ef-field">
            <span className="ef-label">Classes <small className="muted">shown on the website next to the result</small></span>
            <div className="ef-classes">
              {CLASS_OPTIONS.map((c) => (
                <label key={c} className={`ef-class ${v.classes.includes(c) ? 'on' : ''}`}>
                  <input type="checkbox" checked={v.classes.includes(c)} onChange={() => toggleClass(c)} /> Class {c}
                </label>
              ))}
            </div>
          </div>

          {dropped.length > 0 && (
            <p className="alert warn">Class {dropped.join(', ')} already has a published result. Unticking hides it on the website,
              but the file stays public on GitHub: open the result and use “Remove from site” for that class first.</p>
          )}

          <div className="ef-field">
            <span className="ef-label">When can students see it?</span>
            <label className="st-opt">
              <input type="radio" name="when" checked={!!v.publishAt}
                onChange={() => set('publishAt', fromInput(toInput(new Date(Date.now() + 86400000).toISOString()).slice(0, 11) + '10:00'))} />
              <span>Countdown until</span>
              <input type="datetime-local" value={toInput(v.publishAt)} disabled={!v.publishAt}
                onChange={(e) => e.target.value && set('publishAt', fromInput(e.target.value))} aria-label="Publish date and time (Bangladesh time)" />
              <small className="muted">Bangladesh time</small>
            </label>
            <label className="st-opt">
              <input type="radio" name="when" checked={!v.publishAt} onChange={() => set('publishAt', null)} />
              <span>As soon as it is published (no countdown)</span>
            </label>
          </div>

          <label className="ef-check">
            <input type="checkbox" checked={v.show !== false} onChange={(e) => set('show', e.target.checked)} />
            <span><b>Show on the website</b><small className="muted">Untick while you prepare it.</small></span>
          </label>

          {v.kind === 'exam' && (
            <details className="ef-more">
              <summary>Printable result card</summary>
              <label className="ef-field">
                <span className="ef-label">Exam name on the card <small className="muted">leave empty for “{preview.card.examTitle}”</small></span>
                <input lang="bn" value={v.examTitle || ''} onChange={(e) => set('examTitle', e.target.value)} placeholder={preview.card.examTitle} />
              </label>
            </details>
          )}

          {sameKind.length > 0 && (
            <p className="alert warn">There is already {v.kind === 'admission' ? 'an admission result' : `a ${preview.typeName.en} exam`} for {v.year}. Saving adds another one.</p>
          )}
        </div>
        <footer className="sf-foot">
          {error && <p className="alert bad" role="alert">{error}</p>}
          <span className="sf-spacer" />
          <button type="button" className="secondary" onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="submit" disabled={busy}><Icon name="check" /> {busy ? 'Saving…' : isNew ? 'Create result' : 'Save details'}</button>
        </footer>
      </form>
    </div>
  )
}

/* ---------------- Results list ---------------- */

export default function ResultsManager({ onChange }) {
  const cat = useCatalog(onChange)
  const [files, setFiles] = useState(null) // { 'public/results/…json': sha } of uploaded result files
  const [form, setForm] = useState(null) // 'new' | entry
  const [del, setDel] = useState(null)
  const [busy, setBusy] = useState(false)
  const [flash, setFlash] = useState(null)
  const [now] = useState(() => Date.now())

  const loadFiles = useCallback(() => {
    listResultFiles().then(setFiles).catch(() => setFiles({}))
  }, [])
  useEffect(() => { loadFiles() }, [loadFiles])

  // #results/edit/<id> (from a result's "Edit details") opens that result's details.
  useEffect(() => {
    if (cat.status !== 'ready') return
    const m = window.location.hash.match(/^#results\/edit\/(.+)$/)
    if (!m) return
    window.history.replaceState(null, '', '#results')
    const e = cat.data.results.find((r) => r.id === decodeURIComponent(m[1]))
    if (e) setForm(e) // eslint-disable-line react-hooks/set-state-in-effect -- one-time open from the address
  }, [cat.status, cat.data])

  const types = cat.data?.examTypes
  const built = useMemo(() => (cat.data ? sortEntries(cat.data.results, types).map((e) => buildResult(e, types)) : []), [cat.data, types])

  if (cat.status === 'loading') return <section className="card"><p className="muted">Loading the result list…</p></section>
  if (cat.status === 'error') return <section className="card"><p className="alert bad">Could not load: {cat.error}</p><button onClick={cat.load}>Try again</button></section>

  const run = async (fn, okText) => {
    setBusy(true); setFlash(null)
    try { await fn(); setFlash({ kind: 'ok', text: okText }) } catch (e) {
      setFlash({ kind: 'bad', text: e.status === 409 || e.status === 422 ? 'Someone else changed the result list meanwhile. Press Reload and try again.' : `Could not save: ${e.message}` })
    } finally { setBusy(false) }
  }

  const saveEntry = (entry) => run(async () => {
    const isNew = !cat.data.results.some((r) => r.id === entry.id)
    const results = isNew ? [...cat.data.results, entry] : cat.data.results.map((r) => (r.id === entry.id ? entry : r))
    const name = buildResult(entry, types).label.en
    await cat.save({ ...cat.data, results }, `Admin: ${isNew ? 'add' : 'update'} result ${name}`)
    setForm(null)
  }, form === 'new' ? 'Created. Open it to import the students, then publish.' : 'Saved. The website updates in about a minute.')

  const removeEntry = (r) => run(async () => {
    for (const f of Object.values(classFiles(files, r.dir))) await deleteResult(f.path, f.sha, `Admin: delete ${r.id} result file`)
    if (files?.[resultPath(r.id)]) await deleteResult(r.id, files[resultPath(r.id)], `Admin: delete ${r.id} result file`)
    await cat.save({ ...cat.data, results: cat.data.results.filter((x) => x.id !== r.id) }, `Admin: remove result ${r.label.en}`)
    try { for (const k of [r.id, ...(r.classes || []).map((c) => `${r.id}/${c}`)]) localStorage.removeItem(`mhs-draft-${k}`) } catch { /* ignore */ }
    setDel(null); loadFiles()
  }, 'Deleted. The website updates in about a minute.')


  const status = (r) => {
    const up = files ? !!files[resultPath(r.id)] || Object.keys(classFiles(files, r.dir)).length > 0 : null
    const before = r.publishAt && new Date(r.publishAt).getTime() > now
    return { up, before, live: up && !before }
  }

  return (
    <div className="rm">
      <section className="card rm-head">
        <div>
          <h2>Results</h2>
          <p className="muted small">Add a result, open it to import the students, then publish.
            {!cat.exists && ' (The list is not saved yet: showing the 2026 results.)'}</p>
        </div>
        <div className="a-row">
          <button className="secondary icon-btn" onClick={() => { cat.load(); loadFiles() }} title="Reload" aria-label="Reload"><Icon name="refresh" /></button>
          <button onClick={() => setForm('new')}><Icon name="plus" /> New result</button>
        </div>
      </section>

      {flash && (
        <p className={`alert ${flash.kind}`} role="status">
          {flash.text} {flash.kind === 'ok' && <a href={actionsUrl} target="_blank" rel="noreferrer">Watch deploy <Icon name="external" /></a>}
          <button className="a-x" aria-label="Dismiss" onClick={() => setFlash(null)}><Icon name="close" /></button>
        </p>
      )}

      {built.length === 0 ? (
        <section className="card a-empty"><h3>No results yet</h3><p className="muted">Press <b>+</b> to add the first one.</p></section>
      ) : (
        <section className="card rm-card">
          <table className="rm-table">
            <thead>
              <tr><th>Result</th><th>Year</th><th>Classes</th><th>Status</th><th>Opens</th><th><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody>
              {built.map((r) => {
                const s = status(r)
                const entry = cat.data.results.find((e) => e.id === r.id)
                const open = () => { window.location.hash = `#result/${r.id}` }
                return (
                  <tr key={r.id} className={r.show ? '' : 'is-hidden'} onClick={open}>
                    <td>
                      <a className="rm-name" href={`#result/${r.id}`} onClick={(e) => e.stopPropagation()}>
                        <Icon name={r.icon} /> {r.kind === 'exam' ? r.typeName.en : 'Admission'}
                      </a>
                    </td>
                    <td data-label="Year">{r.year}</td>
                    <td data-label="Classes">{r.classesLabel ? r.classesLabel.en.replace(/^Class /, '') : '—'}</td>
                    <td data-label="Status">
                      {!r.show ? <span className="pill">Hidden</span>
                        : s.up === null ? <span className="pill">…</span>
                          : s.live ? <span className="pill live">● Live</span>
                            : s.up ? <span className="pill draft">Uploaded</span>
                              : <span className="pill soon">Not uploaded</span>}
                    </td>
                    <td data-label="Opens" className="muted">{r.publishAt ? prettyTime(r.publishAt) : 'Right away'}</td>
                    <td className="rm-act">
                      <RowMenu label={`Actions for ${r.label.en}`} items={[
                        { icon: 'folder', label: 'Open', onClick: open },
                        { icon: 'edit', label: 'Edit details', onClick: () => setForm(entry) },
                        { icon: 'trash', label: 'Delete', danger: true, onClick: () => setDel(r) },
                      ]} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </section>
      )}

      {form && (
        <EntryForm entry={form === 'new' ? null : form} catalog={cat.data} files={files} busy={busy}
          onSave={saveEntry} onCancel={() => setForm(null)} />
      )}
      {del && (
        <Confirm title={`Delete ${del.label.en}?`} confirmLabel="Delete" danger busy={busy} confirmWord="DELETE"
          onConfirm={() => removeEntry(del)} onCancel={() => setDel(null)}>
          <p>The result is removed from the list{files?.[del.id] ? ' and its uploaded students are deleted from the website' : ''}.
            {del.id === 'exam' || del.id === 'admission' ? ' Old links to it will stop working.' : ''}</p>
          {files?.[del.id] && <p className="muted small">Tip: open it and use Export first to keep a copy.</p>}
        </Confirm>
      )}
    </div>
  )
}

