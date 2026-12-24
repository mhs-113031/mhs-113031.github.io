// Admin: Reports. Page views from stats/days (counted by src/pageStats.js on the live site, readable
// by admins only), the footer's total visits, and the students and blog in Firebase.
import { useCallback, useEffect, useMemo, useState } from 'react'
import Icon from '../Icon.jsx'
import Beta from '../Beta.jsx'
import FirebaseGate from './FirebaseGate.jsx'
import { fbAdmin } from './communityApi.js'
import { db } from '../community/firebase.js'
import { ChartCard, Stat, LineChart, Columns, Bars, Split } from './charts.jsx'
import { SLOTS } from './chartKit.js'
import ReportData from './ReportData.jsx'
import {
  DAY, MONTHS, WEEKDAYS, pad, dhakaDate, keyOf, fromKey, dayKeys, longDay, shortDay, pageName, hourRange, CLASSES, classOf,
  sum, group, ranked, lookupsOf,
} from './reportsLib.js'
import './pagesEditor.css'
import './galleryEditor.css'
import './reports.css'

const RANGES = [[7, 'Last 7 days'], [30, 'Last 30 days'], [90, 'Last 90 days']]
const LOAD_DAYS = 366 // a year back, for the data page; charts use up to 90 days and the 90 before

// Report data page from the address: #reports/data/<dataset>
const dataFromHash = () => (window.location.hash.match(/^#reports\/data(?:\/([a-z]+))?/) || [])[1] ?? (window.location.hash.startsWith('#reports/data') ? 'daily' : null)

// Loads everything both pages need, once; refresh() loads it again.
function useReportData() {
  const [stats, setStats] = useState(null)
  const [community, setCommunity] = useState(null)
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(true)
  const [now, setNow] = useState(() => Date.now())
  // t: the time the reports are for (today's date in Dhaka).
  const load = useCallback((t) => {
    const start = keyOf(dhakaDate(t - (LOAD_DAYS - 1) * DAY))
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
  return { stats, community, err, loading, now, refresh }
}

function Reports({ stats, community, err, loading, now, refresh, range, pickRange }) {
  const view = useMemo(() => {
    if (!stats) return null
    const keys = dayKeys(now, range)
    const prevKeys = dayKeys(now - range * DAY, range)
    const days = keys.map((k) => stats.days[k] || {})
    const prev = prevKeys.map((k) => stats.days[k] || {})
    const totals = (ds) => ({ views: sum(ds, (d) => d.views), visits: sum(ds, (d) => d.visits), fresh: sum(ds, (d) => d.newVisitors), lookups: sum(ds, lookupsOf) })
    const labels = keys.map((k, i) => ({ short: shortDay(k), long: i === keys.length - 1 ? `${longDay(k)} (today, so far)` : longDay(k) }))
    const hours = group(days, 'hours')
    const weekdays = WEEKDAYS.map(() => 0)
    keys.forEach((k, i) => { weekdays[fromKey(k).getUTCDay()] += Number(days[i].views) || 0 })
    return {
      keys, days, labels, now: totals(days), before: totals(prev),
      pages: ranked(group(days, 'pages'), pageName),
      lookups: ranked(group(days, 'lookups'), pageName),
      posts: group(days, 'posts'),
      hours: Array.from({ length: 24 }, (_, h) => ({ label: String(h), long: hourRange(h), value: hours[pad(h)] || 0 })),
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
      byClass: CLASSES.map(([k, label]) => ({ key: k, label, value: students.filter((s) => classOf(s) === k).length })),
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
        {view && <a className="pe-view" href="#reports/data/daily"><Icon name="columns" /> All report data</a>}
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

          <ChartCard title="Page views and visits per day" sub={`${rangeLabel[0].toUpperCase()}${rangeLabel.slice(1)}`} data="daily">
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
            <ChartCard title="Most visited pages" sub="Page views" data="pages">
              <Bars items={view.pages} empty="No page views yet." />
            </ChartCard>
            <ChartCard title="Result lookups" sub="Roll numbers searched, by result" data="lookups">
              <Bars items={view.lookups} empty="No roll numbers searched yet." />
            </ChartCard>
          </div>

          <div className="rp-grid">
            <ChartCard title="Busiest hours" sub="Page views by hour of the day (Bangladesh time)" data="hours">
              <Columns items={view.hours} />
            </ChartCard>
            <ChartCard title="Busiest days of the week" sub="Page views" data="weekdays">
              <Columns items={view.weekdays} />
            </ChartCard>
          </div>

          <div className="rp-grid rp-grid-3">
            <ChartCard title="Devices" sub="Visits, by screen size" data="devices">
              <Split parts={share(view.devices, [['mobile', 'Phone', 0], ['tablet', 'Tablet', 1], ['desktop', 'Computer', 2]])} empty="No visits yet." />
            </ChartCard>
            <ChartCard title="Website language" sub="Visits" data="langs">
              <Split parts={share(view.langs, [['bn', 'বাংলা', 0], ['en', 'English', 1]])} empty="No visits yet." />
            </ChartCard>
            <ChartCard title="Where visitors came from" sub="Visits" data="sources">
              <Split parts={share(view.sources, [['direct', 'Direct or app', 0], ['facebook', 'Facebook', 1], ['google', 'Google', 2], ['other', 'Other sites', 3]])} empty="No visits yet." />
            </ChartCard>
            <ChartCard title="New and returning" sub="Visits" data="daily">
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
                <ChartCard title="Most read blog posts" sub={`Post views, ${rangeLabel}`} data="posts">
                  <Bars items={ranked(view.posts, (k) => comm.titles[k] || 'Removed post')} empty="No posts read yet." />
                </ChartCard>
                <ChartCard title="Posts published per month" sub="Last 12 months" data="published">
                  <Columns items={comm.perMonth} unit="posts" />
                </ChartCard>
              </div>
              <div className="rp-grid rp-grid-3">
                <ChartCard title="Students by class" sub="All accounts" data="classes">
                  <Bars items={comm.byClass.filter((c) => c.value)} empty="No student accounts yet." />
                </ChartCard>
                <ChartCard title="Account checks" sub="Student accounts" data="classes">
                  <Split parts={[{ label: 'Verified', value: comm.verified, slot: 0 }, { label: 'Waiting', value: comm.students.length - comm.verified, slot: 1 }]} empty="No student accounts yet." />
                </ChartCard>
                <ChartCard title="Published posts by area" data="published">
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

function ReportsHome() {
  const data = useReportData()
  const [page, setPage] = useState(dataFromHash)
  const [range, setRange] = useState(() => Number(sessionStorage.getItem('rp-range')) || 30)
  const pickRange = (r) => { setRange(r); try { sessionStorage.setItem('rp-range', String(r)) } catch { /* blocked */ } }
  useEffect(() => {
    const onHash = () => { setPage(dataFromHash()); window.scrollTo({ top: 0 }) }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  if (page && data.stats) return <ReportData dataset={page} stats={data.stats} community={data.community} now={data.now} startRange={range} loading={data.loading} onRefresh={data.refresh} />
  return <Reports {...data} range={range} pickRange={pickRange} />
}

export default function ReportsView() {
  return <FirebaseGate><ReportsHome /></FirebaseGate>
}
