import { useCallback, useEffect, useMemo, useState } from 'react'
import { readPeople, writePeople, uploadPhoto, deletePhoto, resizePhoto } from './peopleApi.js'
import { PLACEHOLDER_PHOTO } from '../usePeople.js'
import { actionsUrl } from './github.js'
import PrivateDetails from './PrivateDetails.jsx'
import Icon from '../Icon.jsx'

// Teachers & Staff editor: add, edit, reorder and remove people, with photos.
// Saves public/people/people.json (and photos in public/people/photos/) to GitHub.
// PUBLIC data only — phone numbers and birth dates are refused here.

const GROUPS = [
  { id: 'teachers', label: 'Teachers' },
  { id: 'staff', label: 'Staff' },
]
const PRESETS = {
  teachers: [
    ['প্রধান শিক্ষক', 'Head Teacher'],
    ['সহকারী প্রধান শিক্ষক', 'Assistant Head Teacher'],
    ['সিনিয়র শিক্ষক', 'Senior Teacher'],
    ['সহকারী শিক্ষক', 'Assistant Teacher'],
    ['খণ্ডকালীন শিক্ষক', 'Part-time Teacher'],
  ],
  staff: [
    ['অফিস সহকারী', 'Office Assistant'],
    ['অফিস সহায়ক', 'Office Helper'],
    ['ল্যাব সহকারী', 'Lab Assistant'],
    ['লাইব্রেরিয়ান', 'Librarian'],
    ['নিরাপত্তাকর্মী', 'Security Guard'],
    ['আয়া', 'Attendant (Aya)'],
    ['পরিচ্ছন্নতাকর্মী', 'Cleaner'],
  ],
}
const EMPTY = { name: { bn: '', en: '' }, role: { bn: '', en: '' }, subject: { bn: '', en: '' }, photo: '' }
const newId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' })

// Refuse anything that looks like a phone number or a date: this list is public.
const ASCII = (s) => String(s || '').replace(/[\u09E6-\u09EF]/g, (d) => String(d.charCodeAt(0) - 0x09e6))
function privateLooking(p) {
  const text = [p.name, p.role, p.subject].flatMap((o) => Object.values(o || {})).map(ASCII).join(' ')
  if (/(\+?88)?0?1[3-9]\d{2}[-\s]?\d{6}/.test(text) || /\d{7,}/.test(text)) return 'a phone number'
  if (/\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b/.test(text)) return 'a date'
  return ''
}

// Clean a person for saving: drop empty optional fields.
function tidy(p) {
  const out = { id: p.id, name: { bn: p.name.bn.trim(), en: p.name.en.trim() }, role: { bn: p.role.bn.trim(), en: p.role.en.trim() } }
  if (p.subject?.bn?.trim() || p.subject?.en?.trim()) out.subject = { bn: p.subject.bn.trim(), en: p.subject.en.trim() }
  out.photo = p.photo || ''
  return out
}

