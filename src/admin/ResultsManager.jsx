import { useCallback, useEffect, useMemo, useState } from 'react'
import Icon from '../Icon.jsx'
import Confirm from './Confirm.jsx'
import { GITHUB } from '../config.js'
import { deleteResult, actionsUrl } from './github.js'
import { useCatalog, prettyTime } from './catalogApi.js'
import { api } from './peopleApi.js'
import {
  CLASS_OPTIONS, buildResult, makeId, sortEntries,
} from '../results.js'
import './resultsManager.css'

// Admin: the list of results, year by year. Add an admission or exam result for any year,
// change its details (exam, classes, publish time, shown on the site), delete it, and manage
// the exam types (Quiz, Half Yearly, Final, Surprise Test…). Saved to public/results/catalog.json.

const DHAKA = 'Asia/Dhaka'
const toInput = (iso) => (iso ? new Date(iso).toLocaleString('sv-SE', { timeZone: DHAKA }).replace(' ', 'T').slice(0, 16) : '')
const fromInput = (v) => (v ? `${v}:00+06:00` : null)
const thisYear = () => Number(new Date().toLocaleString('en-CA', { timeZone: DHAKA }).slice(0, 4))
const slug = (s) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/* ---------------- Add / edit one result ---------------- */

export function EntryForm({ entry, catalog, onSave, onCancel, busy }) {
  const isNew = !entry
  const types = catalog.examTypes
  const [v, setV] = useState(() => entry ? structuredClone(entry) : {
    kind: 'exam', year: String(thisYear()), type: types[0]?.id || '', classes: ['6', '7', '8', '9'],
    publishAt: null, examTitle: '', show: true,
  })
  const [error, setError] = useState('')
  const set = (k, val) => { setV((x) => ({ ...x, [k]: val })); setError('') }
  const taken = catalog.results.map((r) => r.id)
  const id = isNew ? makeId(v, taken) : entry.id
  const preview = buildResult({ ...v, id }, types)
  const sameKind = catalog.results.filter((r) => r.id !== entry?.id && r.kind === v.kind && String(r.year) === String(v.year) && (v.kind === 'admission' || r.type === v.type))

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onCancel() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])

  const submit = (e) => {
    e.preventDefault()
    if (!/^\d{4}$/.test(String(v.year)) || v.year < 2000 || v.year > 2100) return setError('Enter the year as 4 digits, e.g. 2027.')
    if (v.kind === 'exam' && !v.type) return setError('Choose the exam.')
    const out = { id, kind: v.kind, year: String(v.year), classes: [...v.classes].sort((a, b) => a - b), publishAt: v.publishAt || null, show: v.show !== false }
    if (v.kind === 'exam') { out.type = v.type; if (v.examTitle?.trim()) out.examTitle = v.examTitle.trim() }
    if (entry?.title) out.title = entry.title
    onSave(out)
  }
  const toggleClass = (c) => set('classes', v.classes.includes(c) ? v.classes.filter((x) => x !== c) : [...v.classes, c])

  return (
    <div className="a-modal-bg" role="dialog" aria-modal="true" aria-labelledby="ef-title" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <form className="a-modal card ef" onSubmit={submit}>
        <header className="ef-head">
          <h3 id="ef-title">{isNew ? 'New result' : `Details: ${preview.label.en}`}</h3>
          <button type="button" className="sf-x" aria-label="Close" onClick={onCancel}><Icon name="close" /></button>
        </header>
        <div className="ef-body">
          {isNew && (
            <div className="ef-field">
              <span className="ef-label">Type of result</span>
              <div className="ef-kinds" role="radiogroup">
                {[['exam', 'exam', 'Exam result', 'Quiz, Half Yearly, Final…'], ['admission', 'admission', 'Admission result', 'Selected students for the next year']].map(([k, icon, label, hint]) => (
                  <label key={k} className={`ef-kind ${v.kind === k ? 'on' : ''}`}>
                    <input type="radio" name="kind" checked={v.kind === k} onChange={() => set('kind', k)} />
                    <Icon name={icon} /><span><b>{label}</b><small>{hint}</small></span>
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
                <span className="ef-label">Exam</span>
                <select value={v.type} onChange={(e) => set('type', e.target.value)} disabled={!isNew && entry.id === 'exam'}>
                  {types.map((t) => <option key={t.id} value={t.id}>{t.name.en} · {t.name.bn}</option>)}
                </select>
              </label>
            )}
          </div>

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

          {v.kind === 'exam' && (
            <label className="ef-field">
              <span className="ef-label">Exam name on the printable result card <small className="muted">leave empty for “{preview.card.examTitle}”</small></span>
              <input lang="bn" value={v.examTitle || ''} onChange={(e) => set('examTitle', e.target.value)} placeholder={preview.card.examTitle} />
            </label>
          )}

          <label className="ef-check">
            <input type="checkbox" checked={v.show !== false} onChange={(e) => set('show', e.target.checked)} />
            <span><b>Show on the website</b><small className="muted">Untick while you prepare it: it stays out of the menu and the result lists.</small></span>
          </label>

          <div className="ef-preview">
            <Icon name={preview.icon} />
            <span>
              <b>{preview.label.en}</b> · <span lang="bn">{preview.label.bn}</span>
              {preview.classesLabel && <> · {preview.classesLabel.en}</>}
              <small className="muted">Web address: …/#{id}{isNew ? '' : ' (stays the same)'}</small>
            </span>
          </div>
          {sameKind.length > 0 && (
            <p className="alert warn">There is already {v.kind === 'admission' ? 'an admission result' : `a ${preview.typeName.en} exam`} for {v.year}. Saving makes another one.</p>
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

/* ---------------- Exam types ---------------- */

function ExamTypes({ catalog, onSave, busy }) {
  const [list, setList] = useState(() => structuredClone(catalog.examTypes))
  const [add, setAdd] = useState({ en: '', bn: '' })
  const used = (id) => catalog.results.filter((r) => r.type === id).length
  const dirty = JSON.stringify(list) !== JSON.stringify(catalog.examTypes)
  const valid = list.every((t) => t.name.en.trim())
  const setName = (i, lang, val) => setList((l) => l.map((t, j) => (j === i ? { ...t, name: { ...t.name, [lang]: val } } : t)))
  const move = (i, d) => setList((l) => { const n = [...l]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n })
  const addType = (e) => {
    e.preventDefault()
    let id = slug(add.en) || 'exam'
    for (let n = 2; list.some((t) => t.id === id); n++) id = `${slug(add.en)}-${n}`
    setList((l) => [...l, { id, name: { en: add.en.trim(), bn: add.bn.trim() || add.en.trim() } }])
    setAdd({ en: '', bn: '' })
  }

  return (
    <section className="card rm-types">
      <div className="rm-types-head">
        <div>
          <h3><Icon name="exam" /> Exam types</h3>
          <p className="muted small">The exams you can choose for a result. Renaming changes the name everywhere; a type in use can’t be removed.</p>
        </div>
        {dirty && (
          <div className="a-row">
            <button className="secondary" onClick={() => setList(structuredClone(catalog.examTypes))} disabled={busy}>Undo</button>
            <button onClick={() => onSave(list)} disabled={busy || !valid}>{busy ? 'Saving…' : 'Save exam types'}</button>
          </div>
        )}
      </div>
      <ul className="rm-type-list">
        {list.map((t, i) => (
          <li key={t.id}>
            <input value={t.name.en} onChange={(e) => setName(i, 'en', e.target.value)} aria-label="Name in English" placeholder="English" />
            <input lang="bn" value={t.name.bn} onChange={(e) => setName(i, 'bn', e.target.value)} aria-label="Name in Bangla" placeholder="বাংলা" />
            <span className="rm-used muted small">{used(t.id) ? `${used(t.id)} result${used(t.id) > 1 ? 's' : ''}` : 'not used'}</span>
            <span className="rm-type-btns">
              <button className="re-icon" aria-label="Move up" title="Move up" disabled={i === 0} onClick={() => move(i, -1)}><Icon name="up" /></button>
              <button className="re-icon" aria-label="Move down" title="Move down" disabled={i === list.length - 1} onClick={() => move(i, 1)}><Icon name="down" /></button>
              <button className="re-icon re-del" aria-label={`Remove ${t.name.en}`} title={used(t.id) ? 'In use' : 'Remove'} disabled={used(t.id) > 0 || list.length === 1}
                onClick={() => setList((l) => l.filter((_, j) => j !== i))}><Icon name="trash" /></button>
            </span>
          </li>
        ))}
      </ul>
      <form className="rm-type-add" onSubmit={addType}>
        <input value={add.en} onChange={(e) => setAdd({ ...add, en: e.target.value })} placeholder="New exam, e.g. Model Test" aria-label="New exam name in English" />
        <input lang="bn" value={add.bn} onChange={(e) => setAdd({ ...add, bn: e.target.value })} placeholder="বাংলা, যেমন মডেল টেস্ট" aria-label="New exam name in Bangla" />
        <button className="secondary" type="submit" disabled={!add.en.trim()}><Icon name="plus" /> Add</button>
      </form>
    </section>
  )
}

/* ---------------- Results list ---------------- */

export default function ResultsManager({ onChange }) {
  const cat = useCatalog(onChange)
  const [files, setFiles] = useState(null) // { id: sha } of uploaded result files
  const [year, setYear] = useState('')
  const [form, setForm] = useState(null) // 'new' | entry
  const [del, setDel] = useState(null)
  const [busy, setBusy] = useState(false)
  const [flash, setFlash] = useState(null)
  const [now] = useState(() => Date.now())

  const loadFiles = useCallback(() => {
    api(`/contents/public/results?ref=${GITHUB.branch}&t=${Date.now()}`)
      .then((list) => setFiles(Object.fromEntries(list.filter((f) => f.name.endsWith('.json')).map((f) => [f.name.slice(0, -5), f.sha]))))
      .catch(() => setFiles({}))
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
  const years = [...new Set(built.map((r) => r.year))].sort((a, b) => b - a)
  const shownYears = year ? [year] : years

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
    if (isNew) setYear('')
  }, form === 'new' ? 'Created. Open it to import the students, then publish.' : 'Saved. The website updates in about a minute.')

  const removeEntry = (r) => run(async () => {
    if (files?.[r.id]) await deleteResult(r.id, files[r.id], `Admin: delete ${r.id} result file`)
    await cat.save({ ...cat.data, results: cat.data.results.filter((x) => x.id !== r.id) }, `Admin: remove result ${r.label.en}`)
    try { localStorage.removeItem(`mhs-draft-${r.id}`) } catch { /* ignore */ }
    setDel(null); loadFiles()
  }, 'Deleted. The website updates in about a minute.')

  const saveTypes = (examTypes) => run(() => cat.save({ ...cat.data, examTypes }, 'Admin: update exam types'), 'Exam types saved.')

  const status = (r) => {
    const up = files ? !!files[r.id] : null
    const before = r.publishAt && new Date(r.publishAt).getTime() > now
    return { up, before, live: up && !before }
  }

  return (
    <div className="rm">
      <section className="card rm-head">
        <div>
          <h2>Results</h2>
          <p className="muted small">Every admission and exam result, year by year. Create one, import its students, then publish.
            {!cat.exists && ' (The list is not saved yet: showing the 2026 results.)'}</p>
        </div>
        <div className="a-row">
          <button className="secondary" onClick={() => { cat.load(); loadFiles() }}><Icon name="refresh" /> Reload</button>
          <button onClick={() => setForm('new')}><Icon name="plus" /> New result</button>
        </div>
      </section>

      {flash && (
        <p className={`alert ${flash.kind}`} role="status">
          {flash.text} {flash.kind === 'ok' && <a href={actionsUrl} target="_blank" rel="noreferrer">Watch deploy <Icon name="external" /></a>}
          <button className="a-x" aria-label="Dismiss" onClick={() => setFlash(null)}>×</button>
        </p>
      )}

      {years.length > 1 && (
        <div className="re-seg" role="group" aria-label="Year">
          <button className={!year ? 'on' : ''} aria-pressed={!year} onClick={() => setYear('')}>All years</button>
          {years.map((y) => (
            <button key={y} className={year === y ? 'on' : ''} aria-pressed={year === y} onClick={() => setYear(y)}>
              {y} <b>{built.filter((r) => r.year === y).length}</b>
            </button>
          ))}
        </div>
      )}

      {built.length === 0 && (
        <section className="card a-empty"><h3>No results yet</h3><p className="muted">Press “New result” to add the first one.</p></section>
      )}

      {shownYears.map((y) => (
        <section key={y} className="card rm-year">
          <h3>{y}</h3>
          <ul className="rm-list">
            {built.filter((r) => r.year === y).map((r) => {
              const s = status(r)
              const entry = cat.data.results.find((e) => e.id === r.id)
              return (
                <li key={r.id} className={r.show ? '' : 'is-hidden'}>
                  <a className="rm-open" href={`#result/${r.id}`}>
                    <span className={`rm-ico ${s.live ? 'live' : ''}`} aria-hidden><Icon name={r.icon} /></span>
                    <span className="rm-text">
                      <b>{r.kind === 'exam' ? `${r.typeName.en} exam` : 'Admission'}</b>
                      <span className="rm-meta">
                        {r.classesLabel && <span className="ri-chip">{r.classesLabel.en}</span>}
                        <span className="muted small">#{r.id}</span>
                      </span>
                    </span>
                  </a>
                  <span className="rm-status">
                    {!r.show && <span className="pill">Hidden</span>}
                    {s.up === null ? <span className="pill">…</span>
                      : s.live ? <span className="pill live">● Live</span>
                        : s.up ? <span className="pill draft">Uploaded</span>
                          : <span className="pill soon">Not uploaded</span>}
                    <small className="muted">{r.publishAt ? `${s.before ? 'Opens' : 'Opened'} ${prettyTime(r.publishAt)}` : 'No countdown'}</small>
                  </span>
                  <span className="rm-btns">
                    <a className="rm-openbtn" href={`#result/${r.id}`}>Open <Icon name="next" /></a>
                    <button className="re-icon" aria-label={`Edit details of ${r.label.en}`} title="Edit details" onClick={() => setForm(entry)}><Icon name="edit" /></button>
                    <button className="re-icon re-del" aria-label={`Delete ${r.label.en}`} title="Delete" onClick={() => setDel(r)}><Icon name="trash" /></button>
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      ))}

      <ExamTypes key={JSON.stringify(cat.data.examTypes)} catalog={cat.data} onSave={saveTypes} busy={busy} />

      {form && (
        <EntryForm entry={form === 'new' ? null : form} catalog={cat.data} busy={busy}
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

