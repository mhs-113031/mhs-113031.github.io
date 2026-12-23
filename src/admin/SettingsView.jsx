import { useEffect, useMemo, useState } from 'react'
import { readJson, writeJson, actionsUrl } from './github.js'
import { SETTINGS_PATH, defaultSettings, applySettings } from '../settings.js'
import Icon from '../Icon.jsx'

// The site's settings: school details and contacts (publish times are set per result in Results).
// The file's old "results" publish times are kept as they are (see settings.js).
// Saved to public/settings.json; the site reads it on every visit.


// Fill anything missing in a saved file from the defaults, so every field has a value.
function complete(saved) {
  const d = defaultSettings()
  const s = saved || {}
  const school = { ...d.school }
  for (const [k, v] of Object.entries(s.school || {})) {
    school[k] = typeof d.school[k] === 'object' ? { ...d.school[k], ...v } : String(v ?? '')
  }
  const results = {}
  for (const id of Object.keys(d.results)) results[id] = { ...d.results[id], ...(s.results?.[id] || {}) }
  return { school, results }
}

function validate(s) {
  const errs = []
  if (!s.school.name.en.trim() && !s.school.name.bn.trim()) errs.push('School name is empty.')
  const phone = s.school.contact.replace(/[\s-]/g, '')
  if (phone && !/^\+?\d{10,15}$/.test(phone)) errs.push('Admin phone: use digits only, e.g. +8801XXXXXXXXX.')
  if (s.school.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.school.email)) errs.push('Email: enter a valid address, e.g. school@gmail.com.')
  if (s.school.facebook && !/^https:\/\/(www\.|m\.)?facebook\.com\/.+/.test(s.school.facebook)) errs.push('Facebook: paste the full page link, e.g. https://www.facebook.com/yourpage/')
  for (const k of ['established', 'eiin', 'schoolCode', 'centreCode']) {
    if (s.school[k] && !/^\d+$/.test(s.school[k])) errs.push(`${LABELS[k]}: numbers only.`)
  }
  return errs
}

const LABELS = {
  name: 'School name', tagline: 'Tagline (under the name in the header)', address: 'Address', postOffice: 'Post office',
  established: 'Established (year)', eiin: 'EIIN', schoolCode: 'School code', centreCode: 'Exam centre code',
  contact: 'Admin phone', email: 'Email', facebook: 'Facebook page link',
}

function TwoLang({ label, value, onChange, hint }) {
  return (
    <div className="st-field">
      <span className="st-label">{label}{hint && <small className="muted"> {hint}</small>}</span>
      <div className="st-two">
        <input value={value.en} onChange={(e) => onChange({ ...value, en: e.target.value })} placeholder="English" aria-label={`${label} (English)`} />
        <input lang="bn" value={value.bn} onChange={(e) => onChange({ ...value, bn: e.target.value })} placeholder="বাংলা" aria-label={`${label} (Bangla)`} />
      </div>
    </div>
  )
}

function Plain({ label, value, onChange, placeholder, inputMode, hint }) {
  return (
    <label className="st-field">
      <span className="st-label">{label}{hint && <small className="muted"> {hint}</small>}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} inputMode={inputMode} />
    </label>
  )
}