function PersonForm({ initial, group, onSave, onCancel }) {
  const [p, setP] = useState(() => ({ ...EMPTY, ...initial, name: { ...EMPTY.name, ...initial.name },
    role: { ...EMPTY.role, ...initial.role }, subject: { ...EMPTY.subject, ...initial.subject } }))
  const [g, setG] = useState(group)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [err, setErr] = useState('')
  const set = (k, lang) => (e) => setP((o) => ({ ...o, [k]: { ...o[k], [lang]: e.target.value } }))
  const preview = p.newPhoto || (p.photo ? `../${p.photo}` : `../${PLACEHOLDER_PHOTO}`)

  const pickPhoto = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setPhotoBusy(true)
    try {
      setP((o) => ({ ...o, newPhoto: null }))
      const dataUrl = await resizePhoto(f)
      setP((o) => ({ ...o, newPhoto: dataUrl, removePhoto: false }))
      setErr('')
    } catch (x) {
      setErr(x.message)
    } finally {
      setPhotoBusy(false)
    }
  }

  const submit = (e) => {
    e.preventDefault()
    if (!p.name.bn.trim() && !p.name.en.trim()) return setErr('Enter the name.')
    const bad = privateLooking(p)
    if (bad) return setErr(`This looks like ${bad}. This list is public: keep phone numbers and birth dates out of it.`)
    onSave(p, g)
  }

  const preset = PRESETS[g].findIndex(([bn]) => bn === p.role.bn)
  return (
    <div className="a-modal-bg" role="dialog" aria-modal="true" aria-labelledby="pf-title">
      <form className="a-modal card pf" onSubmit={submit}>
        <h3 id="pf-title">{initial.id ? 'Edit person' : 'Add person'}</h3>
        <div className="pf-grid">
          <div className="pf-photo">
            <img src={preview} alt="" width="160" height="160" />
            <label className="a-file">
              <input type="file" accept="image/*" onChange={pickPhoto} />
              <span className="button-like small">{photoBusy ? 'Preparing…' : p.photo || p.newPhoto ? 'Change photo' : <><Icon name="camera" /> Add photo</>}</span>
            </label>
            {(p.photo || p.newPhoto) && (
              <button type="button" className="link-btn" onClick={() => setP((o) => ({ ...o, newPhoto: null, photo: '', removePhoto: true }))}>Remove photo</button>
            )}
            <p className="muted tiny">Any photo works: it is cropped square and made smaller automatically.</p>
          </div>
          <div className="pf-fields">
            <label>Group
              <select value={g} onChange={(e) => setG(e.target.value)}>
                {GROUPS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
              </select>
            </label>
            <label>Name (Bangla)
              <input lang="bn" value={p.name.bn} onChange={set('name', 'bn')} placeholder="যেমন: মোঃ রহিম উদ্দিন" autoFocus />
            </label>
            <label>Name (English) <small className="muted">optional, shown on the English site</small>
              <input value={p.name.en} onChange={set('name', 'en')} placeholder="e.g. Md. Rahim Uddin" />
            </label>
            <label>Designation
              <select value={preset < 0 ? '' : preset}
                onChange={(e) => {
                  const v = PRESETS[g][e.target.value]
                  if (v) setP((o) => ({ ...o, role: { bn: v[0], en: v[1] } }))
                }}>
                <option value="">— Choose, or type below —</option>
                {PRESETS[g].map(([bn, en], i) => <option key={bn} value={i}>{bn} · {en}</option>)}
              </select>
            </label>
            <div className="pf-two">
              <input lang="bn" value={p.role.bn} onChange={set('role', 'bn')} placeholder="পদবি (বাংলা)" aria-label="Designation (Bangla)" />
              <input value={p.role.en} onChange={set('role', 'en')} placeholder="Designation (English)" aria-label="Designation (English)" />
            </div>
            <label>Subject <small className="muted">optional</small></label>
            <div className="pf-two">
              <input lang="bn" value={p.subject.bn} onChange={set('subject', 'bn')} placeholder="বিষয় (যেমন: গণিত)" aria-label="Subject (Bangla)" />
              <input value={p.subject.en} onChange={set('subject', 'en')} placeholder="Subject (e.g. Mathematics)" aria-label="Subject (English)" />
            </div>
          </div>
        </div>
        <p className="muted tiny"><Icon name="lock" /> This list is public. Phone numbers and birth dates stay in the private file below.</p>
        {err && <p className="a-error">{err}</p>}
        <div className="a-modal-actions">
          <button type="button" className="secondary" onClick={onCancel}>Cancel</button>
          <button type="submit" disabled={photoBusy}>{initial.id ? 'Done' : 'Add'}</button>
        </div>
      </form>
    </div>
  )
}

