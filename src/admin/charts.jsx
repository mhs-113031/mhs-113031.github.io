// Small chart pieces for the admin Reports page: plain SVG and HTML, no chart library.
// Colours: one series uses slot 1; splits use the fixed categorical order (see reports.css).
// Every chart has a table view, so no value depends on hovering or on colour alone.
import { useLayoutEffect, useRef, useState } from 'react'
import { SLOTS, INK_ON, fmt, full } from './chartKit.js'

function useWidth() {
  const ref = useRef(null)
  const [w, setW] = useState(600)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

// Clean axis ticks: 0 and 3–5 round steps up to at least max.
function ticks(max) {
  if (max <= 0) return [0, 1]
  const raw = max / 4
  const mag = 10 ** Math.floor(Math.log10(raw))
  // Counts are whole numbers, so the step is at least 1 (no 0, 0.25, 0.5 … ticks).
  const step = Math.max(1, [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) || mag * 10)
  const out = []
  for (let v = 0; v < max + step * 0.999; v += step) out.push(Math.round(v * 100) / 100)
  return out.length < 2 ? [0, step] : out
}

/* ---------- Card with a table view ---------- */

export function ChartCard({ title, sub, table, children, className = '' }) {
  return (
    <section className={`card rp-card ${className}`}>
      <header className="rp-card-head">
        <h3>{title}</h3>
        {sub && <p>{sub}</p>}
      </header>
      {children}
      {table && (
        <details className="rp-table">
          <summary>Show as table</summary>
          <div className="rp-table-scroll">
            <table>
              <thead><tr>{table.head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
              <tbody>{table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{typeof c === 'number' ? full(c) : c}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </details>
      )}
    </section>
  )
}

/* ---------- Stat tile ---------- */

export function Stat({ label, value, prev, note, hero }) {
  let delta = null
  if (prev !== undefined && prev !== null) {
    if (prev === 0) delta = value > 0 ? { text: 'new', dir: 'up' } : null
    else {
      const pct = Math.round(((value - prev) / prev) * 100)
      delta = { text: `${pct > 0 ? '+' : ''}${pct}%`, dir: pct > 0 ? 'up' : pct < 0 ? 'down' : 'flat' }
    }
  }
  return (
    <div className={`rp-stat ${hero ? 'hero' : ''}`}>
      <span className="rp-stat-label">{label}</span>
      <b className="rp-stat-value">{fmt(value)}</b>
      {delta && <span className={`rp-delta ${delta.dir}`}>{delta.dir === 'up' ? '▲' : delta.dir === 'down' ? '▼' : '■'} {delta.text} <small>vs previous period</small></span>}
      {note && <span className="rp-stat-note">{note}</span>}
    </div>
  )
}

/* ---------- Tooltip ---------- */

function Tip({ tip }) {
  if (!tip) return null
  return (
    <div className="rp-tip" style={{ left: tip.x, top: tip.y }} role="status">
      <div className="rp-tip-title">{tip.title}</div>
      {tip.rows.map((r) => (
        <div key={r.name} className="rp-tip-row">
          {r.color && <i style={{ background: r.color }} aria-hidden />}<b>{full(r.value)}</b><span>{r.name}</span>
        </div>
      ))}
    </div>
  )
}

/* ---------- Line chart over days (one axis; crosshair snaps to the nearest day) ---------- */

export function LineChart({ labels, series, height = 240 }) {
  const [ref, w] = useWidth()
  const [hover, setHover] = useState(null)
  const pad = { l: 44, r: 16, t: 12, b: 28 }
  const iw = w - pad.l - pad.r
  const ih = height - pad.t - pad.b
  const max = Math.max(1, ...series.flatMap((s) => s.values))
  const yt = ticks(max)
  const top = yt[yt.length - 1]
  const n = labels.length
  const x = (i) => pad.l + (n === 1 ? iw / 2 : (i / (n - 1)) * iw)
  const y = (v) => pad.t + ih - (v / top) * ih
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 70))))
  const pick = (clientX) => {
    const box = ref.current.getBoundingClientRect()
    const i = Math.round(((clientX - box.left - pad.l) / iw) * (n - 1))
    setHover(Math.max(0, Math.min(n - 1, i)))
  }
  const onKey = (e) => {
    if (e.key === 'ArrowRight') setHover((h) => Math.min(n - 1, (h ?? -1) + 1))
    else if (e.key === 'ArrowLeft') setHover((h) => Math.max(0, (h ?? n) - 1))
    else return
    e.preventDefault()
  }
  const tip = hover === null ? null : {
    x: Math.min(x(hover) + 12, w - 170), y: pad.t,
    title: labels[hover].long, rows: series.map((s) => ({ name: s.name, value: s.values[hover], color: s.color })),
  }
  const path = (vals) => vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('')
  return (
    <div className="rp-plot" ref={ref}>
      <svg width={w} height={height} role="img" tabIndex={0} onKeyDown={onKey} onBlur={() => setHover(null)}
        aria-label={`${series.map((s) => s.name).join(' and ')} per day. Use the arrow keys to read each day.`}
        onPointerMove={(e) => pick(e.clientX)} onPointerLeave={() => setHover(null)}>
        {yt.map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={w - pad.r} y1={y(v)} y2={y(v)} className={v === 0 ? 'rp-base' : 'rp-gridline'} />
            <text x={pad.l - 8} y={y(v)} className="rp-axis" textAnchor="end" dominantBaseline="middle">{fmt(v)}</text>
          </g>
        ))}
        {labels.map((l, i) => (i % every === 0 || i === n - 1) && (i === n - 1 || n - 1 - i >= every * 0.6) && (
          <text key={i} x={x(i)} y={height - 8} className="rp-axis" textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}>{l.short}</text>
        ))}
        {series[0] && <path d={`${path(series[0].values)}L${x(n - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill={series[0].color} opacity=".1" />}
        {series.map((s) => <path key={s.name} d={path(s.values)} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />)}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + ih} className="rp-cross" />}
        {series.map((s) => {
          const i = hover ?? n - 1
          return <circle key={s.name} cx={x(i)} cy={y(s.values[i])} r="4.5" fill={s.color} stroke="#fff" strokeWidth="2" />
        })}
      </svg>
      <Tip tip={tip} />
    </div>
  )
}

/* ---------- Columns (hours of the day, weekdays, months) ---------- */

export function Columns({ items, height = 200, color = SLOTS[0], unit = 'views' }) {
  const [ref, w] = useWidth()
  const [hover, setHover] = useState(null)
  const pad = { l: 40, r: 8, t: 18, b: 26 }
  const iw = w - pad.l - pad.r
  const ih = height - pad.t - pad.b
  const max = Math.max(1, ...items.map((d) => d.value))
  const yt = ticks(max)
  const top = yt[yt.length - 1]
  const band = iw / items.length
  const bw = Math.max(3, Math.min(24, band - 2))
  const y = (v) => pad.t + ih - (v / top) * ih
  const peak = items.reduce((a, d, i) => (d.value > items[a].value ? i : a), 0)
  const every = Math.max(1, Math.ceil(items.length / Math.max(2, Math.floor(iw / 34))))
  const tip = hover === null ? null : {
    x: Math.min(pad.l + band * hover + band / 2 + 10, w - 160), y: 0,
    title: items[hover].long || items[hover].label, rows: [{ name: unit, value: items[hover].value }],
  }
  return (
    <div className="rp-plot" ref={ref}>
      <svg width={w} height={height} role="img" aria-label={`${unit} by ${items.map((d) => `${d.long || d.label}: ${d.value}`).join(', ')}`}
        onPointerLeave={() => setHover(null)}>
        {yt.map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={w - pad.r} y1={y(v)} y2={y(v)} className={v === 0 ? 'rp-base' : 'rp-gridline'} />
            <text x={pad.l - 8} y={y(v)} className="rp-axis" textAnchor="end" dominantBaseline="middle">{fmt(v)}</text>
          </g>
        ))}
        {items.map((d, i) => {
          const cx = pad.l + band * i + band / 2
          const h = Math.max(0, y(0) - y(d.value))
          const r = Math.min(4, bw / 2, h)
          const x0 = cx - bw / 2
          const yy = y(d.value)
          return (
            <g key={d.label} onPointerEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0}
              aria-label={`${d.long || d.label}: ${d.value} ${unit}`} className={hover === i ? 'rp-col on' : 'rp-col'}>
              <rect x={pad.l + band * i} y={pad.t} width={band} height={ih} fill="transparent" />
              {h > 0 && <path fill={color} d={`M${x0},${y(0)}V${yy + r}Q${x0},${yy} ${x0 + r},${yy}H${x0 + bw - r}Q${x0 + bw},${yy} ${x0 + bw},${yy + r}V${y(0)}Z`} />}
              {(i % every === 0) && <text x={cx} y={height - 8} className="rp-axis" textAnchor="middle">{d.label}</text>}
              {i === peak && d.value > 0 && <text x={cx} y={yy - 5} className="rp-val" textAnchor="middle">{fmt(d.value)}</text>}
            </g>
          )
        })}
      </svg>
      <Tip tip={tip} />
    </div>
  )
}

/* ---------- Horizontal bars (top pages, results, posts, classes) ---------- */

export function Bars({ items, empty = 'Nothing yet.', limit = 10, color = SLOTS[0] }) {
  const [all, setAll] = useState(false)
  if (!items.length) return <p className="muted small rp-empty">{empty}</p>
  const max = Math.max(1, ...items.map((d) => d.value))
  const total = items.reduce((a, d) => a + d.value, 0)
  const shown = all ? items : items.slice(0, limit)
  return (
    <>
      <ul className="rp-bars">
        {shown.map((d) => (
          <li key={d.key || d.label} title={`${d.label}: ${full(d.value)} (${Math.round((d.value / (total || 1)) * 100)}%)`}>
            <span className="rp-bar-label">{d.label}</span>
            <span className="rp-bar-track"><i style={{ width: `${(d.value / max) * 100}%`, background: color }} /></span>
            <b className="rp-bar-val">{full(d.value)}</b>
          </li>
        ))}
      </ul>
      {items.length > limit && <button type="button" className="rp-more" onClick={() => setAll((a) => !a)}>{all ? 'Show fewer' : `Show all ${items.length}`}</button>}
    </>
  )
}

/* ---------- One whole split into parts (tall segmented bar + legend) ---------- */

export function Split({ parts, empty = 'Nothing yet.' }) {
  const total = parts.reduce((a, p) => a + p.value, 0)
  if (!total) return <p className="muted small rp-empty">{empty}</p>
  return (
    <div className="rp-split">
      <div className="rp-seg" role="img" aria-label={parts.map((p) => `${p.label} ${p.value} (${Math.round((p.value / total) * 100)}%)`).join(', ')}>
        {parts.map((p, i) => p.value > 0 && (
          <span key={p.label} style={{ flexGrow: p.value, background: SLOTS[p.slot ?? i], color: INK_ON[p.slot ?? i] }}
            title={`${p.label}: ${full(p.value)} (${Math.round((p.value / total) * 100)}%)`}>
            {p.value / total >= 0.12 ? `${Math.round((p.value / total) * 100)}%` : ''}
          </span>
        ))}
      </div>
      <ul className="rp-legend">
        {parts.map((p, i) => (
          <li key={p.label}><i style={{ background: SLOTS[p.slot ?? i] }} aria-hidden />{p.label} <b>{full(p.value)}</b></li>
        ))}
      </ul>
    </div>
  )
}