export default function SettingsView() {
  const [remote, setRemote] = useState({ status: 'loading' })
  const [work, setWork] = useState(null)
  const [busy, setBusy] = useState(false)
  const [flash, setFlash] = useState(null)

  const load = async () => {
    setRemote({ status: 'loading' })
    try {
      const f = await readJson(SETTINGS_PATH)
      const data = complete(f?.data)
      setRemote({ status: 'ready', sha: f?.sha || null, data, exists: !!f })
      setWork(structuredClone(data))
    } catch (e) {
      setRemote({ status: 'error', error: e.message })
    }
  }
  useEffect(() => {
    let cancelled = false
    readJson(SETTINGS_PATH)
      .then((f) => {
        if (cancelled) return
        const data = complete(f?.data)
        setRemote({ status: 'ready', sha: f?.sha || null, data, exists: !!f })
        setWork(structuredClone(data))
      })
      .catch((e) => !cancelled && setRemote({ status: 'error', error: e.message }))
    return () => { cancelled = true }
  }, [])

  const dirty = useMemo(() => remote.status === 'ready' && work && JSON.stringify(work) !== JSON.stringify(remote.data), [work, remote])
  useEffect(() => {
    if (!dirty) return
    const warn = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  if (remote.status === 'loading') return <section className="card"><p className="muted">Loading settings from GitHub…</p></section>
  if (remote.status === 'error') {
    return <section className="card"><p className="a-error">Could not load settings: {remote.error}</p><button onClick={load}>Try again</button></section>
  }

  const school = work.school
  const setSchool = (k, v) => setWork((w) => ({ ...w, school: { ...w.school, [k]: v } }))
  const errors = validate(work)

  const save = async () => {
    setBusy(true)
    setFlash(null)
    try {
      const clean = structuredClone(work)
      for (const k of Object.keys(clean.school)) {
        const v = clean.school[k]
        clean.school[k] = typeof v === 'object' ? { en: v.en.trim(), bn: v.bn.trim() } : v.trim()
      }
      clean.school.contact = clean.school.contact.replace(/[\s-]/g, '')
      const res = await writeJson(SETTINGS_PATH, clean, remote.sha, 'Settings: update school details')
      applySettings(clean, { results: false }) // this admin tab uses the new school details right away
      setRemote({ status: 'ready', sha: res.sha, data: clean, exists: true })
      setWork(structuredClone(clean))
      setFlash({ kind: 'ok', text: 'Saved. The website updates in about a minute.' })
    } catch (e) {
      setFlash({ kind: 'bad', text: e.status === 409 || e.status === 422
        ? 'Someone else saved the settings meanwhile. Press “Reload”, then make your change again.'
        : `Could not save: ${e.message}` })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="st">
      <section className="card st-bar">
        <div>
          <h2>Settings</h2>
          <p className="muted small">Everything the website shows about the school, and how to contact it.
            {!remote.exists && ' (Not saved yet: showing the built-in defaults.)'}</p>
        </div>
        <div className="a-status-actions">
          <button className="secondary" onClick={() => (!dirty || window.confirm('Discard your unsaved changes?')) && load()}><Icon name="refresh" /> Reload</button>
          <button onClick={save} disabled={!dirty || busy || errors.length > 0}>{busy ? 'Saving…' : dirty ? 'Save settings' : 'Saved'}</button>
        </div>
      </section>
      {dirty && errors.length === 0 && !busy && <p className="alert warn">You have unsaved changes. Press <b>Save settings</b> to publish them.</p>}
      {errors.length > 0 && <div className="alert bad"><b>Please fix:</b><ul>{errors.map((e) => <li key={e}>{e}</li>)}</ul></div>}
      {flash && <p className={`alert ${flash.kind}`}>{flash.text} {flash.kind === 'ok' && <a href={actionsUrl} target="_blank" rel="noreferrer">See progress <Icon name="external" /></a>}</p>}

      <section className="card st-sec st-moved">
        <h3><Icon name="clock" /> Result publish times</h3>
        <p className="muted small">Each result now has its own publish time, classes and exam name. Set them in <a href="#results">Results</a> (the ✎ button next to a result).</p>
      </section>

      <section className="card st-sec">
        <h3><Icon name="school" /> School</h3>
        <TwoLang label={LABELS.name} value={school.name} onChange={(v) => setSchool('name', v)} />
        <TwoLang label={LABELS.tagline} value={school.tagline} onChange={(v) => setSchool('tagline', v)} />
        <TwoLang label={LABELS.address} value={school.address} onChange={(v) => setSchool('address', v)} />
        <TwoLang label={LABELS.postOffice} value={school.postOffice} onChange={(v) => setSchool('postOffice', v)} />
        <div className="st-grid4">
          {['established', 'eiin', 'schoolCode', 'centreCode'].map((k) => (
            <Plain key={k} label={LABELS[k]} value={school[k]} onChange={(v) => setSchool(k, v)} inputMode="numeric" />
          ))}
        </div>
        <p className="muted tiny">Leave a field empty to hide it on the site.</p>
      </section>

      <section className="card st-sec">
        <h3><Icon name="phone" /> Contact</h3>
        <div className="st-grid2">
          <Plain label={LABELS.contact} value={school.contact} onChange={(v) => setSchool('contact', v)} placeholder="+8801XXXXXXXXX" inputMode="tel"
            hint="shown on the Contact page and on “not found” messages" />
          <Plain label={LABELS.email} value={school.email} onChange={(v) => setSchool('email', v)} placeholder="school@gmail.com" inputMode="email" />
          <Plain label={LABELS.facebook} value={school.facebook} onChange={(v) => setSchool('facebook', v)} placeholder="https://www.facebook.com/…" />
        </div>
      </section>
    </div>
  )
}
