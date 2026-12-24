// Admin: Reports. Page views from stats/days (counted by src/pageStats.js on the live site, readable
// by admins only), the footer's total visits, and the students and blog in Firebase.
import { useCallback, useEffect, useMemo, useState } from 'react'
import Icon from '../Icon.jsx'
import Beta from '../Beta.jsx'
import FirebaseGate from './FirebaseGate.jsx'
import { fbAdmin } from './communityApi.js'
import { db } from '../community/firebase.js'
import { RESULTS } from '../config.js'
import { ChartCard, Stat, LineChart, Columns, Bars, Split } from './charts.jsx'
import { SLOTS } from './chartKit.js'
import './pagesEditor.css'
import './galleryEditor.css'
import './reports.css'

const RANGES = [[7, 'Last 7 days'], [30, 'Last 30 days'], [90, 'Last 90 days']]
const DAY = 86400000
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const pad = (n) => String(n).padStart(2, '0')

// Day keys in Dhaka time (UTC+6), like the counter uses.
const dhakaDate = (ms) => new Date(ms + 6 * 3600000)
const keyOf = (d) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`
const fromKey = (k) => new Date(Date.UTC(+k.slice(0, 4), +k.slice(4, 6) - 1, +k.slice(6, 8)))
const dayKeys = (todayMs, count) => Array.from({ length: count }, (_, i) => keyOf(dhakaDate(todayMs - (count - 1 - i) * DAY)))

const PAGE_NAMES = {
  home: 'Home', results: 'All results', contact: 'Contact', about: 'About us', terms: 'Terms of use', privacy: 'Privacy',
  login: 'Log in', signup: 'Sign up', account: 'My account', gallery: 'Gallery', blog: 'Blog',
  students: 'Students', teachers: 'Teachers', staff: 'Staff',
}
const pageName = (k) => RESULTS.find((r) => r.id === k)?.label?.en || PAGE_NAMES[k] || k
const hourName = (h) => `${h % 12 || 12}${h % 24 < 12 ? 'am' : 'pm'}`
const CLASSES = [['6', 'Class 6'], ['7', 'Class 7'], ['8', 'Class 8'], ['9', 'Class 9'], ['10', 'Class 10'], ['ex', 'Ex-students']]

const sum = (days, f) => days.reduce((a, d) => a + (Number(f(d)) || 0), 0)
// { key: total } over several days for one group (pages, hours, …)
function group(days, name) {
  const out = {}
  for (const d of days) for (const [k, v] of Object.entries(d?.[name] || {})) out[k] = (out[k] || 0) + (Number(v) || 0)
  return out
}
const ranked = (obj, label = (k) => k) => Object.entries(obj).map(([k, v]) => ({ key: k, label: label(k), value: v })).sort((a, b) => b.value - a.value)

function csv(keys, byDay) {
  const head = ['date', 'views', 'visits', 'new_visitors', 'result_lookups']
  const rows = keys.map((k) => {
    const d = byDay[k] || {}
    return [`${k.slice(0, 4)}-${k.slice(4, 6)}-${k.slice(6)}`, d.views || 0, d.visits || 0, d.newVisitors || 0, sum([d], (x) => Object.values(x.lookups || {}).reduce((a, v) => a + v, 0))]
  })
  return [head, ...rows].map((r) => r.join(',')).join('\n')
}

function Reports() {
  const [range, setRange] = useState(() => Number(sessionStorage.getItem('rp-range')) || 30)
  const [stats, setStats] = useState(null)
  const [community, setCommunity] = useState(null)
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(true)
  const [now, setNow] = useState(() => Date.now())

  // t: the time the reports are for (today's date in Dhaka).
  const load = useCallback((t) => {
    const start = keyOf(dhakaDate(t - (90 * 2 - 1) * DAY)) // the longest range and the period before it
    Promise.all([
      db('stats/days', { auth: fbAdmin, query: { orderBy: '"$key"', startAt: `"${start}"` } }),
      db('visits').catch(() => null),
      db('blog/published').catch(() => null),
      db('blog/pending', { auth: fbAdmin }).catch(() => null),
      db('students', { auth: fbAdmin }).catch(() => null),
    ]).then(([days, visits, published, pending, students]) => {
      setErr('')
      setNow(t)
      setStats({ days: days || {}, visits: Number(visits) || 0 })
      setCommunity({ published: published || {}, pending: pending || {}, students: students || {} })
    }).catch((e) => setErr(e.code === 'Permission denied'
      ? 'The database rules don’t allow reading reports yet. Publish database.rules.json in the Firebase console (Realtime Database → Rules), then refresh.'
      : e.message)).finally(() => setLoading(false))
  }, [])
  useEffect(() => { load(Date.now()) }, [load])
  const refresh = () => { setLoading(true); load(Date.now()) }
  const pickRange = (r) => { setRange(r); try { sessionStorage.setItem('rp-range', String(r)) } catch { /* blocked */ } }

  const view = useMemo(() => {
    if (!stats) return null
    const keys = dayKeys(now, range)
    const prevKeys = dayKeys(now - range * DAY, range)
    const days = keys.map((k) => stats.days[k] || {})
    const prev = prevKeys.map((k) => stats.days[k] || {})
    const lookups = (d) => Object.values(d.lookups || {}).reduce((a, v) => a + (Number(v) || 0), 0)
    const totals = (ds) => ({ views: sum(ds, (d) => d.views), visits: sum(ds, (d) => d.visits), fresh: sum(ds, (d) => d.newVisitors), lookups: sum(ds, lookups) })
    const labels = keys.map((k, i) => {
      const d = fromKey(k)
      const long = `${WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`
      return { short: `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`, long: i === keys.length - 1 ? `${long} (today, so far)` : long }
    })
    const hours = group(days, 'hours')
    const weekdays = WEEKDAYS.map(() => 0)
    keys.forEach((k, i) => { weekdays[fromKey(k).getUTCDay()] += Number(days[i].views) || 0 })
    return {
      keys, days, labels, now: totals(days), before: totals(prev),
      pages: ranked(group(days, 'pages'), pageName),
      lookups: ranked(group(days, 'lookups'), pageName),
      posts: group(days, 'posts'),
      hours: Array.from({ length: 24 }, (_, h) => ({ label: String(h), long: `${hourName(h)} – ${hourName(h + 1)}`, value: hours[pad(h)] || 0 })),
      weekdays: WEEKDAYS.map((w, i) => ({ label: w, value: weekdays[i] })),
      devices: group(days, 'devices'), langs: group(days, 'langs'), sources: group(days, 'sources'),
      any: sum(Object.values(stats.days), (d) => d.views) > 0,
    }
  }, [stats, range, now])

  const comm = useMemo(() => {
    if (!community) return null
    const students = Object.values(community.students)
    const published = Object.entries(community.published).map(([id, p]) => ({ ...p, id }))
    const pending = Object.values(community.pending).flatMap((byUser) => Object.values(byUser || {}))
    const months = Array.from({ length: 12 }, (_, i) => {
      const d = dhakaDate(now)
      const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 11 + i, 1))
      return { y: m.getUTCFullYear(), m: m.getUTCMonth() }
    })
    return {
      students,
      byClass: CLASSES.map(([k, label]) => ({ key: k, label, value: students.filter((s) => (s.role === 'ex' ? 'ex' : String(s.class)) === k).length })),
      verified: students.filter((s) => s.verified).length,
      published,
      waiting: pending.filter((p) => p.status === 'pending').length,
      returned: pending.filter((p) => p.status === 'rejected').length,
      perMonth: months.map(({ y, m }) => ({
        label: MONTHS[m], long: `${MONTHS[m]} ${y}`,
        value: published.filter((p) => { const d = dhakaDate(p.publishedAt || 0); return d.getUTCFullYear() === y && d.getUTCMonth() === m }).length,
      })),
      titles: Object.fromEntries(published.map((p) => [p.id, p.title])),
    }
  }, [community, now])

  const download = () => {
    const blob = new Blob([csv(view.keys, stats.days)], { type: 'text/csv' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `page-views-${view.keys[0]}-${view.keys[view.keys.length - 1]}.csv`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  const rangeLabel = RANGES.find(([r]) => r === range)[1].toLowerCase()
  const share = (obj, names) => names.map(([k, label, slot]) => ({ label, value: obj[k] || 0, slot }))

  return (
    <div className={`ge rp ${loading && view ? 'rp-loading' : ''}`}>
      <section className="card pe-head">
        <div>
          <h2>Reports<Beta /></h2>
          <p className="muted small">How many people use the website, which pages they open, and when. Counted on the live site, by day in
            Bangladesh time. Only counts are kept: never roll numbers, names or who visited.</p>
        </div>
      </section>

      <div className="rp-filters">
        <div className="re-seg" role="group" aria-label="Date range">
          {RANGES.map(([r, label]) => (
            <button key={r} type="button" aria-pressed={range === r} className={range === r ? 'on' : ''} onClick={() => pickRange(r)}>{label}</button>
          ))}
        </div>
        <button type="button" className="secondary" onClick={refresh} disabled={loading}><Icon name="refresh" /> Refresh</button>
        {view && <button type="button" className="secondary" onClick={download}><Icon name="download" /> Download CSV</button>}
      </div>

      {err && <p className="alert bad">{err}</p>}
      {!view && !err && <section className="card"><p className="muted">Loading reports…</p></section>}

      {view && (
        <>
          {!view.any && (
            <section className="card pe-help">
              <Icon name="info" />
              <p className="small">No page views have been counted yet. Counting starts on the live website once the new
                database rules are published and the site is updated. Visits from this computer’s test site are not counted.</p>
            </section>
          )}

          <div className="rp-stats">
            <Stat hero label={`Page views, ${rangeLabel}`} value={view.now.views} prev={view.before.views} />
            <Stat label="Visits" value={view.now.visits} prev={view.before.visits} note="Browser tabs that opened the site, once a day" />
            <Stat label="New visitors" value={view.now.fresh} prev={view.before.fresh} note="First visit from that browser" />
            <Stat label="Result lookups" value={view.now.lookups} prev={view.before.lookups} note="Roll numbers searched" />
            <Stat label="All-time visits" value={stats.visits} note="The footer counter" />
          </div>

          <ChartCard title="Page views and visits per day" sub={`${rangeLabel[0].toUpperCase()}${rangeLabel.slice(1)}`}
            table={{ head: ['Day', 'Page views', 'Visits', 'New visitors'], rows: view.keys.map((k, i) => [view.labels[i].long, view.days[i].views || 0, view.days[i].visits || 0, view.days[i].newVisitors || 0]).reverse() }}>
            <ul className="rp-legend rp-legend-top">
              <li><i className="line" style={{ background: SLOTS[0] }} aria-hidden />Page views</li>
              <li><i className="line" style={{ background: SLOTS[1] }} aria-hidden />Visits</li>
            </ul>
            <LineChart labels={view.labels} series={[
              { name: 'Page views', color: SLOTS[0], values: view.days.map((d) => Number(d.views) || 0) },
              { name: 'Visits', color: SLOTS[1], values: view.days.map((d) => Number(d.visits) || 0) },
            ]} />
          </ChartCard>

          <div className="rp-grid">
            <ChartCard title="Most visited pages" sub="Page views"
              table={{ head: ['Page', 'Views'], rows: view.pages.map((p) => [p.label, p.value]) }}>
              <Bars items={view.pages} empty="No page views yet." />
            </ChartCard>
            <ChartCard title="Result lookups" sub="Roll numbers searched, by result"
              table={{ head: ['Result', 'Lookups'], rows: view.lookups.map((p) => [p.label, p.value]) }}>
              <Bars items={view.lookups} empty="No roll numbers searched yet." />
            </ChartCard>
          </div>

          <div className="rp-grid">
            <ChartCard title="Busiest hours" sub="Page views by hour of the day (Bangladesh time)"
              table={{ head: ['Hour', 'Views'], rows: view.hours.map((h) => [h.long, h.value]) }}>
              <Columns items={view.hours} />
            </ChartCard>
            <ChartCard title="Busiest days of the week" sub="Page views"
              table={{ head: ['Day', 'Views'], rows: view.weekdays.map((d) => [d.label, d.value]) }}>
              <Columns items={view.weekdays} />
            </ChartCard>
          </div>

          <div className="rp-grid rp-grid-3">
            <ChartCard title="Devices" sub="Visits, by screen size">
              <Split parts={share(view.devices, [['mobile', 'Phone', 0], ['tablet', 'Tablet', 1], ['desktop', 'Computer', 2]])} empty="No visits yet." />
            </ChartCard>
            <ChartCard title="Website language" sub="Visits">
              <Split parts={share(view.langs, [['bn', 'বাংলা', 0], ['en', 'English', 1]])} empty="No visits yet." />
            </ChartCard>
            <ChartCard title="Where visitors came from" sub="Visits">
              <Split parts={share(view.sources, [['direct', 'Direct or app', 0], ['facebook', 'Facebook', 1], ['google', 'Google', 2], ['other', 'Other sites', 3]])} empty="No visits yet." />
            </ChartCard>
            <ChartCard title="New and returning" sub="Visits">
              <Split parts={[{ label: 'New', value: view.now.fresh, slot: 0 }, { label: 'Returning', value: Math.max(0, view.now.visits - view.now.fresh), slot: 1 }]} empty="No visits yet." />
            </ChartCard>
          </div>

          {comm && (
            <>
              <h3 className="rp-section">Blog and students</h3>
              <div className="rp-stats">
                <Stat label="Published posts" value={comm.published.length} />
                <Stat label="Posts waiting for review" value={comm.waiting} />
                <Stat label="Student accounts" value={comm.students.length} />
                <Stat label="Accounts waiting" value={comm.students.length - comm.verified} />
              </div>
              <div className="rp-grid">
                <ChartCard title="Most read blog posts" sub={`Post views, ${rangeLabel}`}
                  table={{ head: ['Post', 'Views'], rows: ranked(view.posts, (k) => comm.titles[k] || 'Removed post').map((p) => [p.label, p.value]) }}>
                  <Bars items={ranked(view.posts, (k) => comm.titles[k] || 'Removed post')} empty="No posts read yet." />
                </ChartCard>
                <ChartCard title="Posts published per month" sub="Last 12 months"
                  table={{ head: ['Month', 'Posts'], rows: comm.perMonth.map((m) => [m.long, m.value]) }}>
                  <Columns items={comm.perMonth} unit="posts" />
                </ChartCard>
              </div>
              <div className="rp-grid rp-grid-3">
                <ChartCard title="Students by class" sub="All accounts"
                  table={{ head: ['Class', 'Accounts'], rows: comm.byClass.map((c) => [c.label, c.value]) }}>
                  <Bars items={comm.byClass.filter((c) => c.value)} empty="No student accounts yet." />
                </ChartCard>
                <ChartCard title="Account checks" sub="Student accounts">
                  <Split parts={[{ label: 'Verified', value: comm.verified, slot: 0 }, { label: 'Waiting', value: comm.students.length - comm.verified, slot: 1 }]} empty="No student accounts yet." />
                </ChartCard>
                <ChartCard title="Published posts by area">
                  <Split parts={[{ label: 'School', value: comm.published.filter((p) => p.area === 'school').length, slot: 0 }, { label: 'Students', value: comm.published.filter((p) => p.area === 'student').length, slot: 1 }]} empty="No posts yet." />
                </ChartCard>
              </div>
            </>
          )}
        </>
      )}
    </div>
  )
}

export default function ReportsView() {
  return <FirebaseGate><Reports /></FirebaseGate>
}
