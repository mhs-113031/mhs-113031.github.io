// Admin: Report data. The numbers behind the Reports charts as tables, with filters: which data,
// dates (presets or custom), grouping by day / week / month, totals or over time, search, sorting
// and a CSV download of exactly what is shown.
import { useMemo, useState } from 'react'
import Icon from '../Icon.jsx'
import Beta from '../Beta.jsx'
import {
  DAY, WEEKDAYS, todayKey, keyOf, fromKey, dhakaDate, keysBetween, isoOf, keyOfIso, shortDay, periodOf,
  pageName, hourRange, CLASSES, DEVICES, LANGS, SOURCES, classOf, num, group, lookupsOf, postViewsOf, downloadCsv,
} from './reportsLib.js'

const named = (list) => (k) => list.find(([id]) => id === k)?.[1] || k
const DATASETS = [
  { id: 'daily', group: 'Website', label: 'Daily totals', time: true },
  { id: 'pages', group: 'Website', label: 'Pages', field: 'pages', item: 'Page', unit: 'Views', name: pageName, search: true },
  { id: 'lookups', group: 'Website', label: 'Result lookups', field: 'lookups', item: 'Result', unit: 'Lookups', name: pageName, search: true },
  { id: 'posts', group: 'Website', label: 'Blog post views', field: 'posts', item: 'Post', unit: 'Views', search: true },
  { id: 'hours', group: 'Website', label: 'Hours of the day', field: 'hours', item: 'Hour', unit: 'Views', name: (h) => hourRange(+h), fixed: Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0')) },
  { id: 'weekdays', group: 'Website', label: 'Days of the week', item: 'Day', unit: 'Views', totalsOnly: true },
  { id: 'devices', group: 'Website', label: 'Devices', field: 'devices', item: 'Device', unit: 'Visits', name: named(DEVICES), fixed: DEVICES.map(([k]) => k) },
  { id: 'langs', group: 'Website', label: 'Website language', field: 'langs', item: 'Language', unit: 'Visits', name: named(LANGS), fixed: LANGS.map(([k]) => k) },
  { id: 'sources', group: 'Website', label: 'Where visitors came from', field: 'sources', item: 'Source', unit: 'Visits', name: named(SOURCES), fixed: SOURCES.map(([k]) => k) },
  { id: 'published', group: 'Blog and students', label: 'Posts published', time: true },
  { id: 'classes', group: 'Blog and students', label: 'Student accounts by class', noDates: true },
]

const PRESETS = [
  ['today', 'Today'], ['yesterday', 'Yesterday'], ['last7', 'Last 7 days'], ['last30', 'Last 30 days'], ['last90', 'Last 90 days'],
  ['thismonth', 'This month'], ['lastmonth', 'Last month'], ['last365', 'Last 365 days'], ['custom', 'Custom dates'],
]
function presetRange(id, now) {
  const today = todayKey(now)
  const back = (n) => todayKey(now - n * DAY)
  const d = dhakaDate(now)
  switch (id) {
    case 'today': return [today, today]
    case 'yesterday': return [back(1), back(1)]
    case 'last7': return [back(6), today]
    case 'last90': return [back(89), today]
    case 'last365': return [back(364), today]
    case 'thismonth': return [`${today.slice(0, 6)}01`, today]
    case 'lastmonth': {
      const first = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1))
      const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 0))
      return [keyOf(first), keyOf(last)]
    }
    default: return [back(29), today]
  }
}

const TOP = 12 // columns in an "over time" table before the rest go into "Other"

