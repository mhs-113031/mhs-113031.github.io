import { useEffect, useMemo, useRef, useState } from 'react'
import {
  useResults, findKeyColumn, findNameColumn, findStatusColumn, findMeritColumn, findClassColumn, norm, statusKind, hasMarksSheet,
} from './useResults.js'
import Countdown from './Countdown.jsx'
import { formatPublishTime } from './publishTime.js'
import { useNow } from './useNow.js'
import { useT, formatPhone } from './i18n.js'
import { SCHOOL } from './config.js'
import ResultSheet from './ResultSheet.jsx'
import { turnOffPreview } from './preview.js'
import Icon from './Icon.jsx'

const PAGE = 50
// Wider results (e.g. per-subject marks) show only the first columns in the full list;
// the result card always shows everything.
const LIST_MAX_COLS = 8
const POLL_MS = 30000

function Badge({ value }) {
  return <span className={`badge ${statusKind(value)}`}>{value}</span>
}

function Pending({ config, now, checking }) {
  const { t, pick, lang } = useT()
  const target = config.publishAt && new Date(config.publishAt).getTime()
  const before = target && now < target
  return (
    <section className="card pending">
      <div className="pending-icon" aria-hidden><Icon name={before ? 'waiting' : 'refresh'} /></div>
      <h2>{pick(config.title)}</h2>
      {/* The exact time comes from the schedule; the fixed text is only for results without a time. */}
      {target
        ? (
          <p className="pub-when">
            <span>{t(before ? 'publishesOn' : 'scheduledFor')}</span>
            <strong>{formatPublishTime(config.publishAt, lang)}</strong>
            <small>{t('bdTime')}</small>
          </p>
        )
        : <p className="lead">{pick(config.pendingText)}</p>}
      {before && <Countdown target={config.publishAt} now={now} />}
      {target && !before && (
        <p className="checking" aria-live="polite">
          <span className="spinner" aria-hidden /> {checking ? t('checking') : t('publishingShortly')}
        </p>
      )}
      {before && <p className="muted small">{t('autoShow')}</p>}
    </section>
  )
}

const VERDICT = {
  ok: { icon: 'trophy', heading: 'congrats' },
  wait: { icon: 'waiting', heading: 'waiting' },
  bad: { icon: 'info', heading: 'result' },
  neutral: { icon: 'file', heading: 'result' },
}

// Results with many columns (per-subject marks): the first SUMMARY_COLS go in the summary,
// the rest in a compact "subject-wise marks" table.
const SUMMARY_COLS = 10

