import { useMemo, useState } from 'react'
import Icon from '../Icon.jsx'

// Teachers & Staff with private details (mobile, date of birth).
// These details are NOT in the repo or on the site: the admin opens the private
// file (private/people/staff-private.json) from this computer. It is read in the
// browser and kept in memory only; nothing is uploaded or saved.
function parseFile(text) {
  const d = JSON.parse(text)
  if (!Array.isArray(d.columns) || !Array.isArray(d.rows)) throw new Error('Not a staff file: needs "columns" and "rows".')
  const rows = d.rows.map((r) => (Array.isArray(r) ? Object.fromEntries(d.columns.map((c, i) => [c, r[i] ?? ''])) : r))
  return { columns: d.columns, rows, name: d.source || '' }
}

const telHref = (v) => `tel:${String(v).replace(/[^\d+]/g, '').replace(/^0/, '+880')}`

export default function PrivateDetails() {
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [group, setGroup] = useState('')

  const open = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    try {
      setFile({ ...parseFile(await f.text()), fileName: f.name })
      setError('')
    } catch (err) {
      setError(`Could not read ${f.name}: ${err.message}`)
    }
  }

  const groups = useMemo(() => (file ? [...new Set(file.rows.map((r) => r.Group).filter(Boolean))] : []), [file])
  const shown = useMemo(() => {
    if (!file) return []
    const s = q.trim().toLowerCase()
    return file.rows.filter((r) => (!group || r.Group === group)
      && (!s || Object.values(r).some((v) => String(v).toLowerCase().includes(s))))
  }, [file, q, group])

  const fileInput = (
    <label className="a-file">
      <input type="file" accept=".json,application/json" onChange={open} />
      <span className="button-like">{file ? 'Open another file…' : <><Icon name="folder" /> Open staff file…</>}</span>
    </label>
  )

  if (!file) {
    return (
      <section className="card a-empty">
        <h2>Teachers &amp; Staff (private details)</h2>
        <p className="muted">
          Mobile numbers and dates of birth are not on the website or in GitHub.
          Open the private file from this computer to see them:<br />
          <code>private/people/staff-private.json</code>
        </p>
        <div className="a-row">{fileInput}</div>
        {error && <p className="a-error">{error}</p>}
        <p className="muted small">The file is read in this browser only and is not uploaded or saved. Reloading the page clears it.</p>
      </section>
    )
  }

  return (
    <section className="card">
      <div className="a-status">
        <div>
          <h2 style={{ margin: 0 }}>Teachers &amp; Staff</h2>
          <p className="muted small"><Icon name="lock" /> Private: {file.fileName} · {file.rows.length} people · not shown on the public site</p>
        </div>
        <div className="a-status-actions">
          {fileInput}
          <button className="secondary" onClick={() => setFile(null)}>Close file</button>
        </div>
      </div>
      {error && <p className="a-error">{error}</p>}
      <div className="list-head">
        <div className="chips" style={{ margin: 0 }}>
          <button className={`chip ${!group ? 'on' : ''}`} onClick={() => setGroup('')}>All <b>{file.rows.length}</b></button>
          {groups.map((g) => (
            <button key={g} className={`chip ${group === g ? 'on' : ''}`} onClick={() => setGroup(g)}>
              {g} <b>{file.rows.filter((r) => r.Group === g).length}</b>
            </button>
          ))}
        </div>
        <input className="filter" placeholder="Search name, index, mobile…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="table-wrap a-table">
        <table>
          <thead><tr>{file.columns.map((c) => <th key={c}>{c}</th>)}</tr></thead>
          <tbody>
            {shown.map((r, i) => (
              <tr key={i}>
                {file.columns.map((c) => (
                  <td key={c} lang={c === 'Name' || c === 'Designation' ? 'bn' : undefined}>
                    {c === 'Mobile' && r[c] ? <a href={telHref(r[c])}>{r[c]}</a> : r[c]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
