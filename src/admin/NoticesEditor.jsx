// Admin: add, view, edit, deactivate and delete the notices shown on the home page (public/notices.json).
import { useEffect, useMemo, useRef, useState } from 'react'
import { readJson, writeJson, NOTICES_PATH, actionsUrl } from './github.js'
import { formatNoticeDate } from '../useNotices.js'
import { nowDhaka } from '../csv.js'
import Icon from '../Icon.jsx'

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' }) // YYYY-MM-DD
const EMPTY = { date: '', bn: '', en: '' }

// Unpublished edits are kept in this browser (survive reloads) until published or discarded.
const DRAFT_KEY = 'mhs-draft-notices'
function loadDraft() {
  try { return JSON.parse(localStorage.getItem(DRAFT_KEY)) } catch { return null }
}
const saveDraft = (list, baseSha) => localStorage.setItem(DRAFT_KEY, JSON.stringify({ list, baseSha }))
const clearDraft = () => localStorage.removeItem(DRAFT_KEY)

function Modal({ title, children, confirmLabel, danger, busy, onConfirm, onCancel }) {
  return (
    <div className="a-modal-bg" role="dialog" aria-modal="true" aria-labelledby="n-title">
      <div className="a-modal card">
        <h3 id="n-title">{title}</h3>
        {children}
        <div className="a-modal-actions">
          <button className="secondary" onClick={onCancel} disabled={busy}>Cancel</button>
          <button className={danger ? 'danger' : ''} onClick={onConfirm} disabled={busy}>{busy ? 'Working…' : confirmLabel}</button>
        </div>
      </div>
    </div>
  )
}

const isActive = (n) => n.active !== false

// "24" + "Dec 2026" for the date block in the list.
function DateBlock({ date }) {
  const ok = /^\d{4}-\d{2}-\d{2}$/.test(date || '')
  const d = ok ? new Date(`${date}T00:00:00Z`) : null
  return (
    <div className="n-dateblock" aria-hidden>
      <b>{d ? d.getUTCDate() : '—'}</b>
      <span>{d ? d.toLocaleDateString('en-GB', { timeZone: 'UTC', month: 'short', year: 'numeric' }) : ''}</span>
    </div>
  )
}