function ResultCard({ row, columns, allColumns = columns, cols, onShare, shared, onClose }) {
  const { t, num } = useT()
  const status = cols.status ? row[cols.status] : ''
  const kind = statusKind(status)
  const v = VERDICT[kind]
  const merit = cols.merit && row[cols.merit]
  const rest = columns.filter((c) => c !== cols.name && c !== cols.status)
  // Split by position in the original file, so hidden empty columns don't shift the boundary.
  const wide = allColumns.length > SUMMARY_COLS + 2
  const summary = wide ? rest.filter((c) => allColumns.indexOf(c) < SUMMARY_COLS) : rest
  const marks = wide ? rest.filter((c) => allColumns.indexOf(c) >= SUMMARY_COLS) : []
  return (
    <article className={`verdict ${kind}`} aria-live="polite">
      <div className="verdict-head">
        <span className="verdict-icon"><Icon name={v.icon} /></span>
        <div>
          <p className="verdict-title">{t(v.heading)}</p>
          {status && <p className="verdict-status">{kind === 'wait' && merit ? t('waitingPos', { n: num(merit) }) : status}</p>}
        </div>
        {onClose && (
          <button type="button" className="rm-close no-print" aria-label={t('close')} onClick={onClose}>×</button>
        )}
      </div>
      <div className="verdict-body">
        {cols.name && <p className="verdict-name">{row[cols.name]}</p>}
        {wide && <h4 className="verdict-sub">{t('summary')}</h4>}
        <dl>
          {summary.map((c) => (
            <div key={c}>
              <dt>{c}</dt>
              <dd>{row[c] || '—'}</dd>
            </div>
          ))}
        </dl>
        {marks.length > 0 && (
          <>
            <h4 className="verdict-sub">{t('subjectMarks')}</h4>
            <table className="marks">
              <tbody>
                {marks.map((c) => (
                  <tr key={c} className={/total|result|gpa|grade/i.test(c) ? 'strong' : ''}>
                    <th scope="row">{c}</th>
                    <td>{row[c] ? (/result|grade/i.test(c) ? <Badge value={row[c]} /> : row[c]) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
        <div className="verdict-actions no-print">
          <button className="secondary" onClick={() => window.print()}><Icon name="print" /> {t('print')}</button>
          {onShare && <button className="secondary" onClick={onShare}>{shared ? <><Icon name="check" /> {t('copied')}</> : <><Icon name="link" /> {t('share')}</>}</button>}
        </div>
      </div>
    </article>
  )
}

// Columns for the class list of a marks-sheet result (exam), in this order, when present.
const SHEET_LIST = ['Merit Position', 'Roll', 'Student Name', 'Group', 'Total Marks', 'Percentage (%)', 'Result']
const numOr = (v) => { const n = parseFloat(String(v ?? '').replace(/[^\d.]/g, '')); return Number.isFinite(n) ? n : Infinity }

// Class chooser shared by both tabs: one row of equal buttons.
function ClassPicker({ classes, cls, onPick, label, format, counts }) {
  const { num } = useT()
  return (
    <div className="seg" role="radiogroup" aria-label={label} style={{ '--n': classes.length }}>
      {classes.map((c) => (
        <button key={c} type="button" role="radio" aria-checked={norm(cls) === norm(c)}
          className={norm(cls) === norm(c) ? 'on' : ''} onClick={() => onPick(c)}>
          <span>{format(c)}</span>
          {counts && <small>{num(counts.get(c)?.n || 0)}</small>}
        </button>
      ))}
    </div>
  )
}

export default function ResultPage({ config, roll, onRoll }) {
  const { t, num, pick, locale } = useT()
  const title = pick(config.title)
  const state = useResults(config.id, config.publishAt)
  const { status, data, reload } = state
  const now = useNow(1000)
  // With a "Class" column the route is "class/roll" (e.g. "6/12").
  const split = (r) => {
    const i = (r || '').indexOf('/')
    return i < 0 ? ['', r || ''] : [r.slice(0, i), r.slice(i + 1)]
  }
  const [routeCls, routeRoll] = split(roll)
  const [query, setQuery] = useState(routeRoll)
  const [cls, setCls] = useState(routeCls)
  const [needCls, setNeedCls] = useState(false)
  const [filter, setFilter] = useState('')
  const [chip, setChip] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const [shared, setShared] = useState(false)
  const [checking, setChecking] = useState(false)
  const [group, setGroup] = useState('')
  const [sortBy, setSortBy] = useState('merit')
  // Tabs: 'one' = individual result (search by roll), 'list' = class result / full list.
  const tabKey = `result-tab-${config.id}`
  const [tab, setTabState] = useState(() => { try { return sessionStorage.getItem(tabKey) || 'one' } catch { return 'one' } })
  const setTab = (v) => { setTabState(v); try { sessionStorage.setItem(tabKey, v) } catch { /* storage blocked */ } }
  const inputRef = useRef(null)
  const tabRefs = useRef({})

  // Auto-check for the result once publish time has passed.
  const target = config.publishAt ? new Date(config.publishAt).getTime() : null
  const due = status === 'unpublished' && target && now >= target - 5000
  useEffect(() => {
    if (!due) return
    let t
    const check = () => {
      setChecking(true)
      reload()
      setTimeout(() => setChecking(false), 1200)
      t = setTimeout(check, POLL_MS + Math.random() * 10000)
    }
    t = setTimeout(check, Math.random() * 8000)
    return () => clearTimeout(t)
  }, [due, reload])

  // Keep the box in sync when the URL changes (e.g. back button).
  const [prevRoll, setPrevRoll] = useState(roll)
  if (roll !== prevRoll) {
    setPrevRoll(roll); setQuery(routeRoll)
    if (routeCls) setCls(routeCls)
  }

  const allColumns = useMemo(() => data?.columns || [], [data])
  const classCol = useMemo(() => findClassColumn(allColumns), [allColumns])
  const classes = useMemo(
    () => (classCol && data ? [...new Set(data.rows.map((r) => r[classCol]).filter(Boolean))] : []),
    [classCol, data])
  const hasClasses = classes.length > 0
  // Only one class in the file: nothing to choose.
  if (classes.length === 1 && !cls) setCls(classes[0])
  const manyClasses = classes.length > 1
  // The rows of the chosen class (all rows if the file has no classes or none is chosen yet).
  const rows = useMemo(() => {
    if (!data) return []
    return hasClasses && cls ? data.rows.filter((r) => norm(r[classCol]) === norm(cls)) : data.rows
  }, [data, hasClasses, cls, classCol])
  // Hide columns that no student in these rows uses (e.g. Class 9 subjects for Class 6).
  const columns = useMemo(() => allColumns.filter((c) => rows.some((r) => r[c])), [allColumns, rows])
  const sheetMode = hasMarksSheet(allColumns)
  const cols = useMemo(() => ({
    key: findKeyColumn(allColumns),
    name: findNameColumn(allColumns),
    status: findStatusColumn(allColumns),
    merit: findMeritColumn(allColumns),
  }), [allColumns])
  const listColumns = useMemo(() => {
    // Admission: the list shows who is where (roll, name, merit, status); marks stay on each card.
    if (config.kind === 'admission') {
      const picked = [cols.key, cols.name, cols.merit, cols.status].filter((c) => c && columns.includes(c))
      if (picked.length >= 2) return [...new Set(picked)]
    }
    if (sheetMode) {
      const picked = SHEET_LIST.filter((c) => columns.includes(c))
      if (picked.length >= 3) return picked
    }
    const lc = hasClasses && cls ? columns.filter((c) => c !== classCol) : columns
    return lc.length > LIST_MAX_COLS + 2 ? lc.slice(0, LIST_MAX_COLS) : lc
  }, [columns, hasClasses, cls, classCol, sheetMode, config.kind, cols])
  const searchRoll = hasClasses ? routeRoll : roll
  // Per class: students and how many passed / were selected (for the class overview cards).
  const classStats = useMemo(() => {
    const m = new Map()
    if (hasClasses) {
      for (const r of data.rows) {
        const e = m.get(r[classCol]) || { n: 0, ok: 0 }
        e.n++
        if (cols.status && statusKind(r[cols.status]) === 'ok') e.ok++
        m.set(r[classCol], e)
      }
    }
    return m
  }, [data, hasClasses, classCol, cols.status])
  // Group / section column (e.g. Class 9: মানবিক, বিজ্ঞান), offered as a filter when it varies.
  const groupCol = useMemo(() => columns.find((c) => /^(group|section|বিভাগ|শাখা)$/i.test(c)), [columns])
  const groups = useMemo(
    () => (groupCol ? [...new Set(rows.map((r) => r[groupCol]).filter(Boolean))] : []), [groupCol, rows])


  const matches = useMemo(() => {
    if (!data || !searchRoll || (hasClasses && !routeCls)) return null
    return rows.filter((r) => norm(r[cols.key]) === norm(searchRoll))
  }, [data, rows, cols.key, searchRoll, hasClasses, routeCls])

  const filtered = useMemo(() => {
    const f = norm(filter)
    const list = rows.filter((r) =>
      (!chip || (r[cols.status] || '—') === chip) &&
      (!group || r[groupCol] === group) &&
      (!f || listColumns.some((c) => norm(r[c]).includes(f))))
    if (sortBy === 'merit' && cols.merit) return [...list].sort((a, b) => numOr(a[cols.merit]) - numOr(b[cols.merit]))
    return list
  }, [rows, filter, chip, group, groupCol, listColumns, cols.status, cols.merit, sortBy])

  const chips = useMemo(() => {
    if (!data || !cols.status) return null
    const m = new Map()
    for (const r of rows) {
      const v = r[cols.status] || '—'
      m.set(v, (m.get(v) || 0) + 1)
    }
    // Good results first (Pass, Selected), then waiting, then the rest.
    const order = { ok: 0, wait: 1, neutral: 2, bad: 3 }
    return m.size <= 6 ? [...m.entries()].sort((a, b) => order[statusKind(a[0])] - order[statusKind(b[0])]) : null
  }, [data, rows, cols.status])

  if (status === 'loading') {
    return (
      <section className="card" aria-busy="true">
        <div className="skeleton h" /><div className="skeleton" /><div className="skeleton short" />
      </section>
    )
  }

  if (status === 'error') {
    return (
      <section className="card pending">
        <div className="pending-icon" aria-hidden><Icon name="warning" /></div>
        <h2>{title}</h2>
        <p className="lead">{t('loadError')}</p>
        <button onClick={reload}>{t('tryAgain')}</button>
      </section>
    )
  }

  if (status === 'unpublished') return <Pending config={config} now={now} checking={checking} />

  const submit = (e) => {
    e.preventDefault()
    const q = query.trim()
    setShared(false)
    if (hasClasses && !cls) { setNeedCls(true); return }
    onRoll(hasClasses && q ? `${cls}/${q}` : q)
    if (!q) inputRef.current?.focus()
  }

  const classLabel = (c) => (/^\d+$/.test(c) ? t('classN', { n: num(c) }) : c)

  const pickClass = (c) => {
    setCls(c); setNeedCls(false); setChip(''); setGroup(''); setFilter(''); setLimit(PAGE)
    // Re-run an existing search in the newly chosen class.
    if (routeRoll && hasClasses) onRoll(`${c}/${routeRoll}`)
  }

  const share = async () => {
    const url = window.location.href
    const text = `${pick(data.title) || title} — ${hasClasses ? `${t('classN', { n: routeCls })}, ` : ''}${cols.key} ${searchRoll}`
    try {
      if (navigator.share) await navigator.share({ title: text, url })
      else { await navigator.clipboard.writeText(url); setShared(true) }
    } catch { /* user cancelled */ }
  }

  const openRow = (r) => {
    if (hasClasses) setCls(r[classCol])
    onRoll(hasClasses ? `${r[classCol]}/${r[cols.key]}` : r[cols.key])
    window.scrollTo({ top: 0 })
  }

  // Preview mode (admin only): the public still sees the countdown.
  const banner = state.preview && (
    <div className="preview-banner no-print" role="status">
      <span><Icon name="eye" /> {t('previewOn', { date: new Date(config.publishAt).toLocaleString(locale, {
        timeZone: 'Asia/Dhaka', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', hour12: true }) })}</span>
      <button className="secondary" onClick={turnOffPreview}>{t('previewOff')}</button>
    </div>
  )

  // Details page: one student's result card.
  if (matches && matches.length > 0) {
    return (
      <>
        {banner}
        <div className="detail-bar no-print">
          <button className="secondary" onClick={() => { onRoll(''); window.scrollTo({ top: 0 }) }}><Icon name="back" /> {t('backToList')}</button>
          <div className="detail-actions">
            <button className="secondary" onClick={() => window.print()}><Icon name="print" /> {t('print')}</button>
            <button className="secondary" onClick={share}>{shared ? <><Icon name="check" /> {t('copied')}</> : <><Icon name="link" /> {t('share')}</>}</button>
          </div>
        </div>
        {matches.map((row, i) => (sheetMode
          ? <ResultSheet key={i} row={row} config={config} />
          : <ResultCard key={i} row={row} columns={columns} allColumns={allColumns} cols={cols} onShare={share} shared={shared} />))}
      </>
    )
  }

  const okCount = chips ? chips.filter(([v]) => statusKind(v) === 'ok').reduce((n, [, c]) => n + c, 0) : 0
  const rate = rows.length ? Math.round((okCount / rows.length) * 100) : 0
  const listName = manyClasses ? t('tabClass') : t('fullList')
  const tabs = [
    { id: 'one', icon: 'user', label: t('tabOne') },
    { id: 'list', icon: 'people', label: listName },
  ]
  const view = searchRoll ? 'one' : tab
  const onTabKey = (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    const next = view === 'one' ? 'list' : 'one'
    if (searchRoll) onRoll('')
    setTab(next); tabRefs.current[next]?.focus()
  }
  const cell = (r, c) => {
    const v = r[c]
    if (c === cols.status && v) return <Badge value={v} />
    if (c === cols.merit && v) {
      const n = numOr(v)
      return <span className={`rank ${n <= 3 ? `top r${n}` : ''}`}>{v}</span>
    }
    return v
  }

  return (
    <>
      {banner}
      <section className="card result-shell">
        <div className="title-row">
          <div>
            <h2>{pick(data.title) || title}</h2>
            {data.subtitle && <p className="muted">{pick(data.subtitle)}</p>}
          </div>
          <span className="pill live">● {t('published')}</span>
        </div>

        <div className="res-tabs no-print" role="tablist" aria-label={title} onKeyDown={onTabKey}>
          {tabs.map((x) => (
            <button key={x.id} type="button" role="tab" id={`tab-${config.id}-${x.id}`}
              ref={(el) => { tabRefs.current[x.id] = el }}
              aria-selected={view === x.id} aria-controls={`panel-${config.id}-${x.id}`} tabIndex={view === x.id ? 0 : -1}
              className={view === x.id ? 'on' : ''} onClick={() => { if (searchRoll && x.id !== 'one') onRoll(''); setTab(x.id) }}>
              <Icon name={x.icon} /> {x.label}
            </button>
          ))}
        </div>

        {view === 'one' ? (
          <div className="res-panel" role="tabpanel" id={`panel-${config.id}-one`} aria-labelledby={`tab-${config.id}-one`}>
            <form className="search" onSubmit={submit} role="search">
              {hasClasses && (
                <div className="field">
                  <span className="field-label"><b className="step">{num(1)}</b> {t('selectClass')}</span>
                  <ClassPicker classes={classes} cls={cls} onPick={pickClass} label={t('selectClass')} format={classLabel} />
                  {needCls && <p className="alert bad" role="alert">{t('pickClassFirst')}</p>}
                </div>
              )}
              <div className="field">
                <label className="field-label" htmlFor={`q-${config.id}`}>
                  {hasClasses && <b className="step">{num(2)}</b>} {t('enterKey', { key: cols.key })}
                </label>
                <div className="search-row">
                  <div className="input-wrap">
                    <input
                      id={`q-${config.id}`}
                      ref={inputRef}
                      inputMode="numeric"
                      autoComplete="off"
                      enterKeyHint="search"
                      placeholder={t('eg', { v: rows[0]?.[cols.key] ?? '' })}
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                    {query && (
                      <button type="button" className="clear" aria-label={t('clear')}
                        onClick={() => { setQuery(''); onRoll(''); inputRef.current?.focus() }}>×</button>
                    )}
                  </div>
                  <button type="submit"><Icon name="eye" /> {t('checkResult')}</button>
                </div>
              </div>
            </form>
            <p className="muted small res-hint"><Icon name="info" /> {t(sheetMode ? 'oneHintSheet' : 'oneHint')}</p>

            {matches && matches.length === 0 && (
              <div className="alert bad" role="alert">
                <strong>{hasClasses
                  ? t('notFoundClass', { cls: num(routeCls), key: cols.key, roll: searchRoll })
                  : t('notFound', { key: cols.key, roll })}</strong>
                <span>{t('notFoundHelp')}</span>
                {SCHOOL.contact && (
                  <a className="tel" href={`tel:${SCHOOL.contact}`}><Icon name="phone" /> {t('contactHelp', { phone: num(formatPhone(SCHOOL.contact)) })}</a>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="res-panel" role="tabpanel" id={`panel-${config.id}-list`} aria-labelledby={`tab-${config.id}-list`}>
            {/* Before a class is chosen, the overview cards below are the picker. */}
            {manyClasses && cls && (
              <ClassPicker classes={classes} cls={cls} onPick={pickClass} label={t('selectClass')} format={classLabel} counts={classStats} />
            )}

            {manyClasses && !cls ? (
              <div className="class-overview">
                <p className="muted">{t('pickClassList')}</p>
                <div className="class-grid">
                  {classes.map((c) => {
                    const st = classStats.get(c) || { n: 0, ok: 0 }
                    const pct = st.n ? Math.round((st.ok / st.n) * 100) : 0
                    return (
                      <button key={c} type="button" className="class-btn" onClick={() => pickClass(c)}>
                        <b>{classLabel(c)}</b>
                        <span>{t('studentsN', { n: num(st.n) })}</span>
                        {cols.status && (
                          <>
                            <span className="meter" aria-hidden><i style={{ width: `${pct}%` }} /></span>
                            <span className="class-rate">{t(sheetMode ? 'passRateN' : 'okRateN', { n: num(pct) })}</span>
                          </>
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : (
              <>
                {chips && (
                  <div className="rstats" role="group" aria-label={t('filterByStatus')}>
                    <button type="button" className={`rstat ${!chip ? 'on' : ''}`} aria-pressed={!chip}
                      onClick={() => { setChip(''); setLimit(PAGE) }}>
                      <b>{num(rows.length)}</b><span>{t('statStudents')}</span>
                    </button>
                    {chips.map(([v, n]) => (
                      <button key={v} type="button" className={`rstat ${statusKind(v)} ${chip === v ? 'on' : ''}`} aria-pressed={chip === v}
                        onClick={() => { setChip(chip === v ? '' : v); setLimit(PAGE) }}>
                        <b>{num(n)}</b><span>{v}</span>
                      </button>
                    ))}
                    {okCount > 0 && (
                      <div className="rstat rate">
                        <b>{num(rate)}%</b><span>{t(sheetMode ? 'statPassRate' : 'statOkRate')}</span>
                        <span className="meter" aria-hidden><i style={{ width: `${rate}%` }} /></span>
                      </div>
                    )}
                  </div>
                )}

                <div className="list-tools no-print">
                  <input
                    className="filter"
                    type="search"
                    aria-label={t('filterPlaceholder')}
                    placeholder={t('filterPlaceholder')}
                    value={filter}
                    onChange={(e) => { setFilter(e.target.value); setLimit(PAGE) }}
                  />
                  {groups.length > 1 && (
                    <div className="chips" role="group" aria-label={groupCol}>
                      <button type="button" className={`chip ${!group ? 'on' : ''}`} onClick={() => setGroup('')}>{t('allGroups')}</button>
                      {groups.map((g) => (
                        <button key={g} type="button" className={`chip ${group === g ? 'on' : ''}`}
                          onClick={() => { setGroup(group === g ? '' : g); setLimit(PAGE) }}>{g}</button>
                      ))}
                    </div>
                  )}
                  {cols.merit && (
                    <label className="sort">
                      <span>{t('sortBy')}</span>
                      <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                        <option value="merit">{t('sortMerit')}</option>
                        <option value="roll">{cols.key}</option>
                      </select>
                    </label>
                  )}
                </div>

                <p className="list-count muted small">
                  {t('showingN', { n: num(Math.min(limit, filtered.length)), total: num(filtered.length) })}
                  {manyClasses && cls ? ` · ${classLabel(cls)}` : ''}
                </p>

                <div className="table-wrap">
                  <table className="res-table">
                    <thead>
                      <tr>
                        {listColumns.map((c) => <th key={c}>{c}</th>)}
                        <th className="view-col"><span className="sr-only">{t('fullResult')}</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.slice(0, limit).map((r, i) => (
                        <tr key={i} onClick={() => openRow(r)}>
                          {listColumns.map((c) => (
                            <td key={c} data-label={c}
                              className={c === cols.name ? 'c-name' : c === cols.status ? 'c-status' : c === cols.merit ? 'c-merit' : ''}>
                              {cell(r, c)}
                            </td>
                          ))}
                          <td className="view-col">
                            <button type="button" className="view-btn" onClick={(e) => { e.stopPropagation(); openRow(r) }}>
                              {t('view')} <Icon name="next" />
                            </button>
                          </td>
                        </tr>
                      ))}
                      {filtered.length === 0 && (
                        <tr className="empty-row"><td colSpan={listColumns.length + 1} className="empty">{t('noMatch')}</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
                {filtered.length > limit && (
                  <button className="secondary more no-print" onClick={() => setLimit(limit + PAGE * 2)}>
                    {t('showMore', { n: num(filtered.length - limit) })}
                  </button>
                )}
              </>
            )}
          </div>
        )}
        {data.updated && <p className="muted small res-updated">{t('lastUpdated', { v: data.updated })}</p>}
      </section>
    </>
  )
}
