// Admin: student accounts (Firebase students/<uid>). Approve new sign-ups, remove accounts.
// Phone numbers and emails here are private: never copy them into anything public.
import { useCallback, useEffect, useMemo, useState } from 'react'
import Icon from '../Icon.jsx'
import Beta from '../Beta.jsx'
import Confirm from './Confirm.jsx'
import FirebaseGate from './FirebaseGate.jsx'
import { fbAdmin, classLabel, loadStudents } from './communityApi.js'
import { db, SERVER_TIME } from '../community/firebase.js'
import './pagesEditor.css'
import './galleryEditor.css'
import './communityAdmin.css'

const when = (ms) => (ms ? new Date(ms).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Dhaka' }) : '')

function Students() {
  const [list, setList] = useState(null)
  const [err, setErr] = useState('')
  const [filter, setFilter] = useState('waiting')
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState('')
  const [modal, setModal] = useState(null)
  const load = useCallback(() => {
    loadStudents().then((l) => { setErr(''); setList(l) }).catch((e) => setErr(e.message))
  }, [])
  useEffect(() => { load() }, [load])

  const shown = useMemo(() => {
    const words = q.trim().toLowerCase()
    return (list || []).filter((p) => (filter === 'all' || (filter === 'waiting' ? !p.verified : p.verified))
      && (!words || [p.name, p.father, p.username, p.phone, p.email, p.class].join(' ').toLowerCase().includes(words)))
  }, [list, filter, q])
  const waiting = (list || []).filter((p) => !p.verified).length

  const setVerified = async (p, verified) => {
    setBusy(p.uid)
    try {
      await db(`students/${p.uid}`, { method: 'PATCH', auth: fbAdmin, body: { verified, verifiedAt: verified ? SERVER_TIME : null } })
      setList((l) => l.map((x) => (x.uid === p.uid ? { ...x, verified } : x)))
    } catch (e) { setErr(e.message) } finally { setBusy('') }
  }
  const remove = async (p) => {
    setBusy(p.uid)
    try {
      await db('', { method: 'PATCH', auth: fbAdmin, body: {
        [`students/${p.uid}`]: null, [`blog/pending/${p.uid}`]: null, ...(p.username ? { [`usernames/${p.username}`]: null } : {}),
      } })
      setList((l) => l.filter((x) => x.uid !== p.uid))
    } catch (e) { setErr(e.message) } finally { setBusy(''); setModal(null) }
  }

  return (
    <div className="ge">
      <section className="card pe-head">
        <div>
          <h2>Students<Beta /></h2>
          <p className="muted small">Accounts made on the website’s sign-up page. New accounts can’t write for the blog until you verify them.</p>
        </div>
        <button className="secondary icon-btn" onClick={() => { setList(null); load() }} title="Reload" aria-label="Reload"><Icon name="refresh" /></button>
      </section>
      <section className="card pe-help">
        <Icon name="lock" />
        <div className="small">
          <p><b>Check before you verify.</b> Name, class and roll are public in the result files, so they don’t prove who someone is.
            Verify only when the student or a guardian has confirmed it (for example in person, by phone, or from a known email).</p>
          <p>Phone numbers and emails are private. Don’t copy them anywhere public.</p>
        </div>
      </section>
      {err && <p className="alert bad">{err}</p>}
      <div className="st-tools">
        <div className="re-seg" role="tablist">
          {[['waiting', `Waiting (${waiting})`], ['verified', 'Verified'], ['all', 'All']].map(([id, label]) => (
            <button key={id} role="tab" aria-selected={filter === id} className={filter === id ? 'on' : ''} onClick={() => setFilter(id)}>{label}</button>
          ))}
        </div>
        <input type="search" placeholder="Search name, username, phone…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search students" />
      </div>
      {!list ? <section className="card"><p className="muted">Loading…</p></section>
        : !shown.length ? <section className="card"><p className="muted">{filter === 'waiting' ? 'No accounts are waiting.' : 'No students here.'}</p></section> : (
          <ul className="st-list">
            {shown.map((p) => (
              <li key={p.uid} className="card st-item">
                <div className="st-main">
                  <b>{p.name}</b> <span className={`st-badge ${p.verified ? 'ok' : 'wait'}`}>{p.verified ? 'Verified' : 'Waiting'}</span>
                  <small className="muted">@{p.username} · {classLabel(p)} · Father: {p.father}</small>
                  <small className="muted">{[p.phone, p.email].filter(Boolean).join(' · ') || 'No phone or email'} · signed up {when(p.createdAt)}</small>
                </div>
                <div className="pe-sec-btns">
                  {p.verified
                    ? <button className="secondary" disabled={busy === p.uid} onClick={() => setVerified(p, false)}>Unverify</button>
                    : <button disabled={busy === p.uid} onClick={() => setVerified(p, true)}><Icon name="check" /> Verify</button>}
                  <button className="danger-outline icon-btn" disabled={busy === p.uid} onClick={() => setModal(p)} title="Remove account" aria-label="Remove account"><Icon name="trash" /></button>
                </div>
              </li>
            ))}
          </ul>
        )}
      {modal && (
        <Confirm title={`Remove ${modal.name}?`} confirmLabel="Remove" danger busy={busy === modal.uid} onConfirm={() => remove(modal)} onCancel={() => setModal(null)}>
          <p>The profile and posts waiting for review are deleted, and the username <b>@{modal.username}</b> becomes free, so they can sign up again
            (for example after forgetting the password). Published blog posts stay until you remove them in Blog.</p>
          <p className="muted small">The empty login itself stays in Firebase Authentication; you can delete it there if you want.</p>
        </Confirm>
      )}
    </div>
  )
}

export default function StudentsView() {
  return <FirebaseGate><Students /></FirebaseGate>
}
