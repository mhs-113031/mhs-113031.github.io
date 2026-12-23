import { useEffect, useState } from 'react'
import { readJson, writeJson, actionsUrl } from './github.js'
import { SCHEDULE_PATH } from '../useSchedule.js'

// "Publish time" for one result: the countdown on the site runs until this moment,
// then the result appears by itself (if its file is uploaded). Saved to public/schedule.json.
const DHAKA = 'Asia/Dhaka'
// ISO -> "2026-12-24T12:00" in Bangladesh time, for <input type="datetime-local">
const toInput = (iso) => (iso ? new Date(iso).toLocaleString('sv-SE', { timeZone: DHAKA }).replace(' ', 'T').slice(0, 16) : '')
const fromInput = (v) => `${v}:00+06:00`
const pretty = (iso) => new Date(iso).toLocaleString('en-GB', { timeZone: DHAKA, dateStyle: 'full', timeStyle: 'short' })

export default function ScheduleCard({ config, onChange }) {
  const [file, setFile] = useState(null) // { sha, data } | null
  const [state, setState] = useState('loading') // loading | ready | error
  const [mode, setMode] = useState('time') // time | none
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [flash, setFlash] = useState(null)
  const [openedAt] = useState(() => Date.now())

  const current = file?.data?.[config.id] && 'publishAt' in file.data[config.id]
    ? file.data[config.id].publishAt : config.publishAt

  useEffect(() => {
    let cancelled = false
    readJson(SCHEDULE_PATH)
      .then((f) => {
        if (cancelled) return
        const s = f?.data?.[config.id]
        const at = s && 'publishAt' in s ? s.publishAt : config.publishAt
        setFile(f)
        setMode(at ? 'time' : 'none')
        setValue(toInput(at))
        setState('ready')
        onChange?.(at || null)
      })
      .catch((e) => { if (!cancelled) { setState('error'); setFlash({ kind: 'bad', text: e.message }) } })
    return () => { cancelled = true }
  }, [config.id, config.publishAt, onChange])

  const next = mode === 'none' ? null : value ? fromInput(value) : undefined
  const changed = next !== undefined && (next || null) !== (current || null)
    && !(next && current && new Date(next).getTime() === new Date(current).getTime())

  const save = async () => {
    setBusy(true)
    setFlash(null)
    try {
      const latest = await readJson(SCHEDULE_PATH) // merge with the other result's time
      const data = { ...(latest?.data || {}), [config.id]: { publishAt: next } }
      const res = await writeJson(SCHEDULE_PATH, data, latest?.sha,
        `Publish time for ${config.id}: ${next ? pretty(next) : 'no countdown'}`)
      setFile({ sha: res.sha, data })
      onChange?.(next)
      setFlash({ kind: 'ok', text: 'Saved. The website updates in about a minute.' })
    } catch (e) {
      setFlash({ kind: 'bad', text: `Could not save: ${e.message}` })
    } finally {
      setBusy(false)
    }
  }

  const past = current && new Date(current).getTime() <= openedAt
  return (
    <section className="card sc">
      <div className="sc-head">
        <h3>🕛 Publish time</h3>
        {state === 'ready' && (
          <p className="muted small">
            {current
              ? <>{past ? 'Was' : 'Countdown until'} <b>{pretty(current)}</b> (Bangladesh time){past && ' — already passed'}</>
              : <>No countdown: the result shows as soon as it is uploaded.</>}
          </p>
        )}
        {state === 'loading' && <p className="muted small">Loading…</p>}
      </div>
      {state === 'ready' && (
        <div className="sc-form">
          <label className="sc-opt">
            <input type="radio" name={`sc-${config.id}`} checked={mode === 'time'} onChange={() => setMode('time')} />
            <span>Publish at</span>
            <input type="datetime-local" value={value} disabled={mode !== 'time'}
              onChange={(e) => { setValue(e.target.value); setMode('time') }} aria-label="Publish date and time (Bangladesh time)" />
            <small className="muted">Bangladesh time</small>
          </label>
          <label className="sc-opt">
            <input type="radio" name={`sc-${config.id}`} checked={mode === 'none'} onChange={() => setMode('none')} />
            <span>No countdown — show the result as soon as it is uploaded</span>
          </label>
          <div className="sc-actions">
            <button onClick={save} disabled={!changed || busy}>{busy ? 'Saving…' : 'Save publish time'}</button>
          </div>
        </div>
      )}
      <p className="muted tiny">Until this time, visitors see a countdown, even if the result is already uploaded. At this time it appears by itself. The result card’s “ফল প্রকাশের তারিখ” uses this date.</p>
      {flash && (
        <p className={`alert ${flash.kind}`}>{flash.text} {flash.kind === 'ok' && <a href={actionsUrl} target="_blank" rel="noreferrer">See progress ↗</a>}</p>
      )}
    </section>
  )
}