// The ⋮ menu on each notice. Opens upward near the bottom of the screen; arrow keys move, Escape closes.
function RowMenu({ label, items, disabled }) {
  const [open, setOpen] = useState(false)
  const [up, setUp] = useState(false)
  const btn = useRef(null)
  const menu = useRef(null)
  useEffect(() => {
    if (!open) return
    menu.current?.querySelector('button')?.focus()
    const onDown = (e) => { if (!btn.current?.contains(e.target) && !menu.current?.contains(e.target)) setOpen(false) }
    const onKey = (e) => {
      if (e.key === 'Escape') { setOpen(false); btn.current?.focus() }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const list = [...menu.current.querySelectorAll('button')]
        const i = list.indexOf(document.activeElement)
        list[(i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length]?.focus()
      }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])
  const toggle = () => {
    if (!open) setUp(btn.current.getBoundingClientRect().bottom + 230 > window.innerHeight)
    setOpen(!open)
  }
  return (
    <div className="row-menu">
      <button ref={btn} type="button" className="icon-btn" aria-label={label} title="Actions"
        aria-haspopup="menu" aria-expanded={open} onClick={toggle} disabled={disabled}>
        <Icon name="more" />
      </button>
      {open && (
        <div ref={menu} className={`row-menu-list ${up ? 'up' : ''}`} role="menu">
          {items.map((it) => (
            <button key={it.label} type="button" role="menuitem" className={it.danger ? 'danger-item' : ''}
              onClick={() => { setOpen(false); it.onClick() }}>
              <Icon name={it.icon} /> {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default function NoticesEditor() {
  const [remote, setRemote] = useState({ status: 'loading' }) // loading | ready | error
  const [list, setList] = useState([])        // working copy: [{ date, text: { en, bn } }]
  const [form, setForm] = useState(null)      // { index: number | 'new', date, bn, en }
  const [modal, setModal] = useState(null)    // 'publish' | 'discard' | { remove: index } | { view: index }
  const [show, setShow] = useState('all')     // list filter: all | active | inactive
  const formRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [flash, setFlash] = useState(null)
  const [draftBase, setDraftBase] = useState(null) // site version (sha) the draft started from

  // Show the saved draft if there is one, otherwise what's on the site.
  const apply = (file) => {
    const draft = loadDraft()
    setRemote({ status: 'ready', file })
    setList(Array.isArray(draft?.list) ? draft.list : file?.data?.notices || [])
    setDraftBase(draft ? draft.baseSha ?? null : file?.sha ?? null)
  }
  const fail = (e) => setRemote({ status: 'error', error: e.message })
  useEffect(() => {
    let cancelled = false
    readJson(NOTICES_PATH)
      .then((file) => { if (!cancelled) apply(file) })
      .catch((e) => { if (!cancelled) fail(e) })
    return () => { cancelled = true }
  }, [])
  const load = () => {
    setRemote({ status: 'loading' }); setFlash(null); setForm(null)
    readJson(NOTICES_PATH).then(apply).catch(fail)
  }

  const file = remote.file
  const dirty = remote.status === 'ready' && JSON.stringify(list) !== JSON.stringify(file?.data?.notices || [])

  const staleDraft = dirty && draftBase !== (file?.sha ?? null)

  // Keep unpublished edits in this browser; drop the draft once it matches the site again.
  useEffect(() => {
    if (remote.status !== 'ready') return
    if (dirty) saveDraft(list, draftBase)
    else clearDraft()
  }, [list, dirty, draftBase, remote.status])

  // Newest first, as on the site; keep each notice's index in `list` for editing.
  const order = useMemo(
    () => list.map((n, i) => i).sort((a, b) => (list[b].date || '').localeCompare(list[a].date || '') || a - b),
    [list])

  const startNew = () => setForm({ index: 'new', ...EMPTY, date: today() })
  const startEdit = (i) => setForm({ index: i, date: list[i].date || '', bn: list[i].text?.bn || '', en: list[i].text?.en || '' })
  // Bring the form into view when it opens.
  useEffect(() => { if (form) formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }) }, [form?.index]) // eslint-disable-line react-hooks/exhaustive-deps
  // Deactivate: kept here, hidden on the site. Activating drops the flag so the file stays clean.
  const toggleActive = (i) => setList(list.map((n, j) => {
    if (j !== i) return n
    if (isActive(n)) return { ...n, active: false }
    const { active: _drop, ...rest } = n // eslint-disable-line no-unused-vars
    return rest
  }))
  const counts = { all: list.length, active: list.filter(isActive).length }
  counts.inactive = counts.all - counts.active
  const shown = order.filter((i) => show === 'all' || (show === 'active') === isActive(list[i]))
  const formError = form && (!form.date ? 'Choose a date.' : !form.bn.trim() && !form.en.trim() ? 'Write the notice in Bangla, English or both.' : '')

  const saveForm = (e) => {
    e.preventDefault()
    if (formError) return
    const text = {}
    if (form.en.trim()) text.en = form.en.trim()
    if (form.bn.trim()) text.bn = form.bn.trim()
    const prev = form.index === 'new' ? null : list[form.index]
    const notice = { date: form.date, text, ...(prev && !isActive(prev) ? { active: false } : {}) }
    setList(form.index === 'new' ? [...list, notice] : list.map((n, i) => (i === form.index ? notice : n)))
    setForm(null)
  }

  const remove = (i) => {
    setList(list.filter((_, j) => j !== i))
    if (form?.index === i) setForm(null)
    setModal(null)
  }

  const publish = async () => {
    setBusy(true)
    try {
      const data = { updated: nowDhaka(), notices: list }
      const res = await writeJson(NOTICES_PATH, data, file?.sha, `Admin: update notices (${list.length})`)
      clearDraft()
      setRemote({ status: 'ready', file: { sha: res.sha, data } })
      setDraftBase(res.sha)
      setFlash({ kind: 'ok', text: 'Published. The home page updates in about 1–2 minutes.', link: actionsUrl })
    } catch (e) {
      setFlash({ kind: 'bad', text: e.status === 409 || e.status === 422
        ? 'Someone else changed the notices meanwhile. Your draft is kept: press Reload to check, then publish again.'
        : `Publish failed: ${e.message}` })
    } finally { setBusy(false); setModal(null) }
  }

  if (remote.status === 'loading') return <section className="card"><p className="muted">Loading notices from GitHub…</p></section>
  if (remote.status === 'error') {
    return (
      <section className="card">
        <p className="alert bad">Could not load notices: {remote.error}</p>
        <button onClick={load}>Retry</button>
      </section>
    )
  }

  return (
    <>
      <section className="card a-status">
        <div>
          <h2>Notices</h2>
          {file
            ? <p><span className="pill live">● Live on site</span> {(file.data.notices || []).filter(isActive).length} shown on the home page · updated {file.data.updated || '—'}</p>
            : <p><span className="pill soon">Not published yet</span> The home page shows the notices from config.js until you publish here.</p>}
          {dirty && <p><span className="pill draft">Draft</span> Saved in this browser only. Not on the website until you publish.</p>}
          {staleDraft && <p className="alert warn">The notices on the site changed after this draft was started. Publishing will replace them with your draft. Discard to see the current ones.</p>}
        </div>
        <div className="a-status-actions">
          <button className="secondary icon-btn" onClick={load} title="Reload from GitHub" aria-label="Reload from GitHub"><Icon name="refresh" /></button>
          <button className="icon-btn" onClick={startNew} disabled={!!form} title="Add notice" aria-label="Add notice"><Icon name="plus" /></button>
        </div>
      </section>

      {flash && (
        <p className={`alert ${flash.kind}`} role="status">
          {flash.text} {flash.link && <a href={flash.link} target="_blank" rel="noreferrer">Watch deploy <Icon name="external" /></a>}
          <button className="a-x" aria-label="Dismiss" onClick={() => setFlash(null)}><Icon name="close" /></button>
        </p>
      )}

      {form && (
        <form className="card n-form" onSubmit={saveForm} ref={formRef}>
          <div className="n-form-head">
            <h3><Icon name={form.index === 'new' ? 'plus' : 'edit'} /> {form.index === 'new' ? 'New notice' : 'Edit notice'}</h3>
            <button type="button" className="icon-btn ghost" onClick={() => setForm(null)} title="Close" aria-label="Close"><Icon name="close" /></button>
          </div>
          <label className="n-date">
            <span>Date</span>
            <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
          </label>
          <div className="n-texts">
            <label>
              <span>বাংলা</span>
              <textarea lang="bn" rows={3} value={form.bn} onChange={(e) => setForm({ ...form, bn: e.target.value })}
                placeholder="যেমন: বার্ষিক পরীক্ষার ফলাফল প্রকাশিত হয়েছে।" />
            </label>
            <label>
              <span>English</span>
              <textarea rows={3} value={form.en} onChange={(e) => setForm({ ...form, en: e.target.value })}
                placeholder="e.g. The annual exam result has been published." />
            </label>
          </div>
          <p className="muted small">If you write only one language, it is shown in both.</p>
          {formError && <p className="muted small">{formError}</p>}
          <div className="a-row n-actions">
            <button type="button" className="secondary" onClick={() => setForm(null)}>Cancel</button>
            <button type="submit" disabled={!!formError}><Icon name="check" /> {form.index === 'new' ? 'Add to list' : 'Save'}</button>
          </div>
        </form>
      )}

      <section className="card n-card">
        <div className="n-list-head">
          <h3>All notices <span className="muted">· newest first</span></h3>
          <div className="n-filter" role="tablist" aria-label="Show">
            {[['all', 'All'], ['active', 'Active'], ['inactive', 'Inactive']].map(([k, l]) => (
              <button key={k} type="button" role="tab" aria-selected={show === k} className={show === k ? 'on' : ''}
                onClick={() => setShow(k)}>{l} <b>{counts[k]}</b></button>
            ))}
          </div>
        </div>
        {list.length === 0
          ? (
            <div className="n-empty">
              <Icon name="notices" />
              <p>No notices. The notice box is hidden on the home page.</p>
              <button onClick={startNew} disabled={!!form}><Icon name="plus" /> Add notice</button>
            </div>
          )
          : shown.length === 0
            ? <p className="muted n-none">No {show} notices.</p>
            : (
              <ul className="n-rows">
                {shown.map((i) => {
                  const n = list[i]
                  const on = isActive(n)
                  return (
                    <li key={i} className={`${form?.index === i ? 'n-editing' : ''} ${on ? '' : 'n-off'}`}>
                      <DateBlock date={n.date} />
                      <div className="n-body">
                        {n.text?.bn && <p lang="bn" className="n-bn">{n.text.bn}</p>}
                        {n.text?.en && <p className="n-en">{n.text.en}</p>}
                        <div className="n-meta">
                          <span className={`n-state ${on ? 'on' : 'off'}`} title={on ? 'Shown on the home page' : 'Hidden from the home page'}>
                            <Icon name={on ? 'eye' : 'hide'} /> {on ? 'Active' : 'Inactive'}
                          </span>
                          <span className="muted">{formatNoticeDate(n.date, 'en')}</span>
                        </div>
                      </div>
                      <RowMenu label={`Actions for the notice of ${formatNoticeDate(n.date, 'en')}`} disabled={!!form}
                        items={[
                          { icon: 'eye', label: 'View', onClick: () => setModal({ view: i }) },
                          { icon: 'edit', label: 'Edit', onClick: () => startEdit(i) },
                          on
                            ? { icon: 'hide', label: 'Deactivate', onClick: () => toggleActive(i) }
                            : { icon: 'check', label: 'Activate', onClick: () => toggleActive(i) },
                          { icon: 'trash', label: 'Delete', danger: true, onClick: () => setModal({ remove: i }) },
                        ]} />
                    </li>
                  )
                })}
              </ul>
            )}
      </section>

      {dirty && (
        <div className="a-publishbar">
          <span><b>Unpublished changes</b> — {counts.active} active, {counts.inactive} inactive</span>
          <div className="a-row">
            <button className="secondary" onClick={() => setModal('discard')}>Discard</button>
            <button onClick={() => setModal('publish')} disabled={!!form}><Icon name="upload" /> Publish to site</button>
          </div>
        </div>
      )}

      {modal === 'publish' && (
        <Modal title="Publish notices?" confirmLabel="Publish now" busy={busy} onConfirm={publish} onCancel={() => setModal(null)}>
          <p>The home page will show {counts.active ? `${counts.active} notice(s)` : 'no notices'} within about 1–2 minutes.
            {counts.inactive > 0 && ` ${counts.inactive} inactive notice(s) stay hidden.`}</p>
        </Modal>
      )}
      {modal === 'discard' && (
        <Modal title="Discard your changes?" confirmLabel="Discard" danger
          onConfirm={() => { clearDraft(); setList(file?.data?.notices || []); setDraftBase(file?.sha ?? null); setForm(null); setModal(null) }} onCancel={() => setModal(null)}>
          <p>Your unpublished edits will be lost. The website is not affected.</p>
        </Modal>
      )}
      {modal?.view !== undefined && list[modal.view] && (() => {
        const n = list[modal.view]
        const on = isActive(n)
        return (
          <div className="a-modal-bg" role="dialog" aria-modal="true" aria-labelledby="nv-title"
            onClick={(e) => { if (e.target === e.currentTarget) setModal(null) }}>
            <div className="a-modal card n-view">
              <div className="n-form-head">
                <h3 id="nv-title"><Icon name="notices" /> Notice</h3>
                <button type="button" className="icon-btn ghost" onClick={() => setModal(null)} aria-label="Close" autoFocus><Icon name="close" /></button>
              </div>
              <p><span className={`n-state ${on ? 'on' : 'off'}`}><Icon name={on ? 'eye' : 'hide'} /> {on ? 'Active: shown on the home page' : 'Inactive: hidden from the home page'}</span></p>
              <p className="muted small">As visitors see it:</p>
              <ul className="notices n-preview">
                <li lang="bn"><span className="date">{formatNoticeDate(n.date, 'bn')}</span><p>{n.text?.bn || n.text?.en}</p></li>
                <li><span className="date">{formatNoticeDate(n.date, 'en')}</span><p>{n.text?.en || n.text?.bn}</p></li>
              </ul>
              <div className="a-modal-actions">
                <button className="secondary" onClick={() => { const i = modal.view; setModal(null); toggleActive(i) }} disabled={!!form}>
                  <Icon name={on ? 'hide' : 'check'} /> {on ? 'Deactivate' : 'Activate'}</button>
                <button onClick={() => { const i = modal.view; setModal(null); startEdit(i) }} disabled={!!form}><Icon name="edit" /> Edit</button>
              </div>
            </div>
          </div>
        )
      })()}
      {modal?.remove !== undefined && (
        <Modal title="Delete this notice?" confirmLabel="Delete" danger onConfirm={() => remove(modal.remove)} onCancel={() => setModal(null)}>
          <p><b>{list[modal.remove]?.text?.bn || list[modal.remove]?.text?.en}</b></p>
          <p className="muted small">It disappears from the website when you publish.</p>
        </Modal>
      )}
    </>
  )
}
