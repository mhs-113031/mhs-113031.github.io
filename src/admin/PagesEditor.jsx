// Admin: edit the text of the About Us, Terms of Use and Privacy pages (public/pages.json).
// Each page: a short intro and sections (heading + text) in English and Bangla.
// Unpublished edits stay in this browser until published or discarded.
import { useEffect, useMemo, useState } from 'react'
import Icon from '../Icon.jsx'
import Confirm from './Confirm.jsx'
import { readJson, writeJson, actionsUrl } from './github.js'
import { PAGES_PATH, PAGE_IDS, DEFAULT_PAGES, pageOf } from '../pages.js'
import './pagesEditor.css'

const LABELS = { about: 'About Us', terms: 'Terms of Use', privacy: 'Privacy Policy' }
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' }) // YYYY-MM-DD
const DRAFT_KEY = 'mhs-draft-pages'
const loadDraft = () => { try { return JSON.parse(localStorage.getItem(DRAFT_KEY)) } catch { return null } }
const saveDraft = (pages, baseSha) => { try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ pages, baseSha })) } catch { /* storage full */ } }
const clearDraft = () => { try { localStorage.removeItem(DRAFT_KEY) } catch { /* ignore */ } }

const allPages = (file) => Object.fromEntries(PAGE_IDS.map((id) => [id, structuredClone(pageOf(file, id))]))
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
// Compare text only (not the "last updated" date)
const content = (p) => ({ intro: p.intro, sections: p.sections })

function Pair({ label, value, onChange, multiline, hint }) {
  const Field = multiline ? 'textarea' : 'input'
  return (
    <div className="pe-pair">
      <span className="pe-label">{label}{hint && <small className="muted"> {hint}</small>}</span>
      <div className="pe-pair-row">
        <label><small>English</small>
          <Field value={value?.en || ''} rows={multiline ? 6 : undefined} onChange={(e) => onChange({ ...value, en: e.target.value })} />
        </label>
        <label><small>বাংলা</small>
          <Field lang="bn" value={value?.bn || ''} rows={multiline ? 6 : undefined} onChange={(e) => onChange({ ...value, bn: e.target.value })} />
        </label>
      </div>
    </div>
  )
}

