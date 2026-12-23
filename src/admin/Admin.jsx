import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { SCHOOL, RESULTS, GITHUB } from '../config.js'
import { formatPhone } from '../i18n.js'
import PeopleView from './PeopleView.jsx'
import SettingsView from './SettingsView.jsx'
import NoticesEditor from './NoticesEditor.jsx'
import { csvToTable, tableToCSV, nowDhaka } from '../csv.js'
import { findKeyColumn, findStatusColumn, norm, statusKind } from '../useResults.js'
import {
  getToken, setToken, clearToken, verifyAccess, readResult, writeResult, deleteResult,
  actionsUrl, tokenUrl,
} from './github.js'

const en = (v) => (v && typeof v === 'object' ? v.en : v)
const DEFAULT_COLUMNS = ['Roll', 'Name', 'Class', 'Merit Position', 'Status']
const draftKey = (id) => `mhs-draft-${id}`

function loadDraft(id) {
  try { return JSON.parse(localStorage.getItem(draftKey(id))) } catch { return null }
}
function saveDraft(id, data, baseSha) {
  localStorage.setItem(draftKey(id), JSON.stringify({ data, baseSha, savedAt: Date.now() }))
}
const clearDraft = (id) => localStorage.removeItem(draftKey(id))

/* ---------------- Sign in ---------------- */

function SignIn({ onSignedIn }) {
  const [token, setTok] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    setToken(token.trim())
    try {
      onSignedIn(await verifyAccess())
    } catch (err) {
      clearToken()
      setError(err.status === 401 ? 'This token is not valid or has expired.'
        : err.status === 404 ? `This token has no access to ${GITHUB.owner}/${GITHUB.repo}.`
          : err.message)
    } finally { setBusy(false) }
  }

  return (
    <main className="a-center">
      <form className="card a-signin" onSubmit={submit}>
        <img src="../logo-192.png" alt="" width="72" height="72" className="a-signin-logo" />
        <h2>Admin sign in</h2>
        <p className="muted">{en(SCHOOL.name)} — results management</p>
        <label htmlFor="tok">GitHub access token</label>
        <input id="tok" type="password" autoComplete="off" value={token}
          onChange={(e) => setTok(e.target.value)} placeholder="github_pat_…" required />
        {error && <p className="alert bad">{error}</p>}
        <button type="submit" disabled={busy || !token.trim()}>{busy ? 'Checking…' : 'Sign in'}</button>
        <details className="a-help">
          <summary>How do I get a token?</summary>
          <ol>
            <li>Sign in to GitHub as <b>{GITHUB.owner}</b> and open <a href={tokenUrl} target="_blank" rel="noreferrer">New fine-grained token</a>.</li>
            <li>Repository access: <b>Only select repositories</b> → <code>{GITHUB.repo}</code>.</li>
            <li>Permissions → Repository → <b>Contents: Read and write</b>.</li>
            <li>Set a short expiry, generate, and paste it here.</li>
          </ol>
          <p className="muted small">The token stays in this browser tab only and is removed when you sign out or close the tab. Never share it.</p>
        </details>
        {SCHOOL.contact && (
          <p className="muted small">Need access? Contact <a className="tel" href={`tel:${SCHOOL.contact}`}>{formatPhone(SCHOOL.contact)}</a></p>
        )}
      </form>
    </main>
  )
}

/* ---------------- Modal ---------------- */