export default function PeopleView() {
  const [remote, setRemote] = useState({ status: 'loading' })
  const [work, setWork] = useState(null) // { teachers: [], staff: [] }, people may carry newPhoto/removePhoto
  const [removed, setRemoved] = useState([]) // photo paths to delete on save
  const [group, setGroup] = useState('teachers')
  const [editing, setEditing] = useState(null) // { group, index } ; index -1 = new
  const [busy, setBusy] = useState('')
  const [flash, setFlash] = useState(null)

  const load = useCallback(async () => {
    try {
      const f = await readPeople()
      const data = f?.data || { teachers: [], staff: [] }
      setRemote({ status: 'ready', sha: f?.sha || null, data })
      setWork({ teachers: data.teachers || [], staff: data.staff || [] })
      setRemoved([])
    } catch (e) {
      setRemote({ status: 'error', error: e.message })
    }
  }, [])
  useEffect(() => {
    let cancelled = false
    readPeople()
      .then((f) => {
        if (cancelled) return
        const data = f?.data || { teachers: [], staff: [] }
        setRemote({ status: 'ready', sha: f?.sha || null, data })
        setWork({ teachers: data.teachers || [], staff: data.staff || [] })
      })
      .catch((e) => !cancelled && setRemote({ status: 'error', error: e.message }))
    return () => { cancelled = true }
  }, [])

  const dirty = useMemo(() => {
    if (!work || remote.status !== 'ready') return false
    const strip = (l) => l.map(({ newPhoto, removePhoto, ...p }) => (newPhoto || removePhoto ? { ...p, changed: 1 } : p))
    return JSON.stringify({ t: strip(work.teachers), s: strip(work.staff) })
      !== JSON.stringify({ t: remote.data.teachers || [], s: remote.data.staff || [] })
  }, [work, remote])

  useEffect(() => {
    if (!dirty) return
    const warn = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  if (remote.status === 'loading') return <section className="card"><p className="muted">Loading teachers &amp; staff from GitHub…</p></section>
  if (remote.status === 'error') {
    return (
      <section className="card">
        <p className="a-error">Could not load the list: {remote.error}</p>
        <button onClick={load}>Try again</button>
      </section>
    )
  }

  const list = work[group]
  const update = (g, fn) => setWork((w) => ({ ...w, [g]: fn(w[g]) }))
  const move = (i, d) => update(group, (l) => {
    const j = i + d
    if (j < 0 || j >= l.length) return l
    const c = [...l]; [c[i], c[j]] = [c[j], c[i]]; return c
  })
  const remove = (i) => {
    const p = list[i]
    if (!window.confirm(`Remove ${p.name.bn || p.name.en} from ${group}?`)) return
    if (p.photo) setRemoved((r) => [...r, p.photo])
    update(group, (l) => l.filter((_, k) => k !== i))
  }
  const saveForm = (p, g) => {
    const { index } = editing
    const old = index >= 0 ? work[editing.group][index] : null
    if (old?.photo && (p.removePhoto || p.newPhoto)) setRemoved((r) => [...r, old.photo])
    const person = { ...p, id: p.id || newId(), photo: p.newPhoto || p.removePhoto ? '' : p.photo }
    setWork((w) => {
      const next = { ...w }
      if (index >= 0 && g === editing.group) {
        next[g] = w[g].map((x, k) => (k === index ? person : x))
      } else {
        if (index >= 0) next[editing.group] = w[editing.group].filter((_, k) => k !== index)
        next[g] = [...w[g], person]
      }
      return next
    })
    setGroup(g)
    setEditing(null)
  }

  const publish = async () => {
    setBusy('Saving…')
    setFlash(null)
    try {
      const out = { updated: today(), teachers: [], staff: [] }
      for (const g of ['teachers', 'staff']) {
        for (const p of work[g]) {
          let photo = p.photo || ''
          if (p.newPhoto) {
            setBusy(`Uploading photo of ${p.name.bn || p.name.en}…`)
            photo = await uploadPhoto(p.newPhoto, `${p.id}-${Date.now().toString(36)}.jpg`, `Teachers & staff: photo of ${p.name.en || p.id}`)
          }
          out[g].push(tidy({ ...p, photo }))
        }
      }
      setBusy('Saving the list…')
      const res = await writePeople(out, remote.sha, 'Update teachers & staff (admin panel)')
      const used = new Set([...out.teachers, ...out.staff].map((p) => p.photo))
      for (const path of removed) if (!used.has(path)) await deletePhoto(path, 'Teachers & staff: remove old photo')
      setRemote({ status: 'ready', sha: res.sha, data: out })
      setWork({ teachers: out.teachers, staff: out.staff })
      setRemoved([])
      setFlash({ kind: 'ok', text: 'Saved. The website updates in about a minute.' })
    } catch (e) {
      setFlash({ kind: 'bad', text: e.status === 409 || e.status === 422
        ? 'Someone else changed the list meanwhile. Your changes were not saved: press “Reload from site”, then make them again.'
        : `Could not save: ${e.message}` })
    } finally {
      setBusy('')
    }
  }

  return (
    <>
      <section className="card">
        <div className="a-status">
          <div>
            <h2 style={{ margin: 0 }}>Teachers &amp; Staff</h2>
            <p className="muted small">
              Shown on the public site (People → Teachers / Staff).
              {remote.data.updated && <> Last saved {remote.data.updated}.</>}
            </p>
          </div>
          <div className="a-status-actions">
            <button className="secondary" onClick={() => setEditing({ group, index: -1 })}><Icon name="plus" /> Add person</button>
            <button onClick={publish} disabled={!dirty || !!busy}>{busy || (dirty ? 'Save to site' : 'Saved')}</button>
          </div>
        </div>
        {dirty && !busy && (
          <p className="alert warn">You have unsaved changes. Press <b>Save to site</b> to publish them.
            {' '}<button className="link-btn" onClick={() => { if (window.confirm('Discard your unsaved changes?')) load() }}>Discard</button></p>
        )}
        {flash && (
          <p className={`alert ${flash.kind === 'ok' ? 'ok' : 'bad'}`}>
            {flash.text} {flash.kind === 'ok' && <a href={actionsUrl} target="_blank" rel="noreferrer">See progress <Icon name="external" /></a>}
            {flash.kind === 'bad' && <> <button className="link-btn" onClick={load}>Reload from site</button></>}
          </p>
        )}
        <div className="chips">
          {GROUPS.map((g) => (
            <button key={g.id} className={`chip ${group === g.id ? 'on' : ''}`} onClick={() => setGroup(g.id)}>
              {g.label} <b>{work[g.id].length}</b>
            </button>
          ))}
        </div>
        {list.length === 0 ? (
          <p className="muted">No one here yet. Press <b>Add person</b>.</p>
        ) : (
          <ul className="pe-list">
            {list.map((p, i) => (
              <li key={p.id || i}>
                <img src={p.newPhoto || `../${p.photo || PLACEHOLDER_PHOTO}`} alt="" width="52" height="52" />
                <div className="pe-text">
                  <b lang="bn">{p.name.bn || p.name.en}</b>
                  <span className="muted small">{[p.role?.bn, p.subject?.bn || p.subject?.en].filter(Boolean).join(' · ')}</span>
                  {(p.newPhoto || p.removePhoto) && <span className="pe-tag">photo not saved yet</span>}
                </div>
                <div className="pe-actions">
                  <button className="secondary icon" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up"><Icon name="up" /></button>
                  <button className="secondary icon" onClick={() => move(i, 1)} disabled={i === list.length - 1} aria-label="Move down"><Icon name="down" /></button>
                  <button className="secondary" onClick={() => setEditing({ group, index: i })}>Edit</button>
                  <button className="danger-outline" onClick={() => remove(i)}>Remove</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <PrivateDetails />

      {editing && (
        <PersonForm
          initial={editing.index >= 0 ? work[editing.group][editing.index] : { ...EMPTY }}
          group={editing.group}
          onSave={saveForm}
          onCancel={() => setEditing(null)}
        />
      )}
    </>
  )
}
