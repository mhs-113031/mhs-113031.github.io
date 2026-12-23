// Admin: add, edit and delete the notices shown on the home page (public/notices.json).
import { useEffect, useMemo, useState } from 'react'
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

export default function NoticesEditor() {
  const [remote, setRemote] = useState({ status: 'loading' }) // loading | ready | error
  const [list, setList] = useState([])        // working copy: [{ date, text: { en, bn } }]
  const [form, setForm] = useState(null)      // { index: number | 'new', date, bn, en }
  const [modal, setModal] = useState(null)    // 'publish' | 'discard' | { remove: index }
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
  const formError = form && (!form.date ? 'Choose a date.' : !form.bn.trim() && !form.en.trim() ? 'Write the notice in Bangla, English or both.' : '')

  const saveForm = (e) => {
    e.preventDefault()
    if (formError) return
    const text = {}
    if (form.en.trim()) text.en = form.en.trim()
    if (form.bn.trim()) text.bn = form.bn.trim()
    const notice = { date: form.date, text }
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
            ? <p><span className="pill live">● Live on site</span> {file.data.notices?.length ?? 0} notice(s) · updated {file.data.updated || '—'}</p>
            : <p><span className="pill soon">Not published yet</span> The home page shows the notices from config.js until you publish here.</p>}
          {dirty && <p><span className="pill draft">Draft</span> Saved in this browser only. Not on the website until you publish.</p>}
          {staleDraft && <p className="alert warn">The notices on the site changed after this draft was started. Publishing will replace them with your draft. Discard to see the current ones.</p>}
        </div>
        <div className="a-status-actions">
          <button className="secondary" onClick={load} title="Reload from GitHub"><Icon name="refresh" /> Reload</button>
          <button onClick={startNew} disabled={!!form}><Icon name="plus" /> Add notice</button>
        </div>
      </section>

      {flash && (
        <p className={`alert ${flash.kind}`} role="status">
          {flash.text} {flash.link && <a href={flash.link} target="_blank" rel="noreferrer">Watch deploy <Icon name="external" /></a>}
          <button className="a-x" aria-label="Dismiss" onClick={() => setFlash(null)}>×</button>
        </p>
      )}

      {form && (
        <form className="card n-form" onSubmit={saveForm}>
          <h3>{form.index === 'new' ? 'New notice' : 'Edit notice'}</h3>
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
            <button type="submit" disabled={!!formError}>{form.index === 'new' ? 'Add to list' : 'Save'}</button>
          </div>
        </form>
      )}

      <section className="card">
        <h3>On the home page (newest first)</h3>
        {list.length === 0
          ? <p className="muted">No notices. The notice box is hidden on the home page.</p>
          : (
            <ul className="notices n-list">
              {order.map((i) => {
                const n = list[i]
                return (
                  <li key={i} className={form?.index === i ? 'n-editing' : ''}>
                    <div>
                      <span className="date">{formatNoticeDate(n.date, 'en')}</span>
                      {n.text?.bn && <p lang="bn">{n.text.bn}</p>}
                      {n.text?.en && <p>{n.text.en}</p>}
                    </div>
                    <div className="n-row-actions">
                      <button className="small secondary" onClick={() => startEdit(i)} disabled={!!form}>Edit</button>
                      <button className="small danger-outline" onClick={() => setModal({ remove: i })} disabled={!!form}>Delete</button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
      </section>

      {dirty && (
        <div className="a-publishbar">
          <span><b>Unpublished changes</b> — {list.length} notice(s)</span>
          <div className="a-row">
            <button className="secondary" onClick={() => setModal('discard')}>Discard</button>
            <button onClick={() => setModal('publish')} disabled={!!form}>Publish to site</button>
          </div>
        </div>
      )}

      {modal === 'publish' && (
        <Modal title="Publish notices?" confirmLabel="Publish now" busy={busy} onConfirm={publish} onCancel={() => setModal(null)}>
          <p>The home page will show {list.length ? `${list.length} notice(s)` : 'no notices'} within about 1–2 minutes.</p>
        </Modal>
      )}
      {modal === 'discard' && (
        <Modal title="Discard your changes?" confirmLabel="Discard" danger
          onConfirm={() => { clearDraft(); setList(file?.data?.notices || []); setDraftBase(file?.sha ?? null); setForm(null); setModal(null) }} onCancel={() => setModal(null)}>
          <p>Your unpublished edits will be lost. The website is not affected.</p>
        </Modal>
      )}
      {modal?.remove !== undefined && (
        <Modal title="Delete this notice?" confirmLabel="Delete" danger onConfirm={() => remove(modal.remove)} onCancel={() => setModal(null)}>
          <p><b>{list[modal.remove]?.text?.bn || list[modal.remove]?.text?.en}</b></p>
          <p className="muted small">It disappears from the website when you publish.</p>
        </Modal>
      )}
    </>
  )
}