export default function ReportData({ dataset, stats, community, now, startRange, loading, onRefresh }) {
  const ds = DATASETS.find((d) => d.id === dataset) || DATASETS[0]
  const [preset, setPreset] = useState(`last${startRange}`)
  const [custom, setCustom] = useState(() => presetRange(`last${startRange}`, now))
  const [by, setBy] = useState('day')
  const [view, setView] = useState('total')
  const [q, setQ] = useState('')
  const [hideEmpty, setHideEmpty] = useState(false)
  const [sort, setSort] = useState(null) // { col, dir: 1 | -1 }

  const [from, to] = preset === 'custom' ? custom : presetRange(preset, now)
  const overTime = ds.time || (view === 'time' && !ds.totalsOnly && !ds.noDates)
  const titles = useMemo(() => Object.fromEntries(Object.entries(community?.published || {}).map(([id, p]) => [id, p.title])), [community])
  const nameOf = useMemo(() => (ds.id === 'posts' ? (k) => titles[k] || 'Removed post' : ds.name || ((k) => k)), [ds, titles])

  const pickPreset = (id) => {
    if (id === 'custom') setCustom([from, to])
    setPreset(id)
  }
  const setDate = (i, iso) => {
    if (!iso) return
    const next = [from, to]
    next[i] = keyOfIso(iso)
    if (next[0] > next[1]) next[1 - i] = next[i]
    setCustom(next)
    setPreset('custom')
  }
  const pickData = (id) => { setSort(null); setQ(''); window.location.hash = `#reports/data/${id}` }

  // Build the table: head [{ label, num }], rows [{ cells, keys }] (keys: sort values), foot cells.
  const table = useMemo(() => {
    const keys = keysBetween(from, to)
    const days = keys.map((k) => stats.days[k] || {})
    const periods = []
    const periodIndex = {}
    keys.forEach((k, i) => {
      const p = periodOf(k, by)
      if (!(p.id in periodIndex)) { periodIndex[p.id] = periods.length; periods.push({ ...p, days: [] }) }
      periods[periodIndex[p.id]].days.push(days[i])
    })
    const words = q.trim().toLowerCase()
    const match = (label) => !words || String(label).toLowerCase().includes(words)
    const periodHead = { label: by === 'month' ? 'Month' : by === 'week' ? 'Week' : 'Day' }

    if (ds.id === 'daily') {
      const head = [periodHead, ...['Page views', 'Visits', 'New visitors', 'Returning visitors', 'Result lookups', 'Blog post views'].map((label) => ({ label, num: true }))]
      const rows = periods.map((p) => {
        const s = (f) => p.days.reduce((a, d) => a + num(f(d)), 0)
        const visits = s((d) => d.visits)
        const fresh = s((d) => d.newVisitors)
        return { cells: [p.label, s((d) => d.views), visits, fresh, Math.max(0, visits - fresh), s(lookupsOf), s(postViewsOf)], keys: [p.id] }
      })
      return { head, rows: hideEmpty ? rows.filter((r) => r.cells[1] > 0) : rows, sum: true }
    }

    if (ds.id === 'published') {
      const posts = Object.values(community?.published || {})
      const head = [periodHead, { label: 'School', num: true }, { label: 'Students', num: true }, { label: 'Total', num: true }]
      const rows = periods.map((p) => {
        const inP = posts.filter((x) => x.publishedAt && periodOf(todayKey(x.publishedAt), by).id === p.id && todayKey(x.publishedAt) >= from && todayKey(x.publishedAt) <= to)
        const school = inP.filter((x) => x.area === 'school').length
        return { cells: [p.label, school, inP.length - school, inP.length], keys: [p.id] }
      })
      return { head, rows: hideEmpty ? rows.filter((r) => r.cells[3] > 0) : rows, sum: true }
    }

    if (ds.id === 'classes') {
      const students = Object.values(community?.students || {})
      const head = [{ label: 'Class' }, { label: 'Accounts', num: true }, { label: 'Verified', num: true }, { label: 'Waiting', num: true }]
      const rows = CLASSES.map(([k, label], i) => {
        const inC = students.filter((s) => classOf(s) === k)
        const ok = inC.filter((s) => s.verified).length
        return { cells: [label, inC.length, ok, inC.length - ok], keys: [i] }
      })
      return { head, rows, sum: true }
    }

    if (ds.id === 'weekdays') {
      const totals = WEEKDAYS.map(() => 0)
      keys.forEach((k, i) => { totals[fromKey(k).getUTCDay()] += num(days[i].views) })
      const all = totals.reduce((a, v) => a + v, 0)
      // Saturday first, like the school week.
      const order = [6, 0, 1, 2, 3, 4, 5]
      const head = [{ label: 'Day' }, { label: 'Views', num: true }, { label: 'Share', num: true, pct: true }]
      return { head, rows: order.map((w, i) => ({ cells: [WEEKDAYS[w], totals[w], all ? totals[w] / all : 0], keys: [i] })), sum: true }
    }

    // Breakdowns: pages, lookups, posts, hours, devices, langs, sources.
    const totals = group(days, ds.field)
    const itemKeys = (ds.fixed || Object.keys(totals)).filter((k) => match(nameOf(k)))
    if (!overTime) {
      const all = itemKeys.reduce((a, k) => a + (totals[k] || 0), 0)
      const head = [{ label: ds.item }, { label: ds.unit, num: true }, { label: 'Share', num: true, pct: true }]
      let rows = itemKeys.map((k, i) => ({ cells: [nameOf(k), totals[k] || 0, all ? (totals[k] || 0) / all : 0], keys: [ds.fixed ? i : nameOf(k)] }))
      if (!ds.fixed) rows.sort((a, b) => b.cells[1] - a.cells[1])
      if (hideEmpty) rows = rows.filter((r) => r.cells[1] > 0)
      return { head, rows, sum: true }
    }
    const ordered = ds.fixed ? itemKeys : [...itemKeys].sort((a, b) => (totals[b] || 0) - (totals[a] || 0))
    const shown = ds.fixed ? ordered : ordered.slice(0, TOP)
    const rest = ds.fixed ? [] : ordered.slice(TOP)
    const head = [periodHead, ...shown.map((k) => ({ label: nameOf(k), num: true })), ...(rest.length ? [{ label: `Other (${rest.length})`, num: true }] : []), { label: 'Total', num: true }]
    let rows = periods.map((p) => {
      const g = group(p.days, ds.field)
      const vals = shown.map((k) => g[k] || 0)
      const other = rest.reduce((a, k) => a + (g[k] || 0), 0)
      const cells = [p.label, ...vals, ...(rest.length ? [other] : [])]
      return { cells: [...cells, vals.reduce((a, v) => a + v, 0) + other], keys: [p.id] }
    })
    if (hideEmpty) rows = rows.filter((r) => r.cells[r.cells.length - 1] > 0)
    return { head, rows, sum: true }
  }, [ds, stats, community, from, to, by, q, hideEmpty, overTime, nameOf])

  const rows = useMemo(() => {
    if (!sort) return table.rows
    const v = (r) => (sort.col === 0 ? r.keys[0] : r.cells[sort.col])
    return [...table.rows].sort((a, b) => (v(a) > v(b) ? 1 : v(a) < v(b) ? -1 : 0) * sort.dir)
  }, [table, sort])
  const foot = table.sum && rows.length > 1 ? table.head.map((h, i) => (i === 0 ? 'Total' : h.pct ? 1 : rows.reduce((a, r) => a + (Number(r.cells[i]) || 0), 0))) : null
  const show = (v, h) => (h?.pct ? `${(v * 100).toFixed(1)}%` : typeof v === 'number' ? Math.round(v).toLocaleString('en-IN') : v)
  const clickSort = (i) => setSort((s) => (s?.col === i ? (s.dir === -1 ? { col: i, dir: 1 } : null) : { col: i, dir: i === 0 ? 1 : -1 }))
  const rangeText = ds.noDates ? 'All accounts' : from === to ? shortDay(from) + ` ${from.slice(0, 4)}` : `${shortDay(from)} ${from.slice(0, 4)} – ${shortDay(to)} ${to.slice(0, 4)}`
  const csv = () => downloadCsv(`${ds.id}${ds.noDates ? '' : `-${from}-${to}`}${overTime ? `-by-${by}` : ''}.csv`,
    table.head.map((h) => h.label), [...rows, ...(foot ? [{ cells: foot }] : [])].map((r) => r.cells.map((c, i) => (table.head[i]?.pct ? (c * 100).toFixed(1) : c))))
  const earliest = Object.keys(stats.days)[0]

  return (
    <div className={`ge rp rd ${loading ? 'rp-loading' : ''}`}>
      <section className="card pe-head">
        <div>
          <a className="rd-back" href="#reports"><Icon name="back" /> Reports</a>
          <h2>Report data<Beta /></h2>
          <p className="muted small">The numbers behind the charts. Choose the data and dates, then sort by any column or download it.</p>
        </div>
        <div className="a-row">
          <button className="secondary icon-btn" onClick={onRefresh} disabled={loading} title="Refresh" aria-label="Refresh"><Icon name="refresh" /></button>
        </div>
      </section>

      <section className="card rd-filters" aria-label="Filters">
        <label className="rd-field rd-wide"><small>Data</small>
          <select value={ds.id} onChange={(e) => pickData(e.target.value)}>
            {['Website', 'Blog and students'].map((g) => (
              <optgroup key={g} label={g}>{DATASETS.filter((d) => d.group === g).map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</optgroup>
            ))}
          </select>
        </label>
        {!ds.noDates && (
          <>
            <label className="rd-field"><small>Dates</small>
              <select value={preset} onChange={(e) => pickPreset(e.target.value)}>
                {PRESETS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </label>
            <label className="rd-field"><small>From</small>
              <input type="date" value={isoOf(from)} max={isoOf(to)} min={earliest ? isoOf(earliest) : undefined} onChange={(e) => setDate(0, e.target.value)} />
            </label>
            <label className="rd-field"><small>To</small>
              <input type="date" value={isoOf(to)} min={isoOf(from)} max={isoOf(todayKey(now))} onChange={(e) => setDate(1, e.target.value)} />
            </label>
          </>
        )}
        {!ds.time && !ds.totalsOnly && !ds.noDates && (
          <div className="rd-field"><small>Show</small>
            <div className="re-seg" role="group" aria-label="Show">
              {[['total', 'Totals'], ['time', 'Over time']].map(([id, label]) => (
                <button key={id} type="button" aria-pressed={view === id} className={view === id ? 'on' : ''} onClick={() => { setView(id); setSort(null) }}>{label}</button>
              ))}
            </div>
          </div>
        )}
        {overTime && (
          <div className="rd-field"><small>Group by</small>
            <div className="re-seg" role="group" aria-label="Group by">
              {[['day', 'Day'], ['week', 'Week'], ['month', 'Month']].map(([id, label]) => (
                <button key={id} type="button" aria-pressed={by === id} className={by === id ? 'on' : ''} onClick={() => setBy(id)}>{label}</button>
              ))}
            </div>
          </div>
        )}
        {ds.search && (
          <label className="rd-field"><small>Search</small>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Find a ${ds.item.toLowerCase()}…`} />
          </label>
        )}
        {(overTime || (!ds.noDates && !ds.totalsOnly)) && (
          <label className="rd-check"><input type="checkbox" checked={hideEmpty} onChange={(e) => setHideEmpty(e.target.checked)} /> Hide rows with no {overTime ? 'activity' : 'views'}</label>
        )}
      </section>

      <section className="card rd-result">
        <div className="rd-summary">
          <p><b>{ds.label}</b><span className="muted"> · {rangeText} · {rows.length} {rows.length === 1 ? 'row' : 'rows'}</span></p>
          <button type="button" className="secondary" onClick={csv} disabled={!rows.length}><Icon name="download" /> Download CSV</button>
        </div>
        {!rows.length ? <p className="muted small">Nothing for these filters.</p> : (
          <div className="rd-scroll">
            <table className="rd-table">
              <thead>
                <tr>{table.head.map((h, i) => (
                  <th key={h.label + i} className={h.num ? 'n' : ''} aria-sort={sort?.col === i ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
                    <button type="button" onClick={() => clickSort(i)}>
                      {h.label}<span className="rd-sort" aria-hidden>{sort?.col === i ? (sort.dir === 1 ? '▲' : '▼') : '↕'}</span>
                    </button>
                  </th>
                ))}</tr>
              </thead>
              <tbody>
                {rows.map((r, ri) => (
                  <tr key={ri}>{r.cells.map((c, i) => i === 0 ? <th key={i} scope="row">{c}</th> : <td key={i} className="n">{show(c, table.head[i])}</td>)}</tr>
                ))}
              </tbody>
              {foot && <tfoot><tr>{foot.map((c, i) => i === 0 ? <th key={i} scope="row">{c}</th> : <td key={i} className="n">{show(c, table.head[i])}</td>)}</tr></tfoot>}
            </table>
          </div>
        )}
        {!ds.noDates && earliest && from < earliest && <p className="muted small">Counting started on {shortDay(earliest)} {earliest.slice(0, 4)}; earlier days show 0.</p>}
        {overTime && table.head.some((h) => h.label.startsWith('Other (')) && <p className="muted small">The {TOP} biggest are shown as columns; the rest are added up under “Other”.</p>}
      </section>
    </div>
  )
}