export default function PagesEditor() {
  const [remote, setRemote] = useState({ status: 'loading' })
  const [pages, setPages] = useState(null)
  const [base, setBase] = useState(null) // site version (sha) the draft started from
  const [tab, setTab] = useState(() => { try { return sessionStorage.getItem('mhs-admin-page') || 'about' } catch { return 'about' } })
  const [modal, setModal] = useState(null) // 'publish' | 'discard' | 'reset' | { remove: i }
  const [busy, setBusy] = useState(false)
  const [flash, setFlash] = useState(null)

  const apply = (file) => {
    const draft = loadDraft()
    setRemote({ status: 'ready', file })
    setPages(draft?.pages ? { ...allPages(file?.data), ...draft.pages } : allPages(file?.data))
    setBase(draft ? draft.baseSha ?? null : file?.sha ?? null)
  }
  const load = () => { setRemote({ status: 'loading' }); setFlash(null); readJson(PAGES_PATH).then(apply).catch((e) => setRemote({ status: 'error', error: e.message })) }
  useEffect(() => {
    let cancelled = false
    readJson(PAGES_PATH).then((f) => !cancelled && apply(f)).catch((e) => !cancelled && setRemote({ status: 'error', error: e.message }))
    return () => { cancelled = true }
  }, [])

  const file = remote.file
  const live = useMemo(() => allPages(file?.data), [file])
  const changed = useMemo(() => (pages ? PAGE_IDS.filter((id) => !same(content(pages[id]), content(live[id]))) : []), [pages, live])
  const dirty = changed.length > 0
  const stale = dirty && remote.status === 'ready' && (base || null) !== (file?.sha || null)

  const pickTab = (id) => { setTab(id); try { sessionStorage.setItem('mhs-admin-page', id) } catch { /* ignore */ } }
  const update = (id, next) => {
    const all = { ...pages, [id]: next }
    setPages(all)
    const anyChange = PAGE_IDS.some((p) => !same(content(all[p]), content(live[p])))
    if (anyChange) saveDraft(all, base ?? file?.sha ?? null)
    else clearDraft()
  }
  const page = pages?.[tab]
  const setSection = (i, s) => update(tab, { ...page, sections: page.sections.map((x, j) => (j === i ? s : x)) })
  const move = (i, d) => {
    const list = [...page.sections]
    ;[list[i], list[i + d]] = [list[i + d], list[i]]
    update(tab, { ...page, sections: list })
  }
  const addSection = () => update(tab, { ...page, sections: [...page.sections, { h: { en: '', bn: '' }, body: { en: '', bn: '' } }] })

  const publish = async () => {
    setBusy(true)
    try {
      const out = { ...(file?.data || {}) }
      for (const id of PAGE_IDS) out[id] = { ...pages[id], updated: changed.includes(id) ? today() : pages[id].updated }
      const res = await writeJson(PAGES_PATH, out, file?.sha, `Admin: update ${changed.map((id) => LABELS[id]).join(', ')} page${changed.length > 1 ? 's' : ''}`)
      clearDraft()
      setRemote({ status: 'ready', file: { sha: res.sha, data: out } })
      setPages(allPages(out)); setBase(res.sha)
      setFlash({ kind: 'ok', text: 'Published. The website updates in about 1–2 minutes.', link: actionsUrl })
    } catch (e) {
      setFlash({ kind: 'bad', text: e.status === 409 || e.status === 422
        ? 'Someone else changed the pages meanwhile. Your draft is kept: press Reload to see their version, then publish again.'
        : `Publish failed: ${e.message}` })
    } finally { setBusy(false); setModal(null) }
  }

  if (remote.status === 'loading' || (remote.status === 'ready' && !pages)) return <section className="card"><p className="muted">Loading from GitHub…</p></section>
  if (remote.status === 'error') {
    return <section className="card"><p className="alert bad">Could not load: {remote.error}</p><button onClick={load}>Retry</button></section>
  }

  return (
    <div className="pe">
      <section className="card pe-head">
        <div>
          <h2>Pages</h2>
          <p className="muted small">The text of the About Us, Terms of Use and Privacy pages, in English and Bangla.
            {!file && ' Showing the built-in text (not edited yet).'}</p>
        </div>
        <div className="a-row">
          <button className="secondary icon-btn" onClick={load} title="Reload from GitHub" aria-label="Reload from GitHub"><Icon name="refresh" /></button>
          <a className="pe-view" href={`../#${tab}`} target="_blank" rel="noreferrer"><Icon name="external" /> View page</a>
        </div>
      </section>

      {flash && (
        <p className={`alert ${flash.kind}`} role="status">
          {flash.text} {flash.link && <a href={flash.link} target="_blank" rel="noreferrer">Watch deploy <Icon name="external" /></a>}
          <button className="a-x" aria-label="Dismiss" onClick={() => setFlash(null)}>×</button>
        </p>
      )}
      {stale && <p className="alert warn">The pages on the site changed after this draft was started. Publishing replaces them with your draft.</p>}

      <div className="re-seg pe-tabs" role="tablist" aria-label="Page">
        {PAGE_IDS.map((id) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => pickTab(id)}>
            {LABELS[id]}{changed.includes(id) && <span className="pe-dot" title="Unpublished changes" />}
          </button>
        ))}
      </div>

      <section className="card pe-help">
        <Icon name="info" />
        <div className="small">
          <p>Separate paragraphs with an empty line. Start a line with <code>- </code> for a bullet point.
            <code>{'{school}'}</code> becomes the school’s name. Leave Bangla empty to show the English text.</p>
          {tab === 'about' && <p>The school’s name, address, EIIN and codes come from <a href="#settings">Settings</a>. Leave the intro empty to show “name, address, established in …”.</p>}
          {tab === 'privacy' && <p className="pe-warn"><b>Keep this page true.</b> It describes what the website really does (the visit counter, what is saved in the browser, which services are used). If the website changes, update this page too; don’t promise anything the website doesn’t do.</p>}
        </div>
      </section>

      <section className="card pe-page">
        <Pair label="Intro" hint="(under the page title)" value={page.intro} onChange={(v) => update(tab, { ...page, intro: v })} />
      </section>

      {page.sections.map((s, i) => (
        <section key={i} className="card pe-sec">
          <header className="pe-sec-head">
            <b>Section {i + 1}</b>
            <div className="pe-sec-btns">
              <button className="secondary icon-btn" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up" title="Move up"><Icon name="up" /></button>
              <button className="secondary icon-btn" disabled={i === page.sections.length - 1} onClick={() => move(i, 1)} aria-label="Move down" title="Move down"><Icon name="down" /></button>
              <button className="danger-outline icon-btn" onClick={() => setModal({ remove: i })} aria-label="Delete section" title="Delete section"><Icon name="trash" /></button>
            </div>
          </header>
          <Pair label="Heading" value={s.h} onChange={(v) => setSection(i, { ...s, h: v })} />
          <Pair label="Text" value={s.body} multiline onChange={(v) => setSection(i, { ...s, body: v })} />
        </section>
      ))}

      <div className="pe-foot">
        <button className="secondary" onClick={addSection}><Icon name="plus" /> Add section</button>
        <button className="link-btn" onClick={() => setModal('reset')}>Restore the built-in text for {LABELS[tab]}</button>
      </div>

      {dirty && (
        <div className="a-publishbar">
          <span><b>Unpublished changes</b> · {changed.map((id) => LABELS[id]).join(', ')} · saved in this browser only</span>
          <div className="a-row">
            <button className="secondary" onClick={() => setModal('discard')}>Discard</button>
            <button onClick={() => setModal('publish')}><Icon name="upload" /> Publish to site</button>
          </div>
        </div>
      )}

      {modal === 'publish' && (
        <Confirm title="Publish the pages?" confirmLabel="Publish now" busy={busy} onConfirm={publish} onCancel={() => setModal(null)}>
          <p>{changed.map((id) => LABELS[id]).join(', ')} will change on the website within about 1–2 minutes. Their “Last updated” date becomes today.</p>
        </Confirm>
      )}
      {modal === 'discard' && (
        <Confirm title="Discard your changes?" confirmLabel="Discard" danger onConfirm={() => { clearDraft(); setPages(allPages(file?.data)); setBase(file?.sha ?? null); setModal(null) }} onCancel={() => setModal(null)}>
          <p>All unpublished edits to the pages in this browser will be lost. The website is not affected.</p>
        </Confirm>
      )}
      {modal === 'reset' && (
        <Confirm title={`Restore the built-in text for ${LABELS[tab]}?`} confirmLabel="Restore" danger
          onConfirm={() => { update(tab, { ...structuredClone(DEFAULT_PAGES[tab]), updated: page.updated }); setModal(null) }} onCancel={() => setModal(null)}>
          <p>Your text for this page is replaced by the original text. Nothing changes on the website until you publish.</p>
        </Confirm>
      )}
      {modal?.remove !== undefined && (
        <Confirm title="Delete this section?" confirmLabel="Delete" danger
          onConfirm={() => { update(tab, { ...page, sections: page.sections.filter((_, j) => j !== modal.remove) }); setModal(null) }} onCancel={() => setModal(null)}>
          <p><b>{page.sections[modal.remove]?.h?.en || `Section ${modal.remove + 1}`}</b></p>
          <p className="muted small">This changes your draft. Nothing changes on the website until you publish.</p>
        </Confirm>
      )}
    </div>
  )
}