function Confirm({ title, children, confirmWord, confirmLabel, danger, busy, onConfirm, onCancel }) {
  const [typed, setTyped] = useState('')
  const ok = !confirmWord || typed.trim().toUpperCase() === confirmWord
  return (
    <div className="a-modal-bg" role="dialog" aria-modal="true" aria-labelledby="m-title">
      <div className="a-modal card">
        <h3 id="m-title">{title}</h3>
        {children}
        {confirmWord && (
          <label className="a-confirm">
            <span>Type <b>{confirmWord}</b> to confirm</span>
            <input autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} />
          </label>
        )}
        <div className="a-modal-actions">
          <button className="secondary" onClick={onCancel} disabled={busy}>Cancel</button>
          <button className={danger ? 'danger' : ''} onClick={onConfirm} disabled={!ok || busy}>
            {busy ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ---------------- Row editor ---------------- */

function RowEditor({ columns, row, onSave, onCancel }) {
  const [vals, setVals] = useState(() => ({ ...row }))
  const first = useRef(null)
  useEffect(() => { first.current?.focus() }, [])
  return (
    <tr className="a-editing">
      {columns.map((c, i) => (
        <td key={c}>
          <input ref={i === 0 ? first : null} value={vals[c] ?? ''} aria-label={c}
            onChange={(e) => setVals({ ...vals, [c]: e.target.value })}
            onKeyDown={(e) => { if (e.key === 'Enter') onSave(vals); if (e.key === 'Escape') onCancel() }} />
        </td>
      ))}
      <td className="a-actions">
        <button className="small" onClick={() => onSave(vals)}>Save</button>
        <button className="small secondary" onClick={onCancel}>Cancel</button>
      </td>
    </tr>
  )
}

/* ---------------- Result editor ---------------- */

function ResultEditor({ config }) {
  const id = config.id
  const [remote, setRemote] = useState({ status: 'loading' }) // loading | ready | error
  const [draft, setDraft] = useState(() => loadDraft(id))
  const [editing, setEditing] = useState(null) // row index | 'new'
  const [filter, setFilter] = useState('')
  const [modal, setModal] = useState(null) // 'publish' | 'unpublish' | 'discard' | {deleteRow}
  const [busy, setBusy] = useState(false)
  const [flash, setFlash] = useState(null)
  const [newCol, setNewCol] = useState('')
  const fileRef = useRef(null)
  const publishAt = config.publishAt // set in the Settings tab (settings.js applies it)

  const load = useCallback(async () => {
    setRemote({ status: 'loading' })
    try {
      setRemote({ status: 'ready', file: await readResult(id) })
    } catch (e) {
      setRemote({ status: 'error', error: e.message })
    }
  }, [id])
  useEffect(() => {
    let cancelled = false
    readResult(id)
      .then((f) => !cancelled && setRemote({ status: 'ready', file: f }))
      .catch((e) => !cancelled && setRemote({ status: 'error', error: e.message }))
    return () => { cancelled = true }
  }, [id])

  const file = remote.file // { sha, data } | null
  const working = draft?.data ?? file?.data ?? null
  const dirty = !!draft
  const staleDraft = dirty && remote.status === 'ready' && (draft.baseSha || null) !== (file?.sha || null)

  const update = (data) => {
    const d = { data: { ...data, updated: nowDhaka() }, baseSha: draft ? draft.baseSha : file?.sha || null }
    saveDraft(id, d.data, d.baseSha)
    setDraft(d)
  }

  const columns = useMemo(() => working?.columns || [], [working])
  const keyCol = columns.length ? findKeyColumn(columns) : null
  const statusCol = columns.length ? findStatusColumn(columns) : null

  const dupes = useMemo(() => {
    if (!working || !keyCol) return new Set()
    const seen = new Map()
    for (const r of working.rows) { const k = norm(r[keyCol]); seen.set(k, (seen.get(k) || 0) + 1) }
    return new Set([...seen].filter(([k, n]) => k && n > 1).map(([k]) => k))
  }, [working, keyCol])
  const emptyKeys = working && keyCol ? working.rows.filter((r) => !norm(r[keyCol])).length : 0

  const visible = useMemo(() => {
    if (!working) return []
    const f = norm(filter)
    return working.rows
      .map((r, i) => [r, i])
      .filter(([r]) => !f || columns.some((c) => norm(r[c]).includes(f)))
  }, [working, filter, columns])

  /* actions */
  const importCSV = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    try {
      const { columns: cols, rows } = csvToTable(await f.text())
      update({ title: working?.title || en(config.title), subtitle: working?.subtitle || '', columns: cols, rows })
      setFlash({ kind: 'ok', text: `Imported ${rows.length} rows from ${f.name}. Review, then publish.` })
    } catch (err) {
      setFlash({ kind: 'bad', text: `Import failed: ${err.message}` })
    }
  }

  const exportCSV = () => {
    const blob = new Blob([tableToCSV(columns, working.rows)], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${id}-result.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const saveRow = (vals) => {
    const rows = [...working.rows]
    if (editing === 'new') rows.push(vals)
    else rows[editing] = vals
    update({ ...working, rows })
    setEditing(null)
  }

  const deleteRow = (i) => {
    update({ ...working, rows: working.rows.filter((_, j) => j !== i) })
    setModal(null)
  }

  const addColumn = (e) => {
    e.preventDefault()
    const c = newCol.trim()
    if (!c || columns.includes(c)) return
    update({ ...working, columns: [...columns, c], rows: working.rows.map((r) => ({ ...r, [c]: '' })) })
    setNewCol('')
  }
  const removeColumn = (c) => {
    if (!window.confirm(`Remove column “${c}” and its values from every row?`)) return
    update({ ...working, columns: columns.filter((x) => x !== c), rows: working.rows.map(({ [c]: _drop, ...r }) => r) })
  }

  const publish = async () => {
    setBusy(true)
    try {
      const data = { ...working, updated: nowDhaka() }
      const res = await writeResult(id, data, file?.sha, `Admin: publish ${id} result (${data.rows.length} rows)`)
      clearDraft(id); setDraft(null)
      setRemote({ status: 'ready', file: { sha: res.sha, data } })
      setFlash({ kind: 'ok', text: 'Published. The website updates in about 1–2 minutes.', link: actionsUrl })
    } catch (e) {
      setFlash({ kind: 'bad', text: e.status === 409 || e.status === 422
        ? 'The result on the site was changed by someone else. Your draft is kept — reload to see their version, then publish again.'
        : `Publish failed: ${e.message}` })
    } finally { setBusy(false); setModal(null) }
  }

  const unpublish = async () => {
    setBusy(true)
    try {
      await deleteResult(id, file.sha, `Admin: remove ${id} result from site`)
      setRemote({ status: 'ready', file: null })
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

  return (
    <>
      <section className="card a-status">
        <div>
          <h2>{en(config.title)}</h2>
          {file
            ? <p><span className="pill live">● Live on site</span> {file.data.rows?.length ?? 0} rows · updated {file.data.updated || '—'}</p>
            : <p><span className="pill soon">Not on site</span> Visitors see “will be published”.</p>}
          <p className="muted small">🕛 {publishAt
            ? <>Opens on the site <b>{new Date(publishAt).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', dateStyle: 'long', timeStyle: 'short' })}</b> (countdown until then)</>
            : 'No countdown: shown as soon as it is uploaded'} · <a href="#settings">change in Settings</a></p>
          {dirty && <p><span className="pill draft">Draft</span> Unpublished changes are saved in this browser only.</p>}
          {staleDraft && <p className="alert warn">The site version changed after this draft was started. Publishing will replace it with your draft.</p>}
        </div>
        <div className="a-status-actions">
          <button className="secondary" onClick={load} title="Reload from GitHub">↻ Reload</button>
          {file && <button className="danger-outline" onClick={() => setModal('unpublish')}>Remove from site</button>}
        </div>
      </section>

      {flash && (
        <p className={`alert ${flash.kind}`} role="status">
          {flash.text} {flash.link && <a href={flash.link} target="_blank" rel="noreferrer">Watch deploy →</a>}
          <button className="a-x" aria-label="Dismiss" onClick={() => setFlash(null)}>×</button>
        </p>
      )}

      {!working ? (
        <section className="card a-empty">
          <h3>No result yet</h3>
          <p className="muted">Import the Excel sheet (saved as <b>CSV UTF-8</b>) or start an empty list.</p>
          <div className="a-row">
            <button onClick={() => fileRef.current?.click()}>⬆ Import CSV</button>
            <button className="secondary" onClick={() => update({ title: en(config.title), subtitle: '', columns: DEFAULT_COLUMNS, rows: [] })}>
              Start empty list
            </button>
          </div>
        </section>
      ) : (
        <section className="card">
          <div className="a-fields">
            <label>Title
              <input value={working.title || ''} onChange={(e) => update({ ...working, title: e.target.value })} placeholder={en(config.title)} />
            </label>
            <label>Subtitle
              <input value={working.subtitle || ''} onChange={(e) => update({ ...working, subtitle: e.target.value })} placeholder="e.g. Class Six — Session 2027" />
            </label>
          </div>

          <div className="a-toolbar">
            <input type="search" className="a-filter" placeholder="Search rows…" value={filter} onChange={(e) => setFilter(e.target.value)} />
            <div className="a-row">
              <button onClick={() => { setEditing('new'); setFilter('') }} disabled={editing !== null}>+ Add row</button>
              <button className="secondary" onClick={() => fileRef.current?.click()}>⬆ Import CSV</button>
              <button className="secondary" onClick={exportCSV}>⬇ Export CSV</button>
            </div>
          </div>

          {(dupes.size > 0 || emptyKeys > 0) && (
            <p className="alert warn">
              {dupes.size > 0 && <>Duplicate {keyCol}: {[...dupes].join(', ')}. </>}
              {emptyKeys > 0 && <>{emptyKeys} row(s) have an empty {keyCol}. </>}
              Students may not find their result.
            </p>
          )}

          <p className="muted small">{working.rows.length} rows{filter && ` · ${visible.length} shown`} · search column: <b>{keyCol}</b></p>

          <div className="table-wrap a-table">
            <table>
              <thead>
                <tr>
                  {columns.map((c) => (
                    <th key={c}>{c} <button className="a-colx" title={`Remove column ${c}`} onClick={() => removeColumn(c)}>×</button></th>
                  ))}
                  <th className="a-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map(([r, i]) => editing === i
                  ? <RowEditor key={i} columns={columns} row={r} onSave={saveRow} onCancel={() => setEditing(null)} />
                  : (
                    <tr key={i} className={dupes.has(norm(r[keyCol])) ? 'a-dupe' : ''}>
                      {columns.map((c) => (
                        <td key={c}>{c === statusCol && r[c] ? <span className={`badge ${statusKind(r[c])}`}>{r[c]}</span> : r[c]}</td>
                      ))}
                      <td className="a-actions">
                        <button className="small secondary" onClick={() => setEditing(i)} disabled={editing !== null}>Edit</button>
                        <button className="small danger-outline" onClick={() => setModal({ deleteRow: i })} disabled={editing !== null}>Delete</button>
                      </td>
                    </tr>
                  ))}
                {editing === 'new' && (
                  <RowEditor columns={columns} row={Object.fromEntries(columns.map((c) => [c, '']))} onSave={saveRow} onCancel={() => setEditing(null)} />
                )}
                {visible.length === 0 && editing !== 'new' && (
                  <tr><td colSpan={columns.length + 1} className="empty">No rows.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          <form className="a-row a-addcol" onSubmit={addColumn}>
            <input value={newCol} onChange={(e) => setNewCol(e.target.value)} placeholder="New column name" />
            <button className="secondary" type="submit" disabled={!newCol.trim() || columns.includes(newCol.trim())}>+ Add column</button>
          </form>
        </section>
      )}

      <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={importCSV} />

      {dirty && (
        <div className="a-publishbar">
          <span><b>Unpublished changes</b> — {working?.rows.length ?? 0} rows</span>
          <div className="a-row">
            <button className="secondary" onClick={() => setModal('discard')}>Discard</button>
            <button onClick={() => setModal({ publish: true, early: !!publishAt && Date.now() < new Date(publishAt).getTime() })} disabled={!working || working.rows.length === 0 || editing !== null}>Publish to site</button>
          </div>
        </div>
      )}

      {modal?.publish && (
        <Confirm title="Publish to the website?" confirmLabel="Publish now" busy={busy} onConfirm={publish} onCancel={() => setModal(null)}
          confirmWord={modal.early ? 'PUBLISH' : null}>
          <p>{working.rows.length} rows will be visible to everyone at <b>{location.origin}/</b> within about 1–2 minutes.</p>
          {modal.early && (
            <p className="alert warn">⚠️ The announced publish time is <b>{new Date(publishAt).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', dateStyle: 'long', timeStyle: 'short' })}</b>. Publishing now makes the result public early.</p>
          )}
        </Confirm>
      )}
      {modal === 'unpublish' && (
        <Confirm title="Remove result from the website?" confirmLabel="Remove" danger busy={busy} confirmWord="DELETE" onConfirm={unpublish} onCancel={() => setModal(null)}>
          <p>The result file is deleted from the site. Visitors will see “will be published” again. Tip: Export CSV first as a backup.</p>
        </Confirm>
      )}
      {modal === 'discard' && (
        <Confirm title="Discard your changes?" confirmLabel="Discard" danger onConfirm={() => { clearDraft(id); setDraft(null); setModal(null) }} onCancel={() => setModal(null)}>
          <p>All unpublished edits in this browser will be lost. The website is not affected.</p>
        </Confirm>
      )}
      {modal?.deleteRow !== undefined && (
        <Confirm title="Delete this row?" confirmLabel="Delete row" danger onConfirm={() => deleteRow(modal.deleteRow)} onCancel={() => setModal(null)}>
          <p><b>{columns.map((c) => working.rows[modal.deleteRow]?.[c]).filter(Boolean).join(' · ')}</b></p>
          <p className="muted small">This changes your draft. Nothing changes on the website until you publish.</p>
        </Confirm>
      )}
    </>
  )
}

/* ---------------- Shell ---------------- */

const TABS = [...RESULTS.map((r) => r.id), 'people', 'notices', 'settings']
function tabFromHash() {
  const h = window.location.hash.replace(/^#/, '')
  return TABS.includes(h) ? h : TABS[0]
}

export default function Admin() {
  const [login, setLogin] = useState(null)
  const [checking, setChecking] = useState(!!getToken())
  // The open tab lives in the address (#exam, #people…) so a reload stays on it.
  const [tab, setTabState] = useState(tabFromHash)
  const setTab = (id) => {
    setTabState(id)
    if (window.location.hash !== `#${id}`) window.history.replaceState(null, '', `#${id}`)
  }
  useEffect(() => {
    const onHash = () => setTabState(tabFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    if (!getToken()) return
    verifyAccess().then(setLogin).catch(() => clearToken()).finally(() => setChecking(false))
  }, [])

  const signOut = () => { clearToken(); setLogin(null) }

  return (
    <div className="app admin">
      <header className="site-header">
        <div className="header-inner">
          <div className="brand">
            <img className="logo" src="../logo-192.png" alt="" width="56" height="56" />
            <div>
              <h1>{en(SCHOOL.name)}</h1>
              <p>Admin panel</p>
            </div>
          </div>
          {login && (
            <div className="a-user">
              <span>{login}</span>
              <a className="a-link" href="../" target="_blank" rel="noreferrer">View site ↗</a>
              <button className="a-signout" onClick={signOut}>Sign out</button>
            </div>
          )}
        </div>
      </header>

      {checking ? <main><p className="muted">Checking access…</p></main>
        : !login ? <SignIn onSignedIn={setLogin} />
          : (
            <>
              <nav aria-label="Results">
                <div className="nav-inner">
                  {RESULTS.map((r) => (
                    <a key={r.id} href={`#${r.id}`} className={tab === r.id ? 'active' : ''}
                      onClick={(e) => { e.preventDefault(); setTab(r.id) }}>{en(r.label)}</a>
                  ))}
                  {/* Same order as the public menu: results, then people, then home-page notices */}
                  <a href="#people" className={tab === 'people' ? 'active' : ''}
                    onClick={(e) => { e.preventDefault(); setTab('people') }}>Teachers &amp; Staff</a>
                  <a href="#notices" className={tab === 'notices' ? 'active' : ''}
                    onClick={(e) => { e.preventDefault(); setTab('notices') }}>Notices</a>
                  <a href="#settings" className={`a-settings-tab ${tab === 'settings' ? 'active' : ''}`}
                    onClick={(e) => { e.preventDefault(); setTab('settings') }}>⚙️ Settings</a>
                </div>
              </nav>
              <main className="a-main">
                {tab === 'settings' ? <SettingsView />
                  : tab === 'notices' ? <NoticesEditor />
                  : tab === 'people' ? <PeopleView />
                  : <ResultEditor key={tab} config={RESULTS.find((r) => r.id === tab)} />}
              </main>
            </>
          )}
    </div>
  )
}
